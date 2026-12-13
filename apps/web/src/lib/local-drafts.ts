import { db, type LocalDraftRecord, type MaranduDB } from './db';

export type DraftFields = Omit<LocalDraftRecord, 'id' | 'createdAt' | 'updatedAt'>;

/** Texto visível do corpo do editor (sem marcação). */
export function bodyText(html: string): string {
  return new DOMParser()
    .parseFromString(`<body>${html}</body>`, 'text/html')
    .body.textContent!.replace(/\s+/g, ' ')
    .trim();
}

/** Há algo escrito que valha guardar? (destinatário, assunto ou texto) */
export function hasContent(
  d: Pick<DraftFields, 'to' | 'cc' | 'bcc' | 'subject' | 'body'>,
): boolean {
  return (
    !!(d.to.trim() || d.cc.trim() || d.bcc.trim() || d.subject.trim()) ||
    bodyText(d.body).length > 0 ||
    /<img\b/i.test(d.body)
  );
}

/** Grava (ou atualiza) o rascunho. Sem conteúdo, apaga o rascunho, se existir. */
export async function saveLocalDraft(
  id: string,
  fields: DraftFields,
  database: MaranduDB = db,
): Promise<LocalDraftRecord | null> {
  if (!hasContent(fields)) {
    await database.localDrafts.delete(id);
    return null;
  }
  const old = await database.localDrafts.get(id);
  const now = Date.now();
  const rec: LocalDraftRecord = { ...fields, id, createdAt: old?.createdAt ?? now, updatedAt: now };
  await database.localDrafts.put(rec);
  return rec;
}

export async function deleteLocalDraft(id: string, database: MaranduDB = db): Promise<void> {
  await database.localDrafts.delete(id);
}

/** Resumo para a lista de Rascunhos. */
export function draftSnippet(d: Pick<LocalDraftRecord, 'body'>, max = 140): string {
  return bodyText(d.body).slice(0, max);
}
