import type { MaranduDB, MessageRecord } from './db';
import type { OutgoingMessage } from '../providers/mime';

/** Prefixo do id das cópias locais de e-mails recém-enviados. */
export const LOCAL_SENT = 'local-sent:';
const KEEP_MS = 24 * 60 * 60 * 1000;
const MATCH_MS = 30 * 60 * 1000;

export const isLocalSent = (id: string | undefined) => !!id?.startsWith(LOCAL_SENT);

/**
 * O servidor confirmou o envio: mostra o e-mail em Enviados na hora, sem esperar a próxima
 * sincronização. A cópia some sozinha quando a mensagem do servidor chega (ou em 24 h).
 */
export async function addLocalSent(
  database: MaranduDB,
  accountId: string,
  message: OutgoingMessage,
  sentAt = Date.now(),
): Promise<void> {
  const id = `${LOCAL_SENT}${message.messageId ?? crypto.randomUUID()}`;
  const rec: MessageRecord = {
    id,
    key: `${accountId}:${id}`,
    accountId,
    folderIds: [],
    from: message.from,
    to: message.to,
    cc: message.cc ?? [],
    subject: message.subject,
    snippet: message.text.replace(/\s+/g, ' ').trim().slice(0, 200),
    receivedAt: sentAt,
    unread: false,
    starred: false,
    hasAttachments: (message.attachments?.length ?? 0) > 0,
    roles: ['sent'],
  };
  await database.messages.put(rec);
}

/** Remove as cópias locais que já chegaram do servidor (mesmo assunto, perto do horário) ou antigas. */
export async function reconcileLocalSent(
  database: MaranduDB,
  accountId: string,
  arrived: MessageRecord[],
  now = Date.now(),
): Promise<void> {
  const locals = (await database.messages.where('accountId').equals(accountId).toArray()).filter(
    (m) => isLocalSent(m.id),
  );
  if (!locals.length) return;
  const real = arrived.filter((m) => m.roles.includes('sent') && !isLocalSent(m.id));
  const gone = locals.filter(
    (l) =>
      now - l.receivedAt > KEEP_MS ||
      real.some(
        (r) =>
          r.subject.trim() === l.subject.trim() && Math.abs(r.receivedAt - l.receivedAt) < MATCH_MS,
      ),
  );
  await database.messages.bulkDelete(gone.map((m) => m.key));
}

let afterSend: (() => void) | null = null;

/** Registrado pela sincronização do app. */
export function setAfterSend(fn: (() => void) | null): void {
  afterSend = fn;
}

/** Depois de enviar: sincroniza já (e de novo em 10 s, para servidores que demoram a pôr em Enviados). */
export function requestSyncAfterSend(): void {
  afterSend?.();
}
