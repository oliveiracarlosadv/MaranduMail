import 'fake-indexeddb/auto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as AccountsModule from '../lib/accounts';
import type * as DbModule from '../lib/db';
import type { MailServers } from '../lib/db';
import type * as ImapModule from './imap';
import { textToBase64 } from './encoding';

const servers: MailServers = {
  incoming: {
    protocol: 'imap',
    host: 'imap.exemplo.com',
    port: 993,
    security: 'tls',
    username: 'ana@exemplo.com',
  },
  outgoing: { host: 'smtp.exemplo.com', port: 465, security: 'tls', username: 'ana@exemplo.com' },
};

const HEAD =
  'From: =?UTF-8?Q?Jo=C3=A3o?= <joao@exemplo.com>\r\nTo: ana@exemplo.com\r\nSubject: =?UTF-8?Q?Reuni=C3=A3o?=\r\nContent-Type: multipart/mixed; boundary=x\r\n';
const RAW = `${HEAD}\r\n--x\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nOlá, tudo bem?\r\n--x\r\nContent-Type: application/pdf; name=a.pdf\r\nContent-Disposition: attachment; filename=a.pdf\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERi0=\r\n--x--\r\n`;

const calls: { op: string; body: Record<string, unknown> }[] = [];
let mod: typeof ImapModule;
let accounts: typeof AccountsModule;
let dbm: typeof DbModule;

beforeAll(async () => {
  vi.stubGlobal('maranduDesktop', { apiBase: 'marandu://app/api', platform: 'darwin' });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const op = url.split('/').pop() ?? '';
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    calls.push({ op, body });
    const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    const cred = body.credentials as { password: string } | undefined;
    if (cred && cred.password !== 'certa')
      return reply({ error: 'Usuário ou senha incorretos.', code: 'auth' }, 401);
    switch (op) {
      case 'test':
        return reply({ incoming: true, outgoing: true });
      case 'sync':
        return reply({
          folders: [{ path: 'INBOX', name: 'Caixa de entrada', role: 'inbox' }],
          deltas: [
            {
              path: 'INBOX',
              role: 'inbox',
              name: 'Caixa de entrada',
              uidValidity: 9,
              reset: false,
              added: [
                {
                  uid: 12,
                  flags: ['\\Flagged'],
                  internalDate: '2026-12-10T10:00:00Z',
                  size: 300,
                  headers: HEAD,
                },
              ],
              flags: [{ uid: 5, flags: ['\\Seen'] }],
              removed: [4],
              state: { uidValidity: 9, lastUid: 12, uids: [5, 12] },
            },
          ],
        });
      case 'message':
        return reply({ rawBase64: textToBase64(RAW) });
      case 'send-progress':
        return reply({ sent: 50, total: 100, done: false });
      case 'send':
        if (body.progressId) await new Promise((r) => setTimeout(r, 500));
        return reply({ savedToSent: false, savingToSent: true });
      default:
        return reply({ ok: true, savedToSent: true });
    }
  });
  mod = await import('./imap');
  accounts = await import('../lib/accounts');
  dbm = await import('../lib/db');
});
afterEach(() => {
  calls.length = 0;
});

