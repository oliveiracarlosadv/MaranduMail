import { sanitizeIncomingHtml } from '@marandu/email-html';
import { resolveAdapter } from './adapters';
import type { MessageRecord } from './db';
import { printMessage } from './print';
import { bytesToBase64 } from '../providers/encoding';

const escText = (t: string) =>
  `<pre style="font-family:inherit;white-space:pre-wrap">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`;

/** Imprime uma mensagem da lista (Entrada, Enviados…), com as imagens embutidas. */
export async function printStoredMessage(
  m: MessageRecord,
  allowRemoteImages: boolean,
): Promise<void> {
  const adapter = resolveAdapter({ id: m.accountId });
  if (!adapter) throw new Error('Entre na conta para imprimir esta mensagem.');
  const d = await adapter.getMessage(m.id);
  const inline: Record<string, string> = {};
  for (const a of d.attachments.filter((x) => x.inline && x.contentId).slice(0, 20)) {
    try {
      const bytes = await adapter.getAttachment(d.id, a.id);
      inline[a.contentId as string] = `data:${a.mimeType};base64,${bytesToBase64(bytes)}`;
    } catch {
      /* imagem embutida indisponível */
    }
  }
  const bodyHtml = d.body.html
    ? sanitizeIncomingHtml(d.body.html, { allowRemoteImages, inlineImages: inline }).html
    : escText(d.body.text ?? '');
  printMessage({
    subject: d.subject,
    from: d.from,
    to: d.to,
    cc: d.cc,
    date: d.receivedAt,
    attachments: d.attachments.filter((a) => !a.inline).map((a) => a.filename),
    bodyHtml,
  });
}
