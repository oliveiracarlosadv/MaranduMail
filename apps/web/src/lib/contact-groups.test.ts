import { afterEach, describe, expect, it } from 'vitest';
import { deleteGroup, groupRecipients, parseEmailList, saveGroup } from './contact-groups';
import { MaranduDB } from './db';

const dbs: MaranduDB[] = [];
const fresh = () => {
  const d = new MaranduDB(`grupos-${Math.random()}`);
  dbs.push(d);
  return d;
};
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});

describe('grupos de contatos', () => {
  it('cria, limpa a lista e atualiza', async () => {
    const d = fresh();
    const g = await saveGroup(
      {
        name: ' Clientes ',
        emails: ['Ana@Exemplo.com', 'ana@exemplo.com', 'x', 'joao@exemplo.com'],
      },
      undefined,
      d,
    );
    expect(g.name).toBe('Clientes');
    expect(g.emails).toEqual(['ana@exemplo.com', 'joao@exemplo.com']);
    const g2 = await saveGroup({ name: 'Clientes VIP', emails: ['ana@exemplo.com'] }, g.id, d);
    expect(g2.id).toBe(g.id);
    expect(await d.contactGroups.count()).toBe(1);
    await deleteGroup(g.id, d);
    expect(await d.contactGroups.count()).toBe(0);
  });

  it('recusa grupo sem nome, vazio ou com nome repetido', async () => {
    const d = fresh();
    await expect(
      saveGroup({ name: '', emails: ['a@exemplo.com'] }, undefined, d),
    ).rejects.toThrow();
    await expect(saveGroup({ name: 'A', emails: ['inválido'] }, undefined, d)).rejects.toThrow();
    await saveGroup({ name: 'Equipe', emails: ['a@exemplo.com'] }, undefined, d);
    await expect(
      saveGroup({ name: 'equipe', emails: ['b@exemplo.com'] }, undefined, d),
    ).rejects.toThrow('Já existe');
  });

  it('lê e-mails colados e monta os destinatários com o nome do contato', () => {
    expect(parseEmailList('Ana <ana@exemplo.com>; joao@exemplo.com\nANA@exemplo.com')).toEqual([
      'ana@exemplo.com',
      'joao@exemplo.com',
    ]);
    expect(
      groupRecipients({ emails: ['ana@exemplo.com', 'joao@exemplo.com'] }, [
        { email: 'ana@exemplo.com', name: 'Ana Souza' },
      ]),
    ).toBe('Ana Souza <ana@exemplo.com>, joao@exemplo.com');
  });
});
