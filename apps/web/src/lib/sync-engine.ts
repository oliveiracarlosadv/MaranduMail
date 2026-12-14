import {
  isEmailProviderError,
  type EmailProviderAdapter,
  type FolderRole,
  type MessageSummary,
} from '@marandu/email-core';
import type { AccountRecord, FolderRecord, MaranduDB, MessageRecord } from './db';
import { reconcileLocalSent } from './local-sent';

export interface AccountSyncResult {
  accountId: string;
  ok: boolean;
  /** Mensagens novas, não lidas, na caixa de entrada (para notificação). */
  newInbox: MessageSummary[];
  error?: string;
  /** Ainda há e-mails antigos a baixar (a próxima rodada continua). */
  hasMore?: boolean;
}

const keyOf = (accountId: string, id: string) => `${accountId}:${id}`;

function toRecord(m: MessageSummary, roleByFolder: Map<string, FolderRole>): MessageRecord {
  const roles = new Set<FolderRole>();
  for (const f of m.folderIds) roles.add(roleByFolder.get(f) ?? 'custom');
  if (m.starred) roles.add('starred');
  return { ...m, key: keyOf(m.accountId, m.id), roles: [...roles] };
}

/**
 * Executa uma rodada de sincronização incremental de UMA conta:
 * atualiza pastas, aplica o delta de mensagens no IndexedDB e guarda o novo cursor.
 * Mensagens só aparecem depois de confirmadas pelo provedor. Exceção: a cópia local de um e-mail
 * que o servidor acabou de aceitar (Enviados), trocada pela do servidor quando ela chega.
 */
export async function syncAccount(
  database: MaranduDB,
  account: AccountRecord,
  adapter: EmailProviderAdapter,
): Promise<AccountSyncResult> {
  await database.accounts.update(account.id, { status: 'syncing' });
  try {
    const folders = await adapter.listFolders();
    const delta = await adapter.syncDelta(account.syncCursor ?? null);
    const roleByFolder = new Map(folders.map((f) => [f.id, f.role]));
    const isFirstSync = !account.syncCursor;

    const newInbox: MessageSummary[] = [];
    await database.transaction(
      'rw',
      database.folders,
      database.messages,
      database.accounts,
      async () => {
        const folderRecords: FolderRecord[] = folders.map((f) => ({
          key: keyOf(account.id, f.id),
          id: f.id,
          accountId: account.id,
          name: f.name,
          role: f.role,
          ...(f.unreadCount !== undefined ? { unreadCount: f.unreadCount } : {}),
        }));
        await database.folders.where('accountId').equals(account.id).delete();
        await database.folders.bulkPut(folderRecords);

        if (delta.fullResync) {
          await database.messages.where('accountId').equals(account.id).delete();
        }
        const records = delta.upserted.map((m) =>
          toRecord({ ...m, accountId: account.id }, roleByFolder),
        );
        const existing = await database.messages.bulkGet(records.map((r) => r.key));
        records.forEach((r, i) => {
          if (
            !existing[i] &&
            !isFirstSync &&
            !delta.fullResync &&
            r.unread &&
            r.roles.includes('inbox')
          ) {
            newInbox.push(r);
          }
        });
        await database.messages.bulkPut(records);
        await reconcileLocalSent(database, account.id, records);
        for (const c of delta.flagChanges ?? []) {
          const key = keyOf(account.id, c.id);
          const cur = await database.messages.get(key);
          if (!cur) continue;
          const roles = new Set(cur.roles);
          if (c.starred === true) roles.add('starred');
          if (c.starred === false) roles.delete('starred');
          await database.messages.update(key, {
            ...(c.unread !== undefined ? { unread: c.unread } : {}),
            ...(c.starred !== undefined ? { starred: c.starred } : {}),
            roles: [...roles],
          });
        }
        await database.messages.bulkDelete(delta.removed.map((id) => keyOf(account.id, id)));
        await database.accounts.update(account.id, {
          status: 'ok',
          syncCursor: delta.cursor,
          lastSyncAt: Date.now(),
          lastError: undefined,
        });
      },
    );
    return {
      accountId: account.id,
      ok: true,
      newInbox,
      ...(delta.hasMore ? { hasMore: true } : {}),
    };
  } catch (error) {
    const authProblem =
      isEmailProviderError(error) &&
      (error.code === 'auth_required' || error.code === 'auth_revoked');
    const message = error instanceof Error ? error.message : 'Falha desconhecida na sincronização';
    await database.accounts.update(account.id, {
      status: authProblem ? 'auth_required' : 'error',
      lastError: message,
    });
    return { accountId: account.id, ok: false, newInbox: [], error: message };
  }
}

export type AdapterResolver = (account: AccountRecord) => EmailProviderAdapter | undefined;

/** Sincroniza todas as contas, uma de cada vez (respeita limites de requisição dos provedores). */
export async function syncAllAccounts(
  database: MaranduDB,
  resolveAdapter: AdapterResolver,
): Promise<AccountSyncResult[]> {
  const accounts = await database.accounts.toArray();
  const results: AccountSyncResult[] = [];
  for (const account of accounts) {
    const adapter = resolveAdapter(account);
    if (!adapter) {
      await database.accounts.update(account.id, {
        status: 'auth_required',
        lastError:
          account.kind === 'imap' || account.kind === 'pop3'
            ? 'Digite a senha da conta para continuar.'
            : 'Entre novamente na conta para continuar sincronizando.',
      });
      results.push({ accountId: account.id, ok: false, newInbox: [], error: 'auth_required' });
      continue;
    }
    results.push(await syncAccount(database, account, adapter));
  }
  return results;
}
