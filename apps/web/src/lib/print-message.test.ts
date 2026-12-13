import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { withContactNames } from './print-message';

describe('nomes na impressão', () => {
  beforeEach(async () => {
    await Promise.all([db.accounts.clear(), db.contacts.clear(), db.profile.clear()]);
  });

  it('usa o nome de exibição da conta, o nome do Perfil e o dos Contatos', async () => {
    await db.accounts.put({
      id: 'imap:eu@exemplo.com',
      kind: 'imap',
      email: 'eu@exemplo.com',
      displayName: '',
      color: '#333',
      isDefault: true,
      status: 'ok',
      createdAt: 1,
    } as never);
    await db.profile.put({ id: 'me', name: 'Carlos Advogado' } as never);
    await db.contacts.put({
      id: 'b@exemplo.com',
      email: 'b@exemplo.com',
      name: 'Beto Souza',
    } as never);
    expect(
      await withContactNames([
        { address: 'EU@exemplo.com' },
        { name: 'b', address: 'b@exemplo.com' },
        { address: 'x@exemplo.com' },
      ]),
    ).toEqual([
      { name: 'Carlos Advogado', address: 'EU@exemplo.com' },
      { name: 'Beto Souza', address: 'b@exemplo.com' },
      { address: 'x@exemplo.com' },
    ]);
    await db.accounts.update('imap:eu@exemplo.com', { displayName: 'Escritório Oliveira' });
    expect((await withContactNames([{ address: 'eu@exemplo.com' }]))[0]!.name).toBe(
      'Escritório Oliveira',
    );
  });
});
