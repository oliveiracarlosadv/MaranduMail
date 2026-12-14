import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAdapter, unregisterAdapter, type MailAdapter } from './adapters';
import { db, type FolderRecord, type MessageRecord } from './db';
import { createFolder, moveToFolder } from './message-actions';

function msg(accountId: string, id: string, folderIds: string[]): MessageRecord {
  return {
    key: `${accountId}:${id}`,
    id,
    accountId,
    threadId: id,
    folderIds,
    roles: ['inbox', 'starred'],
    from: { name: 'Ana', address: 'ana@exemplo.com' },
    to: [],
    cc: [],
    subject: 'Processo',
    snippet: '',
    receivedAt: Date.now(),
    unread: false,
    starred: true,
    hasAttachments: false,
  } satisfies MessageRecord;
}

function fake(kind: MailAdapter['kind']) {
  return {
    kind,
    moveToFolder: vi.fn(async () => undefined),
    createFolder: vi.fn(async (name: string) => ({
      id: kind === 'gmail' ? 'Label_9' : `INBOX.${name}`,
      name,
    })),
  } as unknown as MailAdapter & {
    moveToFolder: ReturnType<typeof vi.fn>;
    createFolder: ReturnType<typeof vi.fn>;
  };
}

const folder = (accountId: string, id: string, role: FolderRecord['role'] = 'custom') => ({
  key: `${accountId}:${id}`,
  id,
  accountId,
  name: id,
  role,
});

describe('mover para pasta e criar pasta', () => {
  beforeEach(async () => {
    await db.messages.clear();
    await db.folders.clear();
    unregisterAdapter('imap:a');
    unregisterAdapter('gmail:a');
  });

  it('IMAP: move no servidor e tira da lista local (volta na sincronização)', async () => {
    const a = fake('imap');
    registerAdapter('imap:a', a);
    const m = msg('imap:a', 'INBOX:7:12', ['INBOX']);
    await db.messages.put(m);
    await moveToFolder(m, folder('imap:a', 'Clientes'));
    expect(a.moveToFolder).toHaveBeenCalledWith(['INBOX:7:12'], 'Clientes', 'INBOX');
    expect(await db.messages.get(m.key)).toBeUndefined();
  });

  it('Gmail: troca o marcador e mantém a mensagem, ainda favorita', async () => {
    const a = fake('gmail');
    registerAdapter('gmail:a', a);
    const m = msg('gmail:a', 'g1', ['INBOX', 'STARRED']);
    await db.messages.put(m);
    await moveToFolder(m, folder('gmail:a', 'Label_5'));
    expect(a.moveToFolder).toHaveBeenCalledWith(['g1'], 'Label_5', 'INBOX');
    const after = await db.messages.get(m.key);
    expect(after?.folderIds).toEqual(['STARRED', 'Label_5']);
    expect(after?.roles).toEqual(['starred', 'custom']);
  });

  it('não move entre contas diferentes', async () => {
    registerAdapter('imap:a', fake('imap'));
    const m = msg('imap:a', 'x', ['INBOX']);
    await expect(moveToFolder(m, folder('gmail:a', 'Label_5'))).rejects.toThrow('mesma conta');
  });

  it('cria a pasta no servidor e a coloca no menu; recusa nome vazio', async () => {
    const a = fake('imap');
    registerAdapter('imap:a', a);
    const f = await createFolder('imap:a', '  Petições \n');
    expect(a.createFolder).toHaveBeenCalledWith('Petições');
    expect(f).toMatchObject({ id: 'INBOX.Petições', role: 'custom', accountId: 'imap:a' });
    expect(await db.folders.get(f.key)).toMatchObject({ name: 'Petições' });
    await expect(createFolder('imap:a', '   ')).rejects.toThrow('nome');
    await expect(createFolder('desconectada', 'X')).rejects.toThrow('Entre novamente');
  });
});
