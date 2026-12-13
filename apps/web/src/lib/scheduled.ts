import { resolveAdapter } from './adapters';
import { saveContact } from './contacts';
import { trackSent } from './read-receipts';
import { playSentSound } from './sounds';
import { db, type ScheduledRecord } from './db';
import { showNotification } from './notifications';
import { buildMime } from '../providers/mime';
import { addLocalSent, requestSyncAfterSend } from './local-sent';

/** Tentativas automáticas antes de deixar o envio parado com erro. */
export const MAX_ATTEMPTS = 3;
const RETRY_MS = 5 * 60_000;

export async function scheduleMessage(
  rec: Omit<ScheduledRecord, 'id' | 'createdAt' | 'status' | 'attempts'>,
): Promise<ScheduledRecord> {
  if (!(rec.sendAt > Date.now())) throw new Error('Escolha uma data e hora no futuro.');
  const full: ScheduledRecord = {
    ...rec,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    status: 'pendente',
    attempts: 0,
  };
  await db.scheduled.add(full);
  return full;
}

export async function reschedule(id: string, sendAt: number): Promise<void> {
  if (!(sendAt > Date.now() - 1000)) throw new Error('Escolha uma data e hora no futuro.');
  await db.scheduled
    .where('id')
    .equals(id)
    .modify((r) => {
      r.sendAt = sendAt;
      r.status = 'pendente';
      r.attempts = 0;
      delete r.lastError;
      delete r.lastTryAt;
    });
}

export async function cancelScheduled(id: string): Promise<void> {
  await db.scheduled.delete(id);
}

let running = false;

/**
 * Envia os e-mails programados cuja hora chegou. Roda com o app aberto (a cada 30 s e ao abrir);
 * o que venceu com o app fechado sai assim que ele é aberto.
 */
export async function sendDueScheduled(now = Date.now()): Promise<number> {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    const due = await db.scheduled.where('sendAt').belowOrEqual(now).toArray();
    for (const r of due) {
      if (
        r.status === 'erro' &&
        (r.attempts >= MAX_ATTEMPTS || now - (r.lastTryAt ?? 0) < RETRY_MS)
      )
        continue;
      const adapter = resolveAdapter({ id: r.accountId });
      if (!adapter) {
        await db.scheduled.update(r.id, {
          lastError: 'Aguardando a senha da conta para enviar (aviso no topo da tela).',
        });
        continue;
      }
      try {
        await adapter.send({
          mime: buildMime(r.message),
          from: r.message.from.address,
          recipients: r.recipients,
          ...(r.threadId ? { threadId: r.threadId } : {}),
        });
        await db.scheduled.delete(r.id);
        await addLocalSent(db, r.accountId, r.message).catch(() => undefined);
        requestSyncAfterSend();
        await trackSent(r.accountId, r.message).catch(() => undefined);
        sent++;
        for (const a of [...r.message.to, ...(r.message.cc ?? []), ...(r.message.bcc ?? [])])
          await saveContact({ email: a.address, ...(a.name ? { name: a.name } : {}) }).catch(
            () => undefined,
          );
        void showNotification('E-mail programado enviado', r.subject || '(sem assunto)');
        void playSentSound();
      } catch (e) {
        await db.scheduled.update(r.id, {
          status: 'erro',
          attempts: r.attempts + 1,
          lastTryAt: Date.now(),
          lastError: e instanceof Error ? e.message : 'Não foi possível enviar.',
        });
      }
    }
  } finally {
    running = false;
  }
  return sent;
}

/** Atalhos de horário (como no Outlook/Gmail). */
export function quickTimes(now = new Date()): { label: string; at: Date }[] {
  const at = (days: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const list: { label: string; at: Date }[] = [
    { label: 'Daqui a 1 hora', at: new Date(now.getTime() + 60 * 60_000) },
  ];
  if (now.getHours() < 17) list.push({ label: 'Hoje às 18:00', at: at(0, 18) });
  list.push(
    { label: 'Amanhã às 08:00', at: at(1, 8) },
    { label: 'Amanhã às 13:00', at: at(1, 13) },
  );
  const toMonday = (8 - now.getDay()) % 7 || 7;
  if (toMonday > 1) list.push({ label: 'Segunda-feira às 08:00', at: at(toMonday, 8) });
  return list;
}

/** Valor para <input type="datetime-local"> no fuso do computador. */
export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const whenFmt = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Hora atual (ms). Separada para uso nas telas. */
export const nowMs = (): number => Date.now();