describe('adaptador IMAP (app de computador)', () => {
  it('sincroniza a Caixa de entrada e só as pastas abertas na tela', async () => {
    const { openFolderView } = await import('../lib/open-folders');
    const a = mod.createImapAdapter('imap:ana@exemplo.com', 'ana@exemplo.com', servers, () => ({
      password: 'certa',
    }));
    const cursor = JSON.stringify({ imap: { INBOX: { uidValidity: 9, lastUid: 5, uids: [5] } } });
    await a.syncDelta(cursor);
    let scope = calls.findLast((c) => c.op === 'sync')!.body.scope as Record<string, unknown>;
    expect(scope).toEqual({ roles: [], paths: [], backfill: 500 });

    const close = openFolderView({ role: 'sent' });
    const closeCustom = openFolderView({ accountId: 'imap:ana@exemplo.com', folderId: 'Clientes' });
    await a.syncDelta(cursor);
    scope = calls.findLast((c) => c.op === 'sync')!.body.scope as Record<string, unknown>;
    expect(scope).toEqual({ roles: ['sent'], paths: ['Clientes'], backfill: 500 });
    close();
    closeCustom();
    await a.syncDelta(cursor);
    scope = calls.findLast((c) => c.op === 'sync')!.body.scope as Record<string, unknown>;
    expect(scope).toMatchObject({ roles: [], paths: [] });
  });

  it('envio com barra de progresso: pergunta o andamento e termina em 100%', async () => {
    const a = mod.createImapAdapter('imap:ana@exemplo.com', 'ana@exemplo.com', servers, () => ({
      password: 'certa',
    }));
    const seen: number[] = [];
    await a.send({
      mime: 'Subject: x\r\n\r\noi',
      from: 'ana@exemplo.com',
      recipients: ['b@exemplo.com'],
      onProgress: (f) => seen.push(f),
    });
    const send = calls.find((c) => c.op === 'send')!;
    expect(send.body.progressId).toMatch(/^[a-z0-9-]{8,64}$/);
    expect(calls.some((c) => c.op === 'send-progress')).toBe(true);
    expect(seen[0]).toBe(0);
    expect(seen).toContain(0.5);
    expect(seen.at(-1)).toBe(1);
    // A senha nunca vai no pedido de progresso.
    for (const c of calls.filter((x) => x.op === 'send-progress'))
      expect(JSON.stringify(c.body)).not.toContain('certa');
  });

  it('converte a sincronização em mensagens, marcações e remoções', async () => {
    const a = mod.createImapAdapter('imap:ana@exemplo.com', 'ana@exemplo.com', servers, () => ({
      password: 'certa',
    }));
    const d = await a.syncDelta(
      JSON.stringify({ imap: { INBOX: { uidValidity: 9, lastUid: 5, uids: [4, 5] } } }),
    );
    expect(d.upserted).toHaveLength(1);
    const m = d.upserted[0]!;
    expect(m.id).toBe('9:12:INBOX');
    expect(m.from).toEqual({ name: 'João', address: 'joao@exemplo.com' });
    expect(m.subject).toBe('Reunião');
    expect(m.starred).toBe(true);
    expect(m.unread).toBe(true);
    expect(m.hasAttachments).toBe(true);
    expect(d.flagChanges).toEqual([{ id: '9:5:INBOX', unread: false, starred: false }]);
    expect(d.removed).toEqual(['9:4:INBOX']);
    expect(JSON.parse(d.cursor).imap.INBOX.lastUid).toBe(12);
  });

  it('abre a mensagem com corpo e anexo', async () => {
    const a = mod.createImapAdapter('x', 'ana@exemplo.com', servers, () => ({ password: 'certa' }));
    const msg = await a.getMessage('9:12:INBOX');
    expect(msg.body.text).toContain('Olá, tudo bem?');
    expect(msg.attachments[0]).toMatchObject({ filename: 'a.pdf', mimeType: 'application/pdf' });
    const bytes = await a.getAttachment('9:12:INBOX', msg.attachments[0]!.id);
    expect(new TextDecoder().decode(bytes)).toBe('%PDF-');
    expect(calls.filter((c) => c.op === 'message')).toHaveLength(1); // usa o cache para o anexo
  });

  it('envia com o envelope SMTP e marca como lida com \\Seen', async () => {
    const a = mod.createImapAdapter('x', 'ana@exemplo.com', servers, () => ({ password: 'certa' }));
    await a.send({
      mime: 'Subject: t\r\n\r\noi',
      from: 'ana@exemplo.com',
      recipients: ['b@exemplo.com'],
    });
    const send = calls.find((c) => c.op === 'send')!.body.req as { recipients: string[] };
    expect(send.recipients).toEqual(['b@exemplo.com']);
    await a.modifyFlags(['9:12:INBOX'], { unread: false });
    expect(calls.find((c) => c.op === 'flags')!.body.req).toEqual({
      folder: 'INBOX',
      uids: [12],
      add: ['\\Seen'],
      remove: [],
    });
  });

  it('conecta a conta sem gravar a senha em lugar nenhum', async () => {
    await expect(
      accounts.connectMailAccount('ana@exemplo.com', servers, { password: 'errada' }),
    ).rejects.toThrow('incorretos');
    const acc = await accounts.connectMailAccount('Ana@Exemplo.com', servers, {
      password: 'certa',
    });
    expect(acc.id).toBe('imap:ana@exemplo.com');
    expect(accounts.hasPassword(acc.id)).toBe(true);
    const stored = JSON.stringify(await dbm.db.accounts.toArray()) + JSON.stringify(localStorage);
    expect(stored).not.toContain('certa');
    await accounts.forgetMailPassword(acc.id);
    expect(accounts.hasPassword(acc.id)).toBe(false);
  });
});
