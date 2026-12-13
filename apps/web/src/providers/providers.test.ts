import { describe, expect, it, vi } from 'vitest';
import { parseAddressList, parseRecipientsInput } from './addresses';
import { base64UrlToBytes, decodeBytes, decodeEntities, textToBase64Url } from './encoding';
import { createGmailAdapter, extractBody, GMAIL_ARCHIVE, toSummary } from './gmail';
import { buildMime, encodeHeaderWord, textToHtml } from './mime';

const b64u = (s: string) => textToBase64Url(s);

describe('endereços', () => {
  it('separa listas respeitando vírgulas entre aspas', () => {
    expect(parseAddressList('"Silva, Ana" <ana@x.com>, bob@y.com')).toEqual([
      { name: 'Silva, Ana', address: 'ana@x.com' },
      { address: 'bob@y.com' },
    ]);
  });
  it('aponta destinatários inválidos', () => {
    expect(parseRecipientsInput('ok@a.com; errado').invalid).toEqual(['errado']);
  });
});

describe('codificação', () => {
  it('base64url ida e volta com acentos', () => {
    expect(decodeBytes(base64UrlToBytes(b64u('Ação ✓')))).toBe('Ação ✓');
  });
  it('decodifica entidades do snippet', () => {
    expect(decodeEntities('d&#39;água &amp; &lt;x&gt;')).toBe("d'água & <x>");
  });
});

describe('MIME', () => {
  it('codifica assunto com acento e não aceita quebra de linha em cabeçalho', () => {
    const mime = buildMime({
      from: { address: 'eu@gmail.com', name: 'João' },
      to: [{ address: 'a@b.com' }],
      subject: 'Olá\r\nBcc: ataque@x.com',
      text: 'oi',
      html: textToHtml('oi'),
    });
    expect(mime).toContain(`Subject: ${encodeHeaderWord('Olá Bcc: ataque@x.com')}`);
    expect(mime).not.toMatch(/^Bcc:/m);
    expect(mime).toContain('From: =?UTF-8?B?');
    expect(mime).toContain('multipart/alternative');
  });
  it('inclui anexos em multipart/mixed', () => {
    const mime = buildMime({
      from: { address: 'eu@gmail.com' },
      to: [{ address: 'a@b.com' }],
      subject: 'Anexo',
      text: 't',
      html: 't',
      inReplyTo: '<id@x>',
      attachments: [
        { filename: 'nota.txt', mimeType: 'text/plain', data: new TextEncoder().encode('abc') },
      ],
    });
    expect(mime).toContain('multipart/mixed');
    expect(mime).toContain('filename="nota.txt"');
    expect(mime).toContain('In-Reply-To: <id@x>');
  });
  it('textToHtml escapa HTML', () => {
    expect(textToHtml('<b>x</b>')).toContain('&lt;b&gt;');
  });
});

describe('Gmail', () => {
  const payload = {
    mimeType: 'multipart/mixed',
    headers: [
      { name: 'From', value: 'Ana <ana@x.com>' },
      { name: 'Subject', value: 'Teste' },
      { name: 'Message-ID', value: '<m1@x>' },
    ],
    parts: [
      {
        mimeType: 'multipart/alternative',
        parts: [
          { mimeType: 'text/plain', headers: [], body: { data: b64u('olá') } },
          { mimeType: 'text/html', headers: [], body: { data: b64u('<p>olá</p>') } },
        ],
      },
      {
        mimeType: 'application/pdf',
        filename: 'a.pdf',
        headers: [],
        body: { attachmentId: 'att1', size: 2048 },
      },
    ],
  };

  it('converte resumo: arquivada quando não está em nenhuma pasta', () => {
    const s = toSummary(
      { id: '1', labelIds: ['UNREAD', 'CATEGORY_UPDATES'], internalDate: '1000', payload },
      'acc',
    );
    expect(s.folderIds).toEqual([GMAIL_ARCHIVE]);
    expect(s.unread).toBe(true);
    expect(s.from).toEqual({ name: 'Ana', address: 'ana@x.com' });
    expect(s.hasAttachments).toBe(true);
  });

  it('extrai corpo e anexos', () => {
    const b = extractBody(payload);
    expect(b.text).toBe('olá');
    expect(b.html).toBe('<p>olá</p>');
    expect(b.attachments).toMatchObject([{ id: 'att1', filename: 'a.pdf', inline: false }]);
  });

  it('sincroniza pelo histórico e refaz tudo quando o cursor expira', async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      const path = url.replace('https://gmail.googleapis.com/gmail/v1/users/me', '');
      calls.push(path.split('?')[0] ?? '');
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      if (path.startsWith('/history')) return json({ error: { message: 'not found' } }, 404);
      if (path.startsWith('/profile'))
        return json({ historyId: '99', emailAddress: 'eu@gmail.com' });
      if (path.startsWith('/messages?'))
        return json({ messages: path.includes('in%3Ainbox') ? [{ id: 'm1' }] : [] });
      if (path.startsWith('/messages/m1'))
        return json({ id: 'm1', labelIds: ['INBOX'], internalDate: '5', payload });
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const gmail = createGmailAdapter('acc', () => Promise.resolve('token'));
      const delta = await gmail.syncDelta('10');
      expect(delta.fullResync).toBe(true);
      expect(delta.cursor).toBe('99');
      expect(delta.upserted.map((m) => m.id)).toEqual(['m1']);
      const auth = fetchMock.mock.calls[0]?.[1] as RequestInit;
      expect((auth.headers as Record<string, string>).Authorization).toBe('Bearer token');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('401 vira "entrar novamente"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    try {
      const gmail = createGmailAdapter('acc', () => Promise.resolve('t'));
      await expect(gmail.listFolders()).rejects.toMatchObject({ code: 'auth_required' });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
