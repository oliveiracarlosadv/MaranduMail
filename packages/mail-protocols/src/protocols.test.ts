import { describe, expect, it } from 'vitest';
import { discover, parseAutoconfigXml } from './autoconfig';
import { decodeMailboxName, encodeMailboxName, ImapClient, roleOf, tokenize } from './imap';
import { fromB64, type Transport } from './net';
import { Pop3Client } from './pop3';
import { MailService, type AccountConfig } from './service';
import { SmtpClient } from './smtp';

const enc = new TextEncoder();
const dec = new TextDecoder('latin1');

/** Servidor simulado: recebe as linhas do cliente e responde com `handler`. */
function fakeServer(
  greeting: string,
  handler: (line: string, raw: Uint8Array) => string | undefined,
) {
  const queue: Uint8Array[] = [enc.encode(greeting)];
  const waiters: ((v: Uint8Array | null) => void)[] = [];
  const log: string[] = [];
  let pendingLiteral = 0;
  let literalBuf = '';
  let carry = '';
  const push = (s: string) => {
    const w = waiters.shift();
    if (w) w(enc.encode(s));
    else queue.push(enc.encode(s));
  };
  const transport: Transport = {
    read: () =>
      queue.length ? Promise.resolve(queue.shift()!) : new Promise((r) => waiters.push(r)),
    async write(data) {
      let text = carry + dec.decode(data);
      carry = '';
      while (text.length) {
        if (pendingLiteral > 0) {
          const take = text.slice(0, pendingLiteral);
          literalBuf += take;
          pendingLiteral -= take.length;
          text = text.slice(take.length);
          continue;
        }
        const i = text.indexOf('\r\n');
        if (i < 0) {
          carry = text;
          return;
        }
        const line = text.slice(0, i);
        text = text.slice(i + 2);
        const lit = /\{(\d+)\}$/.exec(line);
        if (lit) {
          pendingLiteral = Number(lit[1]);
          literalBuf = line;
          push('+ pronto\r\n');
          continue;
        }
        const full = literalBuf ? literalBuf + '<LIT>' + line : line;
        literalBuf = '';
        log.push(full);
        const reply = handler(full, data);
        if (reply) push(reply);
      }
    },
    startTls: async () => transport,
    close: async () => undefined,
  };
  return { transport, log };
}

const HEADERS = 'From: Ana <ana@exemplo.com>\r\nSubject: Olá\r\n\r\n';
const RAW = 'From: Ana <ana@exemplo.com>\r\nSubject: Teste\r\n\r\nCorpo da mensagem\r\n';

