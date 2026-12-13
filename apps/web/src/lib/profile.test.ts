import { beforeEach, describe, expect, it } from 'vitest';
import { MaranduDB } from './db';
import { getProfile, initialsOf, removeProfilePhoto, updateProfile } from './profile';

let database: MaranduDB;
beforeEach(() => {
  database = new MaranduDB(`teste-${crypto.randomUUID()}`);
});

describe('perfil', () => {
  it('gera iniciais', () => {
    expect(initialsOf('Carlos Alexandre Oliveira')).toBe('CO');
    expect(initialsOf('ana')).toBe('A');
    expect(initialsOf('  ')).toBe('M');
  });

  it('salva nome, ícone e cor válidos', async () => {
    await updateProfile(
      { name: '  Ana Souza ', avatarType: 'icon', iconName: 'briefcase', avatarColor: 'vermelho' },
      database,
    );
    const p = await getProfile(database);
    expect(p.name).toBe('Ana Souza');
    expect(p.avatarType).toBe('icon');
    expect(p.avatarColor).toBe('#374D29');
  });

  it('remove a foto e volta para as iniciais', async () => {
    await updateProfile(
      { avatarType: 'photo', photo: new Blob(['x'], { type: 'image/webp' }) },
      database,
    );
    await removeProfilePhoto(database);
    const p = await getProfile(database);
    expect(p.photo).toBeUndefined();
    expect(p.avatarType).toBe('initials');
  });
});
