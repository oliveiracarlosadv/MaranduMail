import type { EmailAddress } from '@marandu/email-core';
import { bytesToBase64, textToBase64 } from './encoding';

export interface OutgoingAttachment {
  filename: string;
  mimeType: string;
  data: Uint8Array;
}

export interface OutgoingMessage {
  from: EmailAddress;
  to: EmailAddress[];
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
  subject: string;
  html: string;
  text: string;
  inReplyTo?: string;
  references?: string;
  /** Message-ID próprio (com <>), para reconhecer a confirmação de leitura. */
  messageId?: string;
  /** Pede confirmação de leitura (Disposition-Notification-To, RFC 8098). */
  requestReadReceipt?: boolean;
  attachments?: OutgoingAttachment[];
  /** Imagens dentro do texto, referenciadas no HTML como cid:<contentId>. */
  inlineImages?: (OutgoingAttachment & { contentId: string })[];
}

const NON_ASCII = /[^\x20-\x7e]/;

/** Codifica um cabeçalho com acentos no formato RFC 2047 (=?UTF-8?B?…?=). */
export function encodeHeaderWord(value: string): string {
  if (!NON_ASCII.test(value)) return value;
  return `=?UTF-8?B?${textToBase64(value)}?=`;
}

function encodeAddress(a: EmailAddress): string {
  if (!a.name) return a.address;
  const name = NON_ASCII.test(a.name)
    ? encodeHeaderWord(a.name)
    : `"${a.name.replace(/["\\]/g, '\\$&')}"`;
  return `${name} <${a.address}>`;
}

function wrap76(b64: string): string {
  return b64.replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

function boundary(): string {
  return `marandu_${crypto.randomUUID().replace(/-/g, '')}`;
}

/** Remove quebras de linha de valores de cabeçalho (evita injeção de cabeçalhos). */
function clean(v: string): string {
  return v.replace(/[\r\n]+/g, ' ').trim();
}

/** Monta a mensagem no formato MIME (RFC 5322), pronta para envio pela API do provedor. */
export function buildMime(msg: OutgoingMessage, date = new Date()): string {
  const headers: string[] = [
    `From: ${encodeAddress(msg.from)}`,
    `To: ${msg.to.map(encodeAddress).join(', ')}`,
  ];
  if (msg.cc?.length) headers.push(`Cc: ${msg.cc.map(encodeAddress).join(', ')}`);
  if (msg.bcc?.length) headers.push(`Bcc: ${msg.bcc.map(encodeAddress).join(', ')}`);
  headers.push(`Subject: ${encodeHeaderWord(clean(msg.subject))}`);
  headers.push(`Date: ${date.toUTCString().replace('GMT', '+0000')}`);
  headers.push('MIME-Version: 1.0');
  if (msg.messageId) headers.push(`Message-ID: ${clean(msg.messageId)}`);
  if (msg.requestReadReceipt)
    headers.push(`Disposition-Notification-To: ${encodeAddress(msg.from)}`);
  if (msg.inReplyTo) headers.push(`In-Reply-To: ${clean(msg.inReplyTo)}`);
  if (msg.references) headers.push(`References: ${clean(msg.references)}`);

  const alt = boundary();
  const alternative = [
    `--${alt}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(textToBase64(msg.text)),
    `--${alt}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(textToBase64(msg.html)),
    `--${alt}--`,
  ].join('\r\n');

  // Com imagens no texto: multipart/related (HTML + imagens), dentro do alternative.
  const inline = msg.inlineImages ?? [];
  let body = alternative;
  let bodyType = `multipart/alternative; boundary="${alt}"`;
  if (inline.length) {
    const rel = boundary();
    const relParts = [
      `--${rel}`,
      `Content-Type: multipart/alternative; boundary="${alt}"`,
      '',
      alternative,
    ];
    for (const img of inline) {
      const name = encodeHeaderWord(clean(img.filename)).replace(/"/g, '');
      relParts.push(
        `--${rel}`,
        `Content-Type: ${clean(img.mimeType)}; name="${name}"`,
        `Content-Disposition: inline; filename="${name}"`,
        `Content-ID: <${clean(img.contentId).replace(/[<>]/g, '')}>`,
        'Content-Transfer-Encoding: base64',
        '',
        wrap76(bytesToBase64(img.data)),
      );
    }
    relParts.push(`--${rel}--`);
    body = relParts.join('\r\n');
    bodyType = `multipart/related; type="multipart/alternative"; boundary="${rel}"`;
  }

  const attachments = msg.attachments ?? [];
  if (attachments.length === 0) {
    headers.push(`Content-Type: ${bodyType}`);
    return `${headers.join('\r\n')}\r\n\r\n${body}\r\n`;
  }

  const mixed = boundary();
  headers.push(`Content-Type: multipart/mixed; boundary="${mixed}"`);
  const parts = [`--${mixed}`, `Content-Type: ${bodyType}`, '', body];
  for (const a of attachments) {
    const name = encodeHeaderWord(clean(a.filename)).replace(/"/g, '');
    parts.push(
      `--${mixed}`,
      `Content-Type: ${clean(a.mimeType) || 'application/octet-stream'}; name="${name}"`,
      `Content-Disposition: attachment; filename="${name}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrap76(bytesToBase64(a.data)),
    );
  }
  parts.push(`--${mixed}--`);
  return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}\r\n`;
}

/** Converte o texto digitado (com quebras de linha) em HTML seguro e simples. */
export function textToHtml(text: string): string {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5">${esc
    .split(/\r?\n/)
    .map((l) => (l ? l : '<br>'))
    .join('<br>\n')}</div>`;
}

/** Novo Message-ID no domínio do remetente: <uuid@dominio>. */
export function newMessageId(fromAddress: string): string {
  const domain = fromAddress.split('@')[1]?.replace(/[^a-z0-9.-]/gi, '') || 'marandu.local';
  return `<${crypto.randomUUID()}@${domain}>`;
}

/**
 * Confirmação de leitura (MDN, RFC 8098): multipart/report com uma parte legível
 * e a parte message/disposition-notification que o programa de quem enviou reconhece.
 */
export function buildReadReceipt(
  o: {
    from: EmailAddress;
    to: EmailAddress;
    originalMessageId?: string;
    originalSubject: string;
    readAt: Date;
  },
  date = new Date(),
): string {
  const b = boundary();
  const when = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(
    o.readAt,
  );
  const human = `A mensagem "${clean(o.originalSubject) || '(sem assunto)'}" foi aberta por ${o.from.address} em ${when}.\r\nIsto não garante que ela foi lida ou entendida.`;
  const report = [
    'Reporting-UA: MARANDU MAIL',
    `Final-Recipient: rfc822;${clean(o.from.address)}`,
    ...(o.originalMessageId ? [`Original-Message-ID: ${clean(o.originalMessageId)}`] : []),
    'Disposition: manual-action/MDN-sent-manually; displayed',
  ].join('\r\n');
  return [
    `From: ${encodeAddress(o.from)}`,
    `To: ${encodeAddress(o.to)}`,
    `Subject: ${encodeHeaderWord(`Lida: ${clean(o.originalSubject)}`)}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    ...(o.originalMessageId
      ? [`In-Reply-To: ${clean(o.originalMessageId)}`, `References: ${clean(o.originalMessageId)}`]
      : []),
    'MIME-Version: 1.0',
    `Content-Type: multipart/report; report-type=disposition-notification; boundary="${b}"`,
    '',
    `--${b}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(textToBase64(human)),
    `--${b}`,
    'Content-Type: message/disposition-notification',
    '',
    report,
    `--${b}--`,
    '',
  ].join('\r\n');
}
