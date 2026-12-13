import { beforeEach, describe, expect, it } from 'vitest';
import { MaranduDB } from './db';
import { backupFileName, createBackup, restoreBackup } from './backup';
import { saveGroup } from './contact-groups';
import { getProfile, updateProfile } from './profile';
import { getSettings, updateSettings } from './settings';

let origem: MaranduDB;
let destino: MaranduDB;
beforeEach(() => {
  origem = new MaranduDB(`teste-${crypto.randomUUID()}`);
  destino = new MaranduDB(`teste-${crypto.randomUUID()}`);
});

describe('backup', () => {
  it('exporta e restaura configurações, perfil (com foto) e contas, sem tokens', async () => {
    await updateSettings({ theme: 'dark', syncIntervalMinutes: 5, aiProvider: 'ollama' }, origem);
    await updateProfile(
      {
        name: 'Ana',
        avatarType: 'photo',
        photo: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }),
      },
      origem,
    );
    await origem.accounts.put({
      id: 'gmail:ana@exemplo.com',
      kind: 'gmail',
      email: 'ana@exemplo.com',
      displayName: 'Ana',
      color: '#457029',
      isDefault: true,
      status: 'ok',
      syncCursor: 'cursor-secreto',
      createdAt: 1,
    });

    const backup = await createBackup(origem, '9.9.9');
    const json = JSON.stringify(backup);
    expect(json).not.toContain('cursor-secreto');
    expect(json).not.toMatch(/token|password|senha/i);

    await restoreBackup(json, destino);
    expect((await getSettings(destino)).syncIntervalMinutes).toBe(5);
    const p = await getProfile(destino);
    expect(p.name).toBe('Ana');
    expect(p.photo?.size).toBe(3);
    const acc = await destino.accounts.get('gmail:ana@exemplo.com');
    expect(acc?.status).toBe('auth_required');
  });

  it('leva os grupos de contatos no backup, sem duplicar ao restaurar de novo', async () => {
    await saveGroup(
      { name: 'Clientes', emails: ['ana@exemplo.com', 'joao@exemplo.com'] },
      undefined,
      origem,
    );
    const json = JSON.stringify(await createBackup(origem, '1'));
    await restoreBackup(json, destino);
    await restoreBackup(json, destino);
    const gs = await destino.contactGroups.toArray();
    expect(gs).toHaveLength(1);
    expect(gs[0]?.emails).toEqual(['ana@exemplo.com', 'joao@exemplo.com']);
  });

  it('recusa arquivos inválidos ou adulterados', async () => {
    await expect(restoreBackup('não é json', destino)).rejects.toThrow(/não é um backup válido/);
    await expect(restoreBackup(JSON.stringify({ app: 'outro' }), destino)).rejects.toThrow(
      /não é um backup válido/,
    );
    const b = await createBackup(origem, '1');
    const ruim = { ...b, profile: { ...b.profile, photoDataUrl: 'javascript:alert(1)' } };
    await expect(restoreBackup(JSON.stringify(ruim), destino)).rejects.toThrow(
      /não é um backup válido/,
    );
  });

  it('gera nome de arquivo com data', () => {
    expect(backupFileName(new Date('2026-12-13T10:05:00Z'))).toBe(
      'marandu-backup_2026-12-13_10h05.json',
    );
  });
});
