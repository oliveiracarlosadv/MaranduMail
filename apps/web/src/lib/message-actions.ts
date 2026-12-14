import type { FolderRole } from '@marandu/email-core';
import { resolveAdapter } from './adapters';
import { db, type FolderRecord, type MessageRecord } from './db';

/** Ações sobre uma mensagem: primeiro no provedor, depois no IndexedDB (nada é inventado localmente). */
function adapterFor(m: MessageRecord) {
  const a = resolveAdapter({ id: m.accountId });
  if (!a) throw new Error('Entre novamente na conta para fazer isso.');
  return a;
}

export async function setUnread(m: MessageRecord, unread: boolean) {
  await adapterFor(m).modifyFlags([m.id], { unread });
  await db.messages.update(m.key, { unread });
}

export async function setStarred(m: MessageRecord, starred: boolean) {
  await adapterFor(m).modifyFlags([m.id], { starred });
  const roles = new Set<FolderRole>(m.roles);
  if (starred) roles.add('starred');
  else roles.delete('starred');
  await db.messages.update(m.key, { starred, roles: [...roles] });
}

export async function moveTo(m: MessageRecord, role: 'archive' | 'trash' | 'spam' | 'inbox') {
  await adapterFor(m).moveToRole([m.id], role);
  const keep = m.roles.filter((r) => r === 'starred' && role !== 'trash' && role !== 'spam');
  await db.messages.update(m.key, { roles: [...keep, role] });
}

/**
 * Move para uma pasta qualquer da mesma conta. No IMAP a mensagem ganha outro número na
 * pasta nova: sai da lista local e volta na próxima sincronização, já na pasta certa.
 */
export async function moveToFolder(m: MessageRecord, folder: FolderRecord): Promise<void> {
  if (folder.accountId !== m.accountId)
    throw new Error('Só dá para mover para pastas da mesma conta.');
  const adapter = adapterFor(m);
  const from = m.folderIds.find((f) => f !== folder.id) ?? m.folderIds[0];
  await adapter.moveToFolder([m.id], folder.id, from);
  if (adapter.kind === 'gmail') {
    const ids = new Set(m.folderIds);
    if (from && (from === 'INBOX' || from.startsWith('Label_'))) ids.delete(from);
    if (folder.role === 'custom') ids.delete('INBOX');
    ids.add(folder.id);
    const keep = m.roles.filter((r) => r === 'starred');
    await db.messages.update(m.key, {
      folderIds: [...ids],
      roles: [...new Set([...keep, folder.role])],
    });
  } else {
    await db.messages.delete(m.key);
  }
}

/** Cria uma pasta na conta e já a mostra no menu. */
export async function createFolder(accountId: string, name: string): Promise<FolderRecord> {
  const adapter = resolveAdapter({ id: accountId });
  if (!adapter) throw new Error('Entre novamente na conta para fazer isso.');
  const clean = name.replace(/[\r\n\t]+/g, ' ').trim();
  if (!clean) throw new Error('Dê um nome para a pasta.');
  const f = await adapter.createFolder(clean);
  const record: FolderRecord = {
    key: `${accountId}:${f.id}`,
    id: f.id,
    accountId,
    name: f.name,
    role: 'custom',
  };
  await db.folders.put(record);
  return record;
}