function imapServer(opts: {
  uids: number[];
  seen?: number[];
  uidValidity?: number;
  loginOk?: boolean;
  custom?: boolean;
}) {
  const appended: string[] = [];
  const srv = fakeServer('* OK IMAP pronto\r\n', (line) => {
    const [tag, cmd = '', ...rest] = line.split(' ');
    const ok = (extra = '') => `${extra}${tag} OK feito\r\n`;
    const up = cmd.toUpperCase();
    if (up === 'CAPABILITY') return ok('* CAPABILITY IMAP4rev1 UIDPLUS MOVE\r\n');
    if (up === 'LOGIN')
      return opts.loginOk === false
        ? `${tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n`
        : ok();
    if (up === 'LIST')
      return ok(
        '* LIST (\\HasNoChildren) "/" "INBOX"\r\n* LIST (\\HasNoChildren \\Sent) "/" "Enviados"\r\n* LIST (\\Noselect) "/" "[Gmail]"\r\n* LIST () "." "INBOX.Lixeira"\r\n' +
          (opts.custom
            ? '* LIST (\\HasNoChildren) "/" "Clientes/Silva"\r\n* LIST (\\HasNoChildren \\Important) "/" "[Gmail]/Importante"\r\n'
            : ''),
      );
    if (up === 'EXAMINE' || up === 'SELECT')
      return ok(
        `* ${opts.uids.length} EXISTS\r\n* OK [UIDVALIDITY ${opts.uidValidity ?? 7}] ok\r\n* OK [UIDNEXT ${Math.max(0, ...opts.uids) + 1}] ok\r\n`,
      );
    if (up === 'UID' && rest[0] === 'SEARCH') {
      const crit = rest.slice(1).join(' ');
      const m = /UID (\d+):\*/.exec(crit);
      const list = m ? opts.uids.filter((u) => u >= Number(m[1])) : opts.uids;
      return ok(`* SEARCH ${(list.length ? list : opts.uids.slice(-1)).join(' ')}\r\n`);
    }
    if (up === 'UID' && rest[0] === 'FETCH') {
      const set = rest[1] ?? '';
      const wanted = set.includes(':')
        ? opts.uids.filter((u) => u >= Number(set.split(':')[0]))
        : set.split(',').map(Number);
      const items = rest.slice(2).join(' ');
      let out = '';
      wanted.forEach((u, i) => {
        const flags = opts.seen?.includes(u) ? '\\Seen' : '';
        if (items.includes('BODY.PEEK[]'))
          out += `* ${i + 1} FETCH (UID ${u} BODY[] {${RAW.length}}\r\n${RAW})\r\n`;
        else if (items.includes('HEADER.FIELDS'))
          out += `* ${i + 1} FETCH (UID ${u} FLAGS (${flags}) INTERNALDATE "17-Jul-2026 02:44:25 -0300" RFC822.SIZE 4286 BODY[HEADER.FIELDS (FROM SUBJECT)] {${enc.encode(HEADERS).length}}\r\n${HEADERS})\r\n`;
        else out += `* ${i + 1} FETCH (UID ${u} FLAGS (${flags}))\r\n`;
      });
      return ok(out);
    }
    if (up === 'APPEND') {
      appended.push(line);
      return ok();
    }
    if (up === 'LOGOUT') return ok('* BYE\r\n');
    return ok();
  });
  return { ...srv, appended };
}

describe('IMAP', () => {
  it('tokeniza listas, textos e literais', () => {
    const t = tokenize({
      text: '1 FETCH (UID 5 FLAGS (\\Seen) BODY[HEADER.FIELDS (FROM)] \u0000L0\u0000)',
      literals: [enc.encode('x')],
    });
    expect(t[0]).toBe('1');
    const list = t[2] as unknown[];
    expect(list[0]).toBe('UID');
    expect(list[3]).toEqual(['\\Seen']);
    expect(list[4]).toBe('BODY[HEADER.FIELDS (FROM)]');
    expect(list[5]).toBeInstanceOf(Uint8Array);
  });

  it('decodifica nomes de pasta em UTF-7 modificado e deduz papéis', () => {
    expect(decodeMailboxName('Itens &AOk-xclu&AO0-dos')).toBe('Itens éxcluídos');
    expect(roleOf('INBOX.Lixeira', '.', [])).toBe('trash');
    expect(roleOf('X', '/', ['\\Junk'])).toBe('spam');
  });

  it('entra, lista pastas (ignora \\Noselect), lê cabeçalhos e a mensagem', async () => {
    const s = imapServer({ uids: [3, 4], seen: [3] });
    const c = await ImapClient.open(s.transport, false);
    await c.login('ana@exemplo.com', 'se"nha');
    expect(s.log.some((l) => l.includes('LOGIN "ana@exemplo.com" "se\\"nha"'))).toBe(true);
    const folders = await c.listFolders();
    expect(folders.map((f) => [f.path, f.role])).toEqual([
      ['INBOX', 'inbox'],
      ['Enviados', 'sent'],
      ['INBOX.Lixeira', 'trash'],
    ]);
    const sel = await c.select('INBOX');
    expect(sel).toEqual({ uidValidity: 7, exists: 2, uidNext: 5 });
    const h = await c.fetchHeaders('3,4');
    expect(h.map((x) => [x.uid, x.flags])).toEqual([
      [3, ['\\Seen']],
      [4, []],
    ]);
    expect(h[0]?.headers).toContain('Subject:');
    expect(new TextDecoder().decode(await c.fetchRaw(4))).toContain('Corpo da mensagem');
  });

  it('senha com acento vai como literal', async () => {
    const s = imapServer({ uids: [] });
    const c = await ImapClient.open(s.transport, false);
    await c.login('ana', 'ação');
    expect(s.log.some((l) => l.includes('<LIT>'))).toBe(true);
  });

  it('senha errada vira erro de autenticação', async () => {
    const s = imapServer({ uids: [], loginOk: false });
    const c = await ImapClient.open(s.transport, false);
    await expect(c.login('a', 'b')).rejects.toMatchObject({ code: 'auth' });
  });
});

