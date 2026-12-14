import { latin1Bytes, ProtocolError, utf8, Wire, type Transport } from './net';

/** Token de uma resposta IMAP: átomo, texto, lista ou literal (bytes). */
export type Token = string | null | Uint8Array | Token[];

interface RawLine {
  text: string;
  literals: Uint8Array[];
}

const LITERAL_MARK = '\u0000L';

/** Lê uma linha completa de resposta, juntando os literais {n}. */
async function readResponseLine(wire: Wire): Promise<RawLine> {
  let text = '';
  const literals: Uint8Array[] = [];
  for (;;) {
    const line = await wire.readLine();
    const m = /\{(\d+)\+?\}$/.exec(line);
    if (!m) return { text: text + line, literals };
    const n = Number(m[1]);
    if (n > 60 * 1024 * 1024) throw new ProtocolError('too_large', 'Mensagem grande demais.');
    text += line.slice(0, m.index) + LITERAL_MARK + literals.length + '\u0000';
    literals.push(await wire.readBytes(n));
  }
}

/** Converte a linha em tokens (listas entre parênteses, textos entre aspas, literais). */
export function tokenize(raw: RawLine): Token[] {
  const s = raw.text;
  let i = 0;
  const parseList = (close: string | null): Token[] => {
    const out: Token[] = [];
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') {
        i++;
        continue;
      }
      if (close && c === close) {
        i++;
        return out;
      }
      if (c === '(') {
        i++;
        out.push(parseList(')'));
      } else if (c === '"') {
        i++;
        let v = '';
        while (i < s.length && s[i] !== '"') {
          if (s[i] === '\\') i++;
          v += s[i] ?? '';
          i++;
        }
        i++;
        out.push(v);
      } else if (s.startsWith(LITERAL_MARK, i)) {
        i += LITERAL_MARK.length;
        const end = s.indexOf('\u0000', i);
        out.push(raw.literals[Number(s.slice(i, end))] ?? new Uint8Array());
        i = end + 1;
      } else {
        let j = i;
        // átomos podem conter [ ] (ex.: BODY[HEADER.FIELDS (FROM)]) — junta até o ] correspondente
        let depth = 0;
        while (j < s.length) {
          const ch = s[j];
          if (ch === '[') depth++;
          else if (ch === ']') depth--;
          else if (depth === 0 && (ch === ' ' || ch === '(' || ch === ')' || ch === close)) break;
          j++;
        }
        const atom = s.slice(i, j);
        out.push(atom.toUpperCase() === 'NIL' ? null : atom);
        i = j;
      }
    }
    return out;
  };
  return parseList(null);
}

export function tokenText(t: Token | undefined): string {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  if (t instanceof Uint8Array) return new TextDecoder('latin1').decode(t);
  return '';
}

