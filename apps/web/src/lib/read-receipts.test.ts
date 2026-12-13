import PostalMime from 'postal-mime';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildMime, buildReadReceipt, newMessageId } from '../providers/mime';
import { registerAdapter, unregisterAdapter, type MailAdapter } from './adapters';
import { db } from './db';
import { checkReceipts, isReceiptSubject, parseDisposition, trackSent } from './read-receipts';

const ACC = 'imap:ana@exemplo.com';
const base = {
  from: { name: 'Ana', address: 'ana@exemplo.com' },
  to: [{ name: 'Beto', address: 'beto@exemplo.com' }],
  subject: 'Contrato',
  text: 'Olá',
  html: '<p>Olá</p>',
};

describe('relatório de leitura', () => {
  beforeEach(async () => {
    await Promise.all([db.receipts.clear(), db.receiptScans.clear(), db.messages.clear()]);
    unregisterAdapter(ACC);
  });

  it('pede a confirmação no cabeçalho, com Message-ID próprio', () => {
    const id = newMessageId('ana@exemplo.com');
    expect(id).toMatch(/^<[0-9a-f-]{36}@exemplo\.com>$/);
    const mime = buildMime({ ...base, messageId: id, requestReadReceipt: true });
    expect(mime).toContain(`Message-ID: ${id}`);
    expect(mime).toContain('Disposition-Notification-To: "Ana" <ana@exemplo.com>');
    expect(buildMime(base)).not.toContain('Disposition-Notification-To');
  });

  it('a confirmação gerada é um relatório válido e legível pelo leitor de e-mails', async () => {
    const mime = buildReadReceipt({
      from: { address: 'beto@exemplo.com' },
      to: { address: 'ana@exemplo.com' },
      originalMessageId: '<abc@exemplo.com>',
      originalSubject: 'Contrato',
      readAt: new Date(2026, 11, 13, 10, 0),
    });
    expect(mime).toContain('report-type=disposition-notification');
    const p = await PostalMime.parse(mime);
    expect(p.subject).toBe('Lida: Contrato');
    const part = p.attachments.find((a) => a.mimeType === 'message/disposition-notification');
    expect(part).toBeTruthy();
    const text =
      typeof part!.content === 'string'
        ? part!.content
        : new TextDecoder().decode(part!.content as ArrayBuffer);
    expect(parseDisposition(text)).toEqual({
      originalMessageId: '<abc@exemplo.com>',
      finalRecipient: 'beto@exemplo.com',
      disposition: 'displayed',
    });
  });

  it('reconhece assuntos de confirmação em vários idiomas', () => {
    for (const s of ['Lida: Contrato', 'Read: Contrato', 'Leído: x', 'Confirmação de leitura: x'])
      expect(isReceiptSubject(s)).toBe(true);
    expect(isReceiptSubject('Leitura do contrato')).toBe(false);
  });

  it('marca o destinatário como leu, pelo relatório e, sem ele, pelo assunto', async () => {
    const id = '<m1@exemplo.com>';
    const sentAt = Date.now() - 60_000;
    await trackSent(
      ACC,
      {
        ...base,
        to: [...base.to, { address: 'caio@exemplo.com' }],
        messageId: id,
        requestReadReceipt: true,
      },
      sentAt,
    );
    const summary = (n: string, from: string) => ({
      key: `${ACC}:${n}`,
      id: n,
      accountId: ACC,
      folderIds: ['INBOX'],
      roles: ['inbox' as const],
      from: { address: from },
      to: [],
      cc: [],
      subject: 'Lida: Contrato',
      snippet: '',
      receivedAt: Date.now(),
      unread: true,
      starred: false,
      hasAttachments: false,
    });
    await db.messages.bulkPut([
      summary('r1', 'beto@exemplo.com'),
      summary('r2', 'caio@exemplo.com'),
    ]);
    registerAdapter(ACC, {
      getMessage: async (mid: string) => ({
        ...summary(mid, mid === 'r1' ? 'beto@exemplo.com' : 'caio@exemplo.com'),
        bcc: [],
        replyTo: [],
        body: {},
        attachments: [],
        ...(mid === 'r1'
          ? {
              dispositionReport: `Final-Recipient: rfc822;beto@exemplo.com\r\nOriginal-Message-ID: ${id}\r\nDisposition: automatic-action/MDN-sent-automatically; displayed`,
            }
          : {}),
      }),
    } as unknown as MailAdapter);
    expect(await checkReceipts()).toEqual({ checked: 2, found: 2 });
    const r = await db.receipts.get(id);
    expect(r?.reads.map((x) => [x.address, x.via]).sort()).toEqual([
      ['beto@exemplo.com', 'relatorio'],
      ['caio@exemplo.com', 'assunto'],
    ]);
    // Já vistas: não abre de novo.
    expect(await checkReceipts()).toEqual({ checked: 0, found: 0 });
  });
});
