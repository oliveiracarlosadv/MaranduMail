import { sanitizeIncomingHtml } from '@marandu/email-html';
import { textToEditorHtml } from './email-out';
import { db, type AccountRecord, type SignatureRecord } from './db';

export const MAX_SIGNATURE = 2 * 1024 * 1024;

/** HTML seguro da assinatura (sem scripts, formulários ou eventos), pronto para o e-mail. */
export function signatureHtml(sig: Pick<SignatureRecord, 'kind' | 'content'>): string {
  const raw = sig.kind === 'texto' ? textToEditorHtml(sig.content) : sig.content;
  return sanitizeIncomingHtml(raw, { allowRemoteImages: true }).html;
}

export async function saveSignature(
  input: Pick<SignatureRecord, 'name' | 'kind' | 'content'> & { id?: string; isDefault?: boolean },
): Promise<SignatureRecord> {
  const name = input.name
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!name) throw new Error('Dê um nome à assinatura.');
  if (!input.content.trim()) throw new Error('A assinatura está vazia.');
  if (input.content.length > MAX_SIGNATURE)
    throw new Error('Assinatura grande demais (máximo 2 MB). Use imagens menores.');
  const now = Date.now();
  const existing = input.id ? await db.signatures.get(input.id) : undefined;
  const count = await db.signatures.count();
  const rec: SignatureRecord = {
    id: existing?.id ?? crypto.randomUUID(),
    name,
    kind: input.kind,
    content: input.content,
    isDefault: input.isDefault ?? existing?.isDefault ?? count === 0,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.transaction('rw', db.signatures, async () => {
    if (rec.isDefault)
      await db.signatures.toCollection().modify((s) => {
        s.isDefault = false;
      });
    await db.signatures.put(rec);
  });
  return rec;
}

export async function setDefaultSignature(id: string): Promise<void> {
  await db.transaction('rw', db.signatures, async () => {
    await db.signatures.toCollection().modify((s) => {
      s.isDefault = s.id === id;
    });
  });
}

export async function deleteSignature(id: string): Promise<void> {
  await db.transaction('rw', db.signatures, db.accounts, async () => {
    await db.signatures.delete(id);
    await db.accounts
      .filter((a) => a.signatureId === id)
      .modify((a) => {
        delete a.signatureId;
      });
  });
}

export async function setAccountSignature(accountId: string, signatureId: string | null) {
  await db.accounts
    .where('id')
    .equals(accountId)
    .modify((a) => {
      if (signatureId === null) delete a.signatureId;
      else a.signatureId = signatureId;
    });
}

/** Assinatura que vale para a conta (a escolhida nela, ou a padrão). */
export function signatureFor(
  account: Pick<AccountRecord, 'signatureId'> | undefined,
  all: SignatureRecord[],
): SignatureRecord | null {
  if (account?.signatureId === '') return null;
  if (account?.signatureId) {
    const own = all.find((s) => s.id === account.signatureId);
    if (own) return own;
  }
  return all.find((s) => s.isDefault) ?? null;
}

/**
 * Junta o texto do e-mail e a assinatura. Em respostas e encaminhamentos a assinatura fica
 * antes da mensagem citada (como no Outlook); nos demais casos, no fim.
 */
export function withSignature(bodyHtml: string, sigHtml: string): string {
  if (!sigHtml) return bodyHtml;
  const doc = new DOMParser().parseFromString(`<body>${bodyHtml}</body>`, 'text/html');
  const block = doc.createElement('div');
  block.className = 'marandu-assinatura';
  block.setAttribute('style', 'margin-top:16px');
  block.innerHTML = sigHtml;
  const quoteHead = [...doc.body.children].find((el) => {
    const t = (el.textContent ?? '').trim();
    return /^-{5,} Mensagem encaminhada/.test(t) || /^Em .+ escreveu:$/.test(t);
  });
  if (quoteHead) doc.body.insertBefore(block, quoteHead);
  else doc.body.appendChild(block);
  return doc.body.innerHTML;
}