/** Texto entre aspas, ou literal se tiver caracteres que não cabem em aspas. */
export function quote(s: string): string | { literal: Uint8Array } {
  if (/[\r\n\u0080-￿]/.test(s)) return { literal: utf8(s) };
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Nomes de pasta no IMAP usam UTF-7 modificado (RFC 3501). */
export function decodeMailboxName(name: string): string {
  return name.replace(/&([^-]*)-/g, (_, b: string) => {
    if (b === '') return '&';
    const bin = atob(b.replace(/,/g, '/') + '='.repeat((4 - (b.length % 4)) % 4));
    let out = '';
    for (let i = 0; i + 1 < bin.length; i += 2)
      out += String.fromCharCode((bin.charCodeAt(i) << 8) | bin.charCodeAt(i + 1));
    return out;
  });
}

/** Codifica o nome de pasta em UTF-7 modificado (RFC 3501): "Petições" → "Peti&AOcA9Q-es". */
export function encodeMailboxName(name: string): string {
  let out = '';
  let buf = '';
  const flush = () => {
    if (!buf) return;
    let bin = '';
    for (const ch of buf) {
      const c = ch.charCodeAt(0);
      bin += String.fromCharCode(c >> 8, c & 0xff);
    }
    out += `&${btoa(bin).replace(/=+$/, '').replace(/\//g, ',')}-`;
    buf = '';
  };
  // Trabalha em unidades UTF-16 (pares substitutos viram duas unidades, como manda a norma).
  for (let i = 0; i < name.length; i++) {
    const ch = name[i]!;
    const c = name.charCodeAt(i);
    if (c >= 0x20 && c <= 0x7e) {
      flush();
      out += ch === '&' ? '&-' : ch;
    } else buf += ch;
  }
  flush();
  return out;
}

export interface ImapResult {
  status: 'OK' | 'NO' | 'BAD';
  text: string;
  untagged: Token[][];
}

export interface ImapFolder {
  path: string;
  name: string;
  delimiter: string;
  flags: string[];
  /** Papel deduzido (special-use ou nome comum). */
  role: 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'custom';
}

export interface ImapHeaderInfo {
  uid: number;
  flags: string[];
  internalDate: string;
  size: number;
  headers: string;
}

const ROLE_BY_FLAG: Record<string, ImapFolder['role']> = {
  '\\SENT': 'sent',
  '\\DRAFTS': 'drafts',
  '\\ARCHIVE': 'archive',
  '\\ALL': 'archive',
  '\\JUNK': 'spam',
  '\\TRASH': 'trash',
};

const ROLE_BY_NAME: [RegExp, ImapFolder['role']][] = [
  [
    /^(sent|sent items|sent mail|sent messages|enviad[oa]s?|itens enviados|mensagens enviadas)$/i,
    'sent',
  ],
  [/^(drafts?|rascunhos?)$/i, 'drafts'],
  [/^(archive|archives|arquivo|arquivad[oa]s?|all mail|todos os e-mails)$/i, 'archive'],
  [/^(junk|junk e-?mail|spam|bulk mail|lixo eletr[oô]nico)$/i, 'spam'],
  [/^(trash|deleted|deleted items|deleted messages|lixeira|itens exclu[ií]dos)$/i, 'trash'],
];

/** Nome completo de uma pasta personalizada, ex.: "Clientes / Silva" (sem o prefixo "INBOX."). */
export function folderLabel(path: string, delimiter: string): string {
  const parts = (delimiter ? path.split(delimiter) : [path]).map(decodeMailboxName);
  if (parts.length > 1 && parts[0]?.toUpperCase() === 'INBOX') parts.shift();
  return parts.join(' / ');
}

export function roleOf(path: string, delimiter: string, flags: string[]): ImapFolder['role'] {
  if (path.toUpperCase() === 'INBOX') return 'inbox';
  for (const f of flags) {
    const r = ROLE_BY_FLAG[f.toUpperCase()];
    if (r) return r;
  }
  const leaf = decodeMailboxName(delimiter ? (path.split(delimiter).pop() ?? path) : path);
  for (const [re, role] of ROLE_BY_NAME) if (re.test(leaf.trim())) return role;
  return 'custom';
}

/** Cliente IMAP4rev1 mínimo, suficiente para sincronizar, ler, marcar, mover e guardar enviados. */
export class ImapClient {
  private tag = 0;
  capabilities = new Set<string>();
  constructor(private wire: Wire) {}

  static async open(transport: Transport, startTls: boolean): Promise<ImapClient> {
    const c = new ImapClient(new Wire(transport));
    const greeting = await readResponseLine(c.wire);
    if (!/^\* (OK|PREAUTH)/i.test(greeting.text))
      throw new ProtocolError('protocol', 'O servidor IMAP não respondeu como esperado.');
    if (startTls) {
      const r = await c.command('STARTTLS');
      if (r.status !== 'OK')
        throw new ProtocolError('protocol', 'O servidor não aceitou STARTTLS.');
      await c.wire.startTls();
    }
    await c.refreshCapabilities();
    return c;
  }

  private async refreshCapabilities() {
    const r = await this.command('CAPABILITY');
    this.capabilities = new Set(
      r.untagged
        .filter((t) => tokenText(t[0]).toUpperCase() === 'CAPABILITY')
        .flatMap((t) => t.slice(1).map((x) => tokenText(x).toUpperCase())),
    );
  }

  /** Envia um comando. Partes `{literal}` são enviadas esperando a continuação "+". */
  async command(...parts: (string | { literal: Uint8Array })[]): Promise<ImapResult> {
    const tag = `M${++this.tag}`;
    let line = `${tag} `;
    for (const p of parts) {
      if (typeof p === 'string') {
        line += p;
        continue;
      }
      await this.wire.write(`${line}{${p.literal.length}}\r\n`);
      for (;;) {
        const cont = await readResponseLine(this.wire);
        if (cont.text.startsWith('+')) break;
        if (cont.text.startsWith(`${tag} `))
          throw new ProtocolError('protocol', cont.text.slice(tag.length + 1));
      }
      await this.wire.write(p.literal);
      line = '';
    }
    await this.wire.write(`${line}\r\n`);
    const untagged: Token[][] = [];
    for (;;) {
      const raw = await readResponseLine(this.wire);
      if (raw.text.startsWith(`${tag} `)) {
        const rest = raw.text.slice(tag.length + 1);
        const status = rest.slice(0, 3).trim().toUpperCase() as ImapResult['status'];
        return { status, text: rest.slice(3).trim(), untagged };
      }
      if (raw.text.startsWith('* '))
        untagged.push(tokenize({ text: raw.text.slice(2), literals: raw.literals }));
    }
  }

  private async ok(...parts: (string | { literal: Uint8Array })[]): Promise<ImapResult> {
    const r = await this.command(...parts);
    if (r.status !== 'OK')
      throw new ProtocolError('protocol', r.text || 'O servidor recusou o comando.');
    return r;
  }

  async login(user: string, pass: string): Promise<void> {
    const u = quote(user);
    const p = quote(pass);
    const r = await this.command(
      'LOGIN ',
      ...(typeof u === 'string' ? [u] : [u]),
      ' ',
      ...(typeof p === 'string' ? [p] : [p]),
    );
    if (r.status !== 'OK') {
      throw new ProtocolError(
        'auth',
        /app|application|specific|aplicativo/i.test(r.text)
          ? 'O provedor pede uma "senha de app" em vez da senha normal.'
          : 'Usuário ou senha incorretos (ou o acesso IMAP está desligado no provedor).',
      );
    }
    await this.refreshCapabilities();
  }

  async listFolders(): Promise<ImapFolder[]> {
    const r = await this.ok('LIST "" "*"');
    const out: ImapFolder[] = [];
    for (const t of r.untagged) {
      if (tokenText(t[0]).toUpperCase() !== 'LIST') continue;
      const flags = (Array.isArray(t[1]) ? t[1] : []).map((x) => tokenText(x));
      if (
        flags.some((f) => f.toUpperCase() === '\\NOSELECT' || f.toUpperCase() === '\\NONEXISTENT')
      )
        continue;
      const delimiter = tokenText(t[2]);
      const path = tokenText(t[3]);
      const leaf = delimiter ? (path.split(delimiter).pop() ?? path) : path;
      out.push({
        path,
        delimiter,
        flags,
        name:
          path.toUpperCase() === 'INBOX'
            ? 'Caixa de entrada'
            : roleOf(path, delimiter, flags) === 'custom'
              ? folderLabel(path, delimiter)
              : decodeMailboxName(leaf),
        role: roleOf(path, delimiter, flags),
      });
    }
    return out;
  }

  async select(
    path: string,
    readOnly = true,
  ): Promise<{ uidValidity: number; exists: number; uidNext: number }> {
    const q = quote(path);
    const r = await this.ok(readOnly ? 'EXAMINE ' : 'SELECT ', q);
    let uidValidity = 0;
    let exists = 0;
    let uidNext = 0;
    for (const t of r.untagged) {
      const a = tokenText(t[0]).toUpperCase();
      if (tokenText(t[1]).toUpperCase() === 'EXISTS') exists = Number(t[0]);
      if (a === 'OK' && Array.isArray(t[1])) {
        const code = tokenText(t[1][0]).toUpperCase();
        if (code === 'UIDVALIDITY') uidValidity = Number(tokenText(t[1][1]));
        if (code === 'UIDNEXT') uidNext = Number(tokenText(t[1][1]));
      }
      // Alguns servidores mandam "OK [UIDVALIDITY 123] ..." como átomo único entre colchetes
      const joined = t.map((x) => (typeof x === 'string' ? x : '')).join(' ');
      const mv = /\[UIDVALIDITY (\d+)\]/i.exec(joined);
      if (mv) uidValidity = Number(mv[1]);
      const mn = /\[UIDNEXT (\d+)\]/i.exec(joined);
      if (mn) uidNext = Number(mn[1]);
    }
    return { uidValidity, exists, uidNext };
  }

  async searchUids(criteria: string): Promise<number[]> {
    const r = await this.ok(`UID SEARCH ${criteria}`);
    return r.untagged
      .filter((t) => tokenText(t[0]).toUpperCase() === 'SEARCH')
      .flatMap((t) => t.slice(1).map((x) => Number(tokenText(x))))
      .filter((n) => Number.isFinite(n) && n > 0);
  }

  private static fetchItems(t: Token[]): Map<string, Token> | null {
    if (tokenText(t[1]).toUpperCase() !== 'FETCH' || !Array.isArray(t[2])) return null;
    const items = new Map<string, Token>();
    const list = t[2];
    for (let i = 0; i + 1 < list.length; i += 2)
      items.set(tokenText(list[i]).toUpperCase(), list[i + 1] ?? null);
    return items;
  }

  async fetchHeaders(uidSet: string): Promise<ImapHeaderInfo[]> {
    const r = await this.ok(
      `UID FETCH ${uidSet} (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER.FIELDS (FROM TO CC SUBJECT DATE MESSAGE-ID CONTENT-TYPE REPLY-TO)])`,
    );
    const out: ImapHeaderInfo[] = [];
    for (const t of r.untagged) {
      const items = ImapClient.fetchItems(t);
      if (!items) continue;
      let headers = '';
      for (const [k, v] of items) if (k.startsWith('BODY[')) headers = tokenText(v);
      const flags = items.get('FLAGS');
      out.push({
        uid: Number(tokenText(items.get('UID'))),
        flags: Array.isArray(flags) ? flags.map((x) => tokenText(x)) : [],
        internalDate: tokenText(items.get('INTERNALDATE')),
        size: Number(tokenText(items.get('RFC822.SIZE'))) || 0,
        headers,
      });
    }
    return out.filter((m) => m.uid > 0);
  }

  async fetchFlags(uidSet: string): Promise<{ uid: number; flags: string[] }[]> {
    const r = await this.ok(`UID FETCH ${uidSet} (UID FLAGS)`);
    const out: { uid: number; flags: string[] }[] = [];
    for (const t of r.untagged) {
      const items = ImapClient.fetchItems(t);
      if (!items) continue;
      const flags = items.get('FLAGS');
      out.push({
        uid: Number(tokenText(items.get('UID'))),
        flags: Array.isArray(flags) ? flags.map((x) => tokenText(x)) : [],
      });
    }
    return out.filter((m) => m.uid > 0);
  }

  async fetchRaw(uid: number): Promise<Uint8Array> {
    const r = await this.ok(`UID FETCH ${uid} (UID BODY.PEEK[])`);
    for (const t of r.untagged) {
      const items = ImapClient.fetchItems(t);
      if (!items) continue;
      for (const [k, v] of items) {
        if (k === 'BODY[]') return v instanceof Uint8Array ? v : latin1Bytes(tokenText(v));
      }
    }
    throw new ProtocolError('not_found', 'Mensagem não encontrada no servidor.');
  }

  async store(uids: number[], op: '+' | '-', flags: string[]): Promise<void> {
    if (!uids.length) return;
    await this.ok(`UID STORE ${uids.join(',')} ${op}FLAGS.SILENT (${flags.join(' ')})`);
  }

  async move(uids: number[], to: string): Promise<void> {
    if (!uids.length) return;
    const dest = quote(to);
    if (this.capabilities.has('MOVE')) {
      await this.ok(`UID MOVE ${uids.join(',')} `, dest);
      return;
    }
    await this.ok(`UID COPY ${uids.join(',')} `, dest);
    await this.store(uids, '+', ['\\Deleted']);
    if (this.capabilities.has('UIDPLUS')) await this.ok(`UID EXPUNGE ${uids.join(',')}`);
    else await this.ok('EXPUNGE');
  }

  /** Cria a pasta e a assina (para aparecer nos outros programas também). */
  async createMailbox(path: string): Promise<void> {
    await this.ok('CREATE ', quote(path));
    await this.ok('SUBSCRIBE ', quote(path)).catch(() => undefined);
  }

  async expungeUids(uids: number[]): Promise<void> {
    await this.store(uids, '+', ['\\Deleted']);
    if (this.capabilities.has('UIDPLUS')) await this.ok(`UID EXPUNGE ${uids.join(',')}`);
    else await this.ok('EXPUNGE');
  }

  async append(path: string, raw: Uint8Array, flags: string[] = ['\\Seen']): Promise<void> {
    await this.ok('APPEND ', quote(path), ` (${flags.join(' ')}) `, { literal: raw });
  }

  async logout(): Promise<void> {
    try {
      await this.command('LOGOUT');
    } catch {
      /* já fechado */
    }
    await this.wire.close();
  }
}
