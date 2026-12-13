import { sanitizeIncomingHtml } from '@marandu/email-html';
import { resolveAdapter } from './adapters';
import type { EmailAddress } from '@marandu/email-core';
import { db, type MessageRecord } from './db';
import { printMessage, type PrintableMessage } from './print';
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
  await printWithContacts({
    subject: d.subject,
    from: d.from,
    to: d.to,
    cc: d.cc,
    date: d.receivedAt,
    attachments: d.attachments.filter((a) => !a.inline).map((a) => a.filename),
    bodyHtml,
  });
}

/** Troca os nomes pelos salvos nos Contatos (nome completo) antes de imprimir. */
export async function withContactNames(list: EmailAddress[]): Promise<EmailAddress[]> {
  const [accounts, profile] = await Promise.all([db.accounts.toArray(), db.profile.get('me')]);
  return Promise.all(
    list.map(async (a) => {
      const email = a.address.trim().toLowerCase();
      // Endereço de uma conta sua: nome de exibição da conta ou o nome do seu Perfil.
      const own = accounts.find((x) => x.email.toLowerCase() === email);
      if (own) {
        const display =
          own.displayName && own.displayName.toLowerCase() !== email
            ? own.displayName
            : profile?.name.trim();
        if (display) return { name: display, address: a.address };
      }
      const c = await db.contacts.get(email);
      return c?.name ? { name: c.name, address: a.address } : a;
    }),
  );
}

/** Imprime com os nomes completos dos Contatos no cabeçalho. */
export async function printWithContacts(m: PrintableMessage): Promise<void> {
  const [from, to, cc] = await Promise.all([
    withContactNames([m.from]),
    withContactNames(m.to),
    withContactNames(m.cc),
  ]);
  printMessage({ ...m, from: from[0] ?? m.from, to, cc });
}
