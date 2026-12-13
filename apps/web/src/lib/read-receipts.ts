import type { EmailAddress, MessageDetail } from '@marandu/email-core';
import { buildReadReceipt, type OutgoingMessage } from '../providers/mime';
import { resolveAdapter } from './adapters';
import { db } from './db';

/** Leitura confirmada por um destinatário. */
export interface ReceiptRead {
  address: string;
  at: number;
  /** "displayed" (aberta), "deleted" (apagada sem ler) etc. */
  disposition: string;
  /** Como foi reconhecida: pelo relatório técnico (exato) ou só pelo assunto "Lida:". */
  via: 'relatorio' | 'assunto';
}

/** E-mail enviado com pedido de confirmação de leitura. */
export interface ReceiptRecord {
  messageId: string;
  accountId: string;
  subject: string;
  recipients: EmailAddress[];
  sentAt: number;
  reads: ReceiptRead[];
}

const SUBJECT_PREFIX =
  /^\s*(lida|lido|leído|leida|read|gelesen|lu|letto|visualizada|confirma[çc][ãa]o de leitura|read receipt|return receipt)\b\s*:?\s*/i;

/** Lê a parte message/disposition-notification (RFC 8098). */
export function parseDisposition(report: string): {
  originalMessageId?: string;
  finalRecipient?: string;
  disposition?: string;
} {
  const field = (name: string) =>
    new RegExp(`^${name}\\s*:\\s*(.+)$`, 'im').exec(report)?.[1]?.trim();
  const original = field('Original-Message-ID');
  const recipient = field('Final-Recipient') ?? field('Original-Recipient');
  const disp = field('Disposition');
  return {
    ...(original ? { originalMessageId: original } : {}),
    ...(recipient
      ? { finalRecipient: recipient.replace(/^rfc822\s*;\s*/i, '').toLowerCase() }
      : {}),
    ...(disp ? { disposition: (disp.split(';')[1] ?? disp).trim().toLowerCase() } : {}),
  };
}

export function isReceiptSubject(subject: string): boolean {
  return SUBJECT_PREFIX.test(subject);
}

/** Guarda o envio para acompanhar as confirmações. */
export async function trackSent(accountId: string, m: OutgoingMessage, sentAt = Date.now()) {
  if (!m.requestReadReceipt || !m.messageId) return;
  await db.receipts.put({
    messageId: m.messageId,
    accountId,
    subject: m.subject,
    recipients: [...m.to, ...(m.cc ?? []), ...(m.bcc ?? [])],
    sentAt,
    reads: [],
  });
}

function norm(id: string) {
  return id.trim().replace(/^<|>$/g, '').toLowerCase();
}

function addRead(r: ReceiptRecord, read: ReceiptRead): boolean {
  const existing = r.reads.find((x) => x.address === read.address);
  if (existing && (existing.via === 'relatorio' || read.via === 'assunto')) return false;
  r.reads = [...r.reads.filter((x) => x.address !== read.address), read];
  return true;
}

/**
 * Procura confirmações de leitura que chegaram na Entrada e marca os envios.
 * Abre só as mensagens com cara de confirmação (assunto "Lida:", "Read:"…) ainda não vistas.
 */
export async function checkReceipts(): Promise<{ checked: number; found: number }> {
  const receipts = await db.receipts.toArray();
  if (!receipts.length) return { checked: 0, found: 0 };
  const since = Math.min(...receipts.map((r) => r.sentAt)) - 60_000;
  const seen = new Set((await db.receiptScans.toArray()).map((s) => s.key));
  const candidates = await db.messages
    .filter(
      (m) =>
        m.receivedAt >= since &&
        !seen.has(m.key) &&
        m.roles.includes('inbox') &&
        isReceiptSubject(m.subject),
    )
    .toArray();
  let found = 0;
  let checked = 0;
  for (const c of candidates) {
    const adapter = resolveAdapter({ id: c.accountId });
    if (!adapter) continue;
    let detail: MessageDetail;
    try {
      detail = await adapter.getMessage(c.id);
    } catch {
      continue;
    }
    checked++;
    const fromAddr = (detail.from.address || c.from.address).toLowerCase();
    const parsed = detail.dispositionReport ? parseDisposition(detail.dispositionReport) : {};
    let target: ReceiptRecord | undefined;
    let via: ReceiptRead['via'] = 'relatorio';
    if (parsed.originalMessageId) {
      const id = norm(parsed.originalMessageId);
      target = receipts.find((r) => norm(r.messageId) === id);
    }
    if (!target) {
      // Sem relatório técnico: casa pelo assunto e pelo remetente (um dos destinatários).
      via = 'assunto';
      const subj = detail.subject.replace(SUBJECT_PREFIX, '').trim().toLowerCase();
      target = receipts
        .filter(
          (r) =>
            r.subject.trim().toLowerCase() === subj &&
            r.sentAt <= c.receivedAt &&
            r.recipients.some((a) => a.address.toLowerCase() === fromAddr),
        )
        .sort((a, b) => b.sentAt - a.sentAt)[0];
    }
    if (target) {
      const read: ReceiptRead = {
        address: parsed.finalRecipient && via === 'relatorio' ? parsed.finalRecipient : fromAddr,
        at: c.receivedAt,
        disposition: parsed.disposition ?? 'displayed',
        via,
      };
      if (addRead(target, read)) {
        await db.receipts.put(target);
        found++;
      }
    }
    await db.receiptScans.put({ key: c.key, at: Date.now() });
  }
  return { checked, found };
}

/** Responde a um pedido de confirmação de leitura (só quando o usuário aceita). */
export async function sendReadReceipt(
  detail: MessageDetail,
  account: { id: string; email: string; displayName?: string },
): Promise<void> {
  if (!detail.readReceiptTo) return;
  const adapter = resolveAdapter(account);
  if (!adapter) throw new Error('Entre novamente na conta (aviso no topo) para enviar.');
  const to = /<([^>]+)>/.exec(detail.readReceiptTo)?.[1] ?? detail.readReceiptTo.trim();
  const mime = buildReadReceipt({
    from: account.displayName
      ? { name: account.displayName, address: account.email }
      : { address: account.email },
    to: { address: to },
    ...(detail.internetMessageId ? { originalMessageId: detail.internetMessageId } : {}),
    originalSubject: detail.subject,
    readAt: new Date(),
  });
  await adapter.send({ mime, from: account.email, recipients: [to] });
}

/** Lembra a resposta dada a cada pedido (para não perguntar de novo). */
export async function receiptAnswered(key: string): Promise<boolean> {
  return !!(await db.receiptAnswers.get(key));
}

export async function answerReceipt(key: string, sent: boolean): Promise<void> {
  await db.receiptAnswers.put({ key, sent, at: Date.now() });
}

export async function forgetReceipt(messageId: string): Promise<void> {
  await db.receipts.delete(messageId);
}