describe('MailService (IMAP)', () => {
  const acc: AccountConfig = {
    email: 'ana@exemplo.com',
    incoming: {
      protocol: 'imap',
      host: 'imap.exemplo.com',
      port: 993,
      security: 'tls',
      username: 'ana@exemplo.com',
    },
    outgoing: { host: 'smtp.exemplo.com', port: 465, security: 'tls', username: 'ana@exemplo.com' },
  };

  it('primeira sincronização e depois só o que mudou', async () => {
    let uids = [1, 2, 3];
    const svc = new MailService(async () => imapServer({ uids, seen: [2] }).transport);
    const first = await svc.syncImap(acc, { password: 'x' }, {});
    const inbox = first.deltas.find((d) => d.role === 'inbox')!;
    expect(inbox.reset).toBe(true);
    expect(inbox.added.map((a) => a.uid)).toEqual([1, 2, 3]);
    expect(inbox.state).toEqual({
      uidValidity: 7,
      lastUid: 3,
      uids: [1, 2, 3],
      oldest: 1,
      complete: true,
    });

    uids = [2, 3, 4]; // 1 foi apagada, 4 chegou
    const second = await svc.syncImap(acc, { password: 'x' }, { INBOX: inbox.state });
    const d = second.deltas.find((x) => x.role === 'inbox')!;
    expect(d.reset).toBe(false);
    expect(d.added.map((a) => a.uid)).toEqual([4]);
    expect(d.removed).toEqual([1]);
    expect(d.flags.find((f) => f.uid === 2)?.flags).toEqual(['\\Seen']);
    expect(d.state.uids).toEqual([2, 3, 4]);
  });

  it('sincroniza também as pastas e marcadores do usuário, sem "Importante"', async () => {
    const svc = new MailService(async () => imapServer({ uids: [1, 2], custom: true }).transport);
    const r = await svc.syncImap(acc, { password: 'x' }, {});
    const custom = r.deltas.filter((d) => d.role === 'custom');
    expect(custom.map((d) => [d.path, d.name])).toEqual([['Clientes/Silva', 'Clientes / Silva']]);
    expect(custom[0]?.added.map((a) => a.uid)).toEqual([1, 2]);
  });

  it('cria pasta com acento (UTF-7) e assina; move para ela com UID MOVE', async () => {
    let srv: ReturnType<typeof imapServer> | undefined;
    const svc = new MailService(
      async () => (srv = imapServer({ uids: [1, 2], custom: true })).transport,
    );
    const r = await svc.createFolder(acc, { password: 'x' }, { name: 'Petições' });
    expect(r).toEqual({ path: 'Peti&AOcA9Q-es', name: 'Petições' });
    expect(srv!.log.some((l) => / CREATE "Peti&AOcA9Q-es"$/.test(l))).toBe(true);
    expect(srv!.log.some((l) => / SUBSCRIBE "Peti&AOcA9Q-es"$/.test(l))).toBe(true);
    await expect(svc.createFolder(acc, { password: 'x' }, { name: 'a/b' })).rejects.toThrow('/');
    await expect(
      svc.createFolder(acc, { password: 'x' }, { name: 'Clientes/Silva'.split('/')[0]! + 'x' }),
    ).resolves.toBeTruthy();

    await svc.move(
      acc,
      { password: 'x' },
      { folder: 'INBOX', uids: [1, 2], toPath: 'Clientes/Silva' },
    );
    expect(srv!.log.some((l) => / UID MOVE 1,2 "Clientes\/Silva"$/.test(l))).toBe(true);
    await expect(
      svc.move(acc, { password: 'x' }, { folder: 'INBOX', uids: [1], toPath: 'Nao/Existe' }),
    ).rejects.toThrow('não existe');
  });

  it('POP3 não tem pastas: avisa em vez de fingir', async () => {
    const svc = new MailService(async () => imapServer({ uids: [1] }).transport);
    const pop = { ...acc, incoming: { ...acc.incoming, protocol: 'pop3' as const } };
    await expect(svc.createFolder(pop, { password: 'x' }, { name: 'X' })).rejects.toThrow('POP3');
  });

  it('só a Caixa de entrada (e as pastas abertas); depois traz os antigos até o fim', async () => {
    const uids = Array.from({ length: 700 }, (_, i) => i + 1);
    const svc = new MailService(async () => imapServer({ uids }).transport);
    const first = await svc.syncImap(acc, { password: 'x' }, {}, {});
    expect(first.deltas.map((d) => d.role)).toEqual(['inbox']); // sem Enviados, Lixeira…
    const inbox = first.deltas[0]!;
    expect(inbox.added).toHaveLength(300);
    expect(inbox.state).toMatchObject({ oldest: 401, complete: false });

    const second = await svc.syncImap(
      acc,
      { password: 'x' },
      { INBOX: inbox.state },
      {
        backfill: 500,
      },
    );
    const d2 = second.deltas[0]!;
    expect(d2.added.map((a) => a.uid)).toEqual(uids.slice(0, 400)); // os 400 mais antigos
    expect(d2.state).toMatchObject({ oldest: 1, complete: true });

    // Enviados aberto na tela: entra na rodada.
    const third = await svc.syncImap(
      acc,
      { password: 'x' },
      { INBOX: d2.state },
      {
        roles: ['sent'],
      },
    );
    expect(third.deltas.map((d) => d.role)).toEqual(['inbox', 'sent']);
  });

  it('nunca devolve a senha', async () => {
    const svc = new MailService(async () => imapServer({ uids: [1] }).transport);
    const r = await svc.syncImap(acc, { password: 'SEGREDO123' }, {});
    expect(JSON.stringify(r)).not.toContain('SEGREDO123');
  });
});

