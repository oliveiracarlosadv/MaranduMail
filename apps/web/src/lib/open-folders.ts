import type { FolderRole } from '@marandu/email-core';

/**
 * Pastas abertas na tela agora. A sincronização sempre traz a Caixa de entrada e, além dela,
 * só estas (as demais sincronizam quando forem abertas).
 */
const roles = new Map<FolderRole, number>();
const ids = new Map<string, number>(); // `${accountId}\u0000${folderId}`
const listeners = new Set<() => void>();

const inc = <K>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
const dec = <K>(m: Map<K, number>, k: K) => {
  const n = (m.get(k) ?? 0) - 1;
  if (n > 0) m.set(k, n);
  else m.delete(k);
};

/** Marca uma pasta como aberta; devolve a função que a fecha. */
export function openFolderView(
  target: { role: FolderRole } | { accountId: string; folderId: string },
): () => void {
  if ('role' in target) inc(roles, target.role);
  else inc(ids, `${target.accountId}\u0000${target.folderId}`);
  listeners.forEach((l) => l());
  return () => {
    if ('role' in target) dec(roles, target.role);
    else dec(ids, `${target.accountId}\u0000${target.folderId}`);
  };
}

/** O que sincronizar desta conta além da Caixa de entrada. */
export function openScopeFor(accountId: string): { roles: FolderRole[]; paths: string[] } {
  const paths: string[] = [];
  for (const k of ids.keys()) {
    const [acc, folder] = k.split('\u0000') as [string, string];
    if (acc === accountId) paths.push(folder);
  }
  return { roles: [...roles.keys()].filter((r) => r !== 'inbox' && r !== 'starred'), paths };
}

/** Avisa quando uma pasta é aberta (para sincronizá-la na hora). */
export function onFolderOpened(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
