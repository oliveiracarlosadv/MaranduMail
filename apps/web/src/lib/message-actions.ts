import type { FolderRole } from '@marandu/email-core';
import { resolveAdapter } from './adapters';
import { db, type MessageRecord } from './db';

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
