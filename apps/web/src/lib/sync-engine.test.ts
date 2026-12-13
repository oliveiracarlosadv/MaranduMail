import {
  EmailProviderError,
  type EmailProviderAdapter,
  type MessageSummary,
  type SyncDelta,
} from '@marandu/email-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { MaranduDB, type AccountRecord } from './db';
import { syncAccount, syncAllAccounts } from './sync-engine';

// Adaptador de teste: devolve deltas programados. Existe apenas nos testes.
function scriptedAdapter(deltas: (SyncDelta | Error)[]): EmailProviderAdapter {
  let i = 0;
  return {
    kind: 'gmail',
    capabilities: { nativeScheduledSend: false, multiLabel: true, threads: true },
    listFolders: async () => [
      { id: 'INBOX', accountId: 'a1', name: 'Caixa de entrada', role: 'inbox', unreadCount: 1 },
      { id: 'SENT', accountId: 'a1', name: 'Enviados', role: 'sent' },
    ],
    syncDelta: async () => {
      const d = deltas[i++];
      if (!d) throw new Error('sem roteiro');
      if (d instanceof Error) throw d;
      return d;
    },
    getMessage: async () => {
      throw new Error('não usado');
    },
    modifyFlags: async () => {},
    moveToRole: async () => {},
  };
}

const msg = (id: string, over: Partial<MessageSummary> = {}): MessageSummary => ({
  id,
  accountId: 'a1',
  folderIds: ['INBOX'],
  from: { address: 'remetente@exemplo.com' },
  to: [],
  cc: [],
  subject: `Assunto ${id}`,
  snippet: '',
  receivedAt: 1,
  unread: true,
  starred: false,
  hasAttachments: false,
  ...over,
});

let database: MaranduDB;
const account: AccountRecord = {
  id: 'a1',
  kind: 'gmail',
  email: 'eu@exemplo.com',
  displayName: 'Eu',
  color: '#374D29',
  isDefault: true,
  status: 'ok',
  createdAt: 0,
};

beforeEach(async () => {
  database = new MaranduDB(`teste-${crypto.randomUUID()}`);
  await database.accounts.put(account);
});

describe('syncAccount', () => {
  it('na primeira sincronização grava mensagens sem notificar e guarda o cursor', async () => {
    const adapter = scriptedAdapter([
      { upserted: [msg('1'), msg('2')], removed: [], cursor: 'c1', fullResync: false },
    ]);
    const r = await syncAccount(database, account, adapter);
    expect(r.ok).toBe(true);
    expect(r.newInbox).toHaveLength(0);
    expect(await database.messages.count()).toBe(2);
    const acc = await database.accounts.get('a1');
    expect(acc?.syncCursor).toBe('c1');
    expect(acc?.status).toBe('ok');
    const m = await database.messages.get('a1:1');
    expect(m?.roles).toEqual(['inbox']);
  });

  it('nas rodadas seguintes identifica e-mails novos não lidos e aplica remoções', async () => {
    const adapter = scriptedAdapter([
      { upserted: [msg('1')], removed: [], cursor: 'c1', fullResync: false },
      {
        upserted: [msg('2'), msg('3', { unread: false })],
        removed: ['1'],
        cursor: 'c2',
        fullResync: false,
      },
    ]);
    await syncAccount(database, account, adapter);
    const acc = (await database.accounts.get('a1'))!;
    const r = await syncAccount(database, acc, adapter);
    expect(r.newInbox.map((m) => m.id)).toEqual(['2']);
    expect(await database.messages.get('a1:1')).toBeUndefined();
    expect(await database.messages.count()).toBe(2);
  });

  it('marca a conta para novo login quando o provedor recusa a autenticação', async () => {
    const adapter = scriptedAdapter([new EmailProviderError('auth_revoked', 'Acesso revogado')]);
    const r = await syncAccount(database, account, adapter);
    expect(r.ok).toBe(false);
    const acc = await database.accounts.get('a1');
    expect(acc?.status).toBe('auth_required');
    expect(acc?.lastError).toBe('Acesso revogado');
  });

  it('sem sessão ativa na conta, pede novo login em vez de sincronizar', async () => {
    const results = await syncAllAccounts(database, () => undefined);
    expect(results[0]?.ok).toBe(false);
    expect((await database.accounts.get('a1'))?.status).toBe('auth_required');
  });
});