describe('POP3', () => {
  it('lista, lê cabeçalhos e mensagem, desfaz dot-stuffing', async () => {
    const s = fakeServer('+OK POP3 pronto\r\n', (line) => {
      if (line.startsWith('USER') || line.startsWith('PASS') || line === 'QUIT') return '+OK\r\n';
      if (line === 'UIDL') return '+OK\r\n1 aaa\r\n2 bbb\r\n.\r\n';
      if (line === 'LIST') return '+OK\r\n1 100\r\n2 200\r\n.\r\n';
      if (line === 'TOP 2 0') return '+OK\r\nSubject: Oi\r\n\r\n.\r\n';
      if (line === 'RETR 2') return '+OK\r\nSubject: Oi\r\n\r\n..linha com ponto\r\n.\r\n';
      return '-ERR\r\n';
    });
    const c = await Pop3Client.open(s.transport, false);
    await c.login('ana', 'x');
    expect(await c.uidl()).toEqual([
      { n: 1, uid: 'aaa' },
      { n: 2, uid: 'bbb' },
    ]);
    expect(await c.headers(2)).toContain('Subject: Oi');
    expect(await c.retrieve(2)).toContain('\r\n.linha com ponto');
  });

  it('senha errada vira erro de autenticação sem mostrar a senha', async () => {
    const s = fakeServer('+OK\r\n', (line) =>
      line.startsWith('PASS') ? '-ERR invalid\r\n' : '+OK\r\n',
    );
    const c = await Pop3Client.open(s.transport, false);
    const e = await c.login('ana', 'SEGREDO').catch((x: Error) => x);
    expect(e).toMatchObject({ code: 'auth' });
    expect(String((e as Error).message)).not.toContain('SEGREDO');
  });
});

describe('SMTP', () => {
  it('autentica com PLAIN e envia com dot-stuffing', async () => {
    let data = '';
    let inData = false;
    const s = fakeServer('220 pronto\r\n', (line) => {
      if (inData) {
        if (line === '.') {
          inData = false;
          return '250 aceito\r\n';
        }
        data += line + '\n';
        return undefined;
      }
      if (line.startsWith('EHLO')) return '250-ola\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 1000\r\n';
      if (line.startsWith('AUTH PLAIN')) return '235 ok\r\n';
      if (line.startsWith('MAIL FROM') || line.startsWith('RCPT TO')) return '250 ok\r\n';
      if (line === 'DATA') {
        inData = true;
        return '354 vai\r\n';
      }
      if (line === 'QUIT') return '221 tchau\r\n';
      return '500\r\n';
    });
    const c = await SmtpClient.open(s.transport, false);
    await c.login('ana@exemplo.com', 'x');
    await c.send('ana@exemplo.com', ['b@exemplo.com'], 'Subject: t\r\n\r\n.começa com ponto\r\n');
    expect(s.log).toContain('RCPT TO:<b@exemplo.com>');
    expect(data).toContain('..come');
  });

  it('informa o progresso do envio em pedaços, até o total', async () => {
    let inData = false;
    const s = fakeServer('220 pronto\r\n', (line) => {
      if (inData) {
        if (line === '.') {
          inData = false;
          return '250 aceito\r\n';
        }
        return undefined;
      }
      if (line.startsWith('EHLO')) return '250 ola\r\n';
      if (line === 'DATA') {
        inData = true;
        return '354 vai\r\n';
      }
      if (line === 'QUIT') return '221 tchau\r\n';
      return '250 ok\r\n';
    });
    const c = await SmtpClient.open(s.transport, false);
    const seen: number[] = [];
    const raw = 'Subject: t\r\n\r\n' + ('B'.repeat(70) + '\r\n').repeat(4000); // ~288 KB
    await c.send('a@exemplo.com', ['b@exemplo.com'], raw, (sent, total) =>
      seen.push(Math.round((sent / total) * 100)),
    );
    expect(seen[0]).toBe(0);
    expect(seen.length).toBeGreaterThan(4);
    expect(seen.at(-1)).toBe(100);
    expect([...seen].sort((x, y) => x - y)).toEqual(seen); // só sobe
  });
});

describe('Enviar: tela liberada logo após o SMTP', () => {
  it('responde quando o SMTP aceita; a cópia em Enviados sobe depois', async () => {
    const order: string[] = [];
    let inData = false;
    const smtp = () =>
      fakeServer('220 pronto\r\n', (line) => {
        if (inData) {
          if (line === '.') {
            inData = false;
            order.push('smtp-aceitou');
            return '250 aceito\r\n';
          }
          return undefined;
        }
        if (line.startsWith('EHLO')) return '250-ola\r\n250 AUTH PLAIN\r\n';
        if (line.startsWith('AUTH')) return '235 ok\r\n';
        if (line === 'DATA') {
          inData = true;
          return '354 vai\r\n';
        }
        if (line === 'QUIT') return '221 tchau\r\n';
        return '250 ok\r\n';
      });
    let imap: ReturnType<typeof imapServer> | undefined;
    const svc = new MailService(async (addr) =>
      addr.host.startsWith('smtp')
        ? smtp().transport
        : (imap = imapServer({ uids: [1] })).transport,
    );
    const acc: AccountConfig = {
      email: 'ana@exemplo.com',
      incoming: {
        protocol: 'imap',
        host: 'imap.exemplo.com',
        port: 993,
        security: 'tls',
        username: 'ana@exemplo.com',
      },
      outgoing: {
        host: 'smtp.exemplo.com',
        port: 465,
        security: 'tls',
        username: 'ana@exemplo.com',
      },
    };
    const raw = 'Subject: t\r\n\r\n' + 'A'.repeat(200_000) + '\r\n';
    const r = await svc.send(
      acc,
      { password: 'x' },
      {
        from: 'ana@exemplo.com',
        recipients: ['b@exemplo.com'],
        rawBase64: btoa(raw),
        saveToSent: true,
      },
    );
    order.push('tela-liberada');
    expect(r).toEqual({ savedToSent: false, savingToSent: true });
    expect(await svc.lastSentCopy).toBe(true);
    expect(order).toEqual(['smtp-aceitou', 'tela-liberada']);
    expect(imap!.appended.some((l) => l.includes('"Enviados"'))).toBe(true);
  });
});

describe('Configuração automática', () => {
  const xml = `<clientConfig><emailProvider id="x"><displayName>Exemplo</displayName>
    <incomingServer type="imap"><hostname>imap.%EMAILDOMAIN%</hostname><port>993</port><socketType>SSL</socketType><username>%EMAILADDRESS%</username></incomingServer>
    <incomingServer type="pop3"><hostname>pop.exemplo.com</hostname><port>995</port><socketType>SSL</socketType><username>%EMAILLOCALPART%</username></incomingServer>
    <outgoingServer type="smtp"><hostname>smtp.exemplo.com</hostname><port>25</port><socketType>plain</socketType><username>x</username></outgoingServer>
    <outgoingServer type="smtp"><hostname>smtp.exemplo.com</hostname><port>587</port><socketType>STARTTLS</socketType><username>%EMAILADDRESS%</username></outgoingServer>
  </emailProvider></clientConfig>`;

  it('lê o XML do Thunderbird e ignora servidores sem criptografia', () => {
    const c = parseAutoconfigXml(xml, 'ana@exemplo.com')!;
    expect(c.incoming).toEqual({
      protocol: 'imap',
      host: 'imap.exemplo.com',
      port: 993,
      security: 'tls',
      username: 'ana@exemplo.com',
    });
    expect(c.alternative?.username).toBe('ana');
    expect(c.outgoing.port).toBe(587);
  });

  it('provedores conhecidos não precisam de internet', async () => {
    const c = await discover('fulano@uol.com.br', {
      fetch: () => Promise.reject(new Error('sem rede')),
    });
    expect(c.source).toBe('conhecido');
    expect(c.incoming.host).toBe('imap.uol.com.br');
  });

  it('usa a base do Thunderbird e, se nada achar, dá um palpite', async () => {
    const ok = await discover('ana@exemplo.com', {
      fetch: async (url) => ({ ok: url.includes('thunderbird'), text: async () => xml }),
    });
    expect(ok.source).toBe('thunderbird');
    const guess = await discover('ana@desconhecido.com', {
      fetch: async () => ({ ok: false, text: async () => '' }),
    });
    expect(guess.source).toBe('palpite');
    expect(guess.incoming.host).toBe('imap.desconhecido.com');
  });

  it('reconhece hospedagem pelo MX', async () => {
    const c = await discover('ana@escritorio.com.br', {
      fetch: async () => ({ ok: false, text: async () => '' }),
      resolveMx: async () => ['aspmx.l.google.com'],
    });
    expect(c.source).toBe('mx');
    expect(c.incoming.host).toBe('imap.gmail.com');
  });
});

it('fromB64 ida e volta', () => {
  expect(new TextDecoder().decode(fromB64(btoa('abc')))).toBe('abc');
});

describe('nome de pasta em UTF-7 modificado', () => {
  it('codifica e volta igual, com acentos, & e emoji', () => {
    for (const n of ['Petições', 'Clientes & Processos', 'Ação 2026 ✅', 'Simples'])
      expect(decodeMailboxName(encodeMailboxName(n))).toBe(n);
    expect(encodeMailboxName('Petições')).toBe('Peti&AOcA9Q-es');
    expect(encodeMailboxName('A&B')).toBe('A&-B');
  });
});
