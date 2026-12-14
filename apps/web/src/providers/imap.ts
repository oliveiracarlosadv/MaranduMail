import {
  EmailProviderError,
  type AttachmentMeta,
  type EmailAddress,
  type Folder,
  type FolderRole,
  type MessageDetail,
  type MessageSummary,
  type SyncDelta,
} from '@marandu/email-core';
import PostalMime from 'postal-mime';
import type { MailAdapter } from '../lib/adapters';
import type { MailServers } from '../lib/db';
import { DesktopApiError, desktopApi } from '../lib/desktop';
import { openScopeFor } from '../lib/open-folders';

/** E-mails antigos trazidos por pasta a cada rodada, até baixar a pasta inteira. */
const BACKFILL = 500;
import { base64ToBytes, bytesToBase64 } from './encoding';

/**
 * Adaptador IMAP/POP3: conversa com o servidor de e-mail pela ponte interna do app de computador.
 * A senha fica só na memória (passada a cada pedido) e nunca é gravada.
 */

export interface MailCredentials {
  password: string;
  outgoingPassword?: string;
}

interface ImapFolder {
  path: string;
  name: string;
  flags?: string[];
  role: FolderRole | 'custom';
}
interface HeaderInfo {
  uid: number;
  flags: string[];
  internalDate: string;
  size: number;
  headers: string;
}
interface FolderState {
  oldest?: number;
  complete?: boolean;
  uidValidity: number;
  lastUid: number;
  uids: number[];
}
interface FolderDelta {
  path: string;
  role: FolderRole;
  name: string;
  uidValidity: number;
  reset: boolean;
  added: HeaderInfo[];
  flags: { uid: number; flags: string[] }[];
  removed: number[];
  state: FolderState;
}
interface Cursor {
  imap?: Record<string, FolderState>;
  pop?: { uids: string[] };
}

type Mailbox = { name?: string; address?: string; group?: { name: string; address: string }[] };

function addr(a: Mailbox | undefined): EmailAddress[] {
  if (!a) return [];
  if (a.group)
    return a.group.map((g) =>
      g.name ? { name: g.name, address: g.address } : { address: g.address },
    );
  if (!a.address) return [];
  return [a.name ? { name: a.name, address: a.address } : { address: a.address }];
}
const addrs = (list: Mailbox[] | undefined) => (list ?? []).flatMap(addr);

/** id = "<uidValidity>:<uid>:<pasta>" (IMAP) ou "pop:<uidl>" (POP3). */
export function imapId(path: string, uidValidity: number, uid: number) {
  return `${uidValidity}:${uid}:${path}`;
}
export function parseImapId(id: string): { path: string; uidValidity: number; uid: number } | null {
  const m = /^(\d+):(\d+):(.*)$/s.exec(id);
  return m ? { uidValidity: Number(m[1]), uid: Number(m[2]), path: m[3] ?? '' } : null;
}

function translate(e: unknown): never {
  if (e instanceof DesktopApiError) {
    const code =
      e.code === 'auth'
        ? 'auth_required'
        : e.code === 'not_found'
          ? 'not_found'
          : e.code === 'timeout' || e.code === 'network'
            ? 'network'
            : 'provider';
    throw new EmailProviderError(code, e.message);
  }
  throw e;
}

async function headerSummary(
  headers: string,
  base: {
    id: string;
    accountId: string;
    folderIds: string[];
    receivedAt: number;
    unread: boolean;
    starred: boolean;
    size?: number;
  },
): Promise<MessageSummary> {
  const p = await PostalMime.parse(headers.endsWith('\r\n\r\n') ? headers : `${headers}\r\n\r\n`);
  const contentType = p.headers.find((h) => h.key === 'content-type')?.value ?? '';
  const date = p.date ? Date.parse(p.date) : NaN;
  return {
    id: base.id,
    accountId: base.accountId,
    folderIds: base.folderIds,
    from: addr(p.from as Mailbox | undefined)[0] ?? { address: '' },
    to: addrs(p.to as Mailbox[] | undefined),
    cc: addrs(p.cc as Mailbox[] | undefined),
    subject: p.subject ?? '',
    snippet: '',
    receivedAt:
      Number.isFinite(base.receivedAt) && base.receivedAt > 0
        ? base.receivedAt
        : Number.isFinite(date)
          ? date
          : Date.now(),
    unread: base.unread,
    starred: base.starred,
    hasAttachments: /multipart\/(mixed|related)/i.test(contentType),
  };
}

export function createImapAdapter(
  accountId: string,
  email: string,
  servers: MailServers,
  getCredentials: () => MailCredentials,
): MailAdapter {
  const account = { email, incoming: servers.incoming, outgoing: servers.outgoing };
  const call = <T>(op: string, extra: Record<string, unknown> = {}) =>
    desktopApi<T>(op, { account, credentials: getCredentials(), ...extra }).catch(translate);
  const isPop = servers.incoming.protocol === 'pop3';
  let folders: Folder[] | null = null;
  const parsed = new Map<string, { detail: MessageDetail; contents: Map<string, Uint8Array> }>();
  const roleByPath = new Map<string, FolderRole>();

  // "Importante" e "Com estrela" do Gmail repetem mensagens de outras pastas: ficam de fora.
  const hidden = (f: ImapFolder) =>
    f.role === 'custom' && (f.flags ?? []).some((x) => /^\\(important|flagged)$/i.test(x));
  const toFolders = (list: ImapFolder[]): Folder[] =>
    list
      .filter((f) => !hidden(f))
      .map((f) => {
        roleByPath.set(f.path, f.role as FolderRole);
        return { id: f.path, accountId, name: f.name, role: f.role as FolderRole };
      });

  async function popSync(cursor: Cursor | null): Promise<SyncDelta> {
    const r = await call<{
      reset: boolean;
      added: { uid: string; size: number; headers: string }[];
      removed: string[];
      state: { uids: string[] };
    }>('sync', {
      popState: cursor?.pop ?? null,
    });
    const upserted = await Promise.all(
      r.added.map((m) =>
        headerSummary(m.headers, {
          id: `pop:${m.uid}`,
          accountId,
          folderIds: ['INBOX'],
          receivedAt: 0,
          unread: true,
          starred: false,
        }),
      ),
    );
    return {
      upserted,
      removed: r.removed.map((u) => `pop:${u}`),
      cursor: JSON.stringify({ pop: r.state }),
      fullResync: !cursor,
    };
  }

  async function imapSync(cursor: Cursor | null): Promise<SyncDelta> {
    const states = cursor?.imap ?? {};
    // Caixa de entrada sempre; outras pastas só se estiverem abertas na tela.
    const r = await call<{ folders: ImapFolder[]; deltas: FolderDelta[] }>('sync', {
      states,
      scope: { ...openScopeFor(accountId), backfill: cursor?.imap ? BACKFILL : 0 },
    });
    folders = toFolders(r.folders);
    // Se o servidor renumerou uma pasta (UIDVALIDITY mudou), refaz tudo do zero.
    if (r.deltas.some((d) => d.reset && states[d.path])) return imapSync(null);
    const upserted: MessageSummary[] = [];
    const removed: string[] = [];
    const flagChanges: NonNullable<SyncDelta['flagChanges']> = [];
    // Pastas que não vieram nesta rodada mantêm o estado (continuam de onde pararam ao abrir).
    const next: Record<string, FolderState> = { ...states };
    for (const d of r.deltas) {
      next[d.path] = d.state;
      for (const h of d.added) {
        const seen = h.flags.some((f) => f.toLowerCase() === '\\seen');
        const flagged = h.flags.some((f) => f.toLowerCase() === '\\flagged');
        upserted.push(
          await headerSummary(h.headers, {
            id: imapId(d.path, d.uidValidity, h.uid),
            accountId,
            folderIds: [d.path],
            receivedAt: Date.parse(h.internalDate),
            unread: !seen,
            starred: flagged,
          }),
        );
      }
      for (const f of d.flags) {
        flagChanges.push({
          id: imapId(d.path, d.uidValidity, f.uid),
          unread: !f.flags.some((x) => x.toLowerCase() === '\\seen'),
          starred: f.flags.some((x) => x.toLowerCase() === '\\flagged'),
        });
      }
      for (const u of d.removed) removed.push(imapId(d.path, d.uidValidity, u));
    }
    return {
      upserted,
      removed,
      flagChanges,
      cursor: JSON.stringify({ imap: next }),
      fullResync: !cursor?.imap,
      hasMore: r.deltas.some((d) => !d.state.complete),
    };
  }

  async function parseFull(
    id: string,
  ): Promise<{ detail: MessageDetail; contents: Map<string, Uint8Array> }> {
    const cached = parsed.get(id);
    if (cached) return cached;
    const ref = isPop
      ? { popUid: id.replace(/^pop:/, '') }
      : (() => {
          const p = parseImapId(id);
          if (!p) throw new EmailProviderError('not_found', 'Mensagem inválida.');
          return { folder: p.path, uid: p.uid };
        })();
    const { rawBase64 } = await call<{ rawBase64: string }>('message', { ref });
    const raw = base64ToBytes(rawBase64);
    const p = await PostalMime.parse(raw, { attachmentEncoding: 'arraybuffer' });
    const contents = new Map<string, Uint8Array>();
    const attachments: AttachmentMeta[] = p.attachments.map((a, i) => {
      const c = a.content;
      // (instanceof falha entre "mundos" diferentes de JavaScript; por isso a checagem é estrutural)
      const data =
        typeof c === 'string'
          ? new TextEncoder().encode(c)
          : ArrayBuffer.isView(c)
            ? new Uint8Array(c.buffer, c.byteOffset, c.byteLength).slice()
            : new Uint8Array(c).slice();
      const attId = `a${i}`;
      contents.set(attId, data);
      const cid = a.contentId?.replace(/[<>]/g, '');
      return {
        id: attId,
        filename: a.filename || `anexo-${i + 1}`,
        mimeType: a.mimeType || 'application/octet-stream',
        size: data.byteLength,
        inline:
          a.disposition === 'inline' ||
          (!!cid && a.mimeType.startsWith('image/') && a.disposition !== 'attachment'),
        ...(cid ? { contentId: cid } : {}),
      };
    });
    const date = p.date ? Date.parse(p.date) : Date.now();
    const pop = isPop;
    const dnt = p.headers.find((h) => h.key === 'disposition-notification-to')?.value;
    const reportAtt = attachments.find(
      (a) => a.mimeType.toLowerCase() === 'message/disposition-notification',
    );
    const report = reportAtt ? new TextDecoder().decode(contents.get(reportAtt.id)) : undefined;
    const detail: MessageDetail = {
      id,
      accountId,
      folderIds: pop ? ['INBOX'] : [parseImapId(id)?.path ?? 'INBOX'],
      from: addr(p.from as Mailbox | undefined)[0] ?? { address: '' },
      to: addrs(p.to as Mailbox[] | undefined),
      cc: addrs(p.cc as Mailbox[] | undefined),
      bcc: addrs(p.bcc as Mailbox[] | undefined),
      replyTo: addrs(p.replyTo as Mailbox[] | undefined),
      subject: p.subject ?? '',
      snippet: (p.text ?? '').slice(0, 200),
      receivedAt: Number.isFinite(date) ? date : Date.now(),
      unread: false,
      starred: false,
      hasAttachments: attachments.some((a) => !a.inline),
      body: { ...(p.html ? { html: p.html } : {}), ...(p.text ? { text: p.text } : {}) },
      attachments,
      ...(p.messageId ? { internetMessageId: p.messageId } : {}),
      ...(p.references ? { references: p.references } : {}),
      ...(dnt ? { readReceiptTo: dnt } : {}),
      ...(report ? { dispositionReport: report } : {}),
    };
    const entry = { detail, contents };
    parsed.set(id, entry);
    if (parsed.size > 30) parsed.delete(parsed.keys().next().value as string);
    return entry;
  }

  const byFolder = (ids: string[]) => {
    const map = new Map<string, number[]>();
    for (const id of ids) {
      const p = parseImapId(id);
      if (!p) continue;
      map.set(p.path, [...(map.get(p.path) ?? []), p.uid]);
    }
    return map;
  };

  return {
    kind: isPop ? 'pop3' : 'imap',
    capabilities: { nativeScheduledSend: false, multiLabel: false, threads: false },

    async listFolders() {
      if (isPop) return [{ id: 'INBOX', accountId, name: 'Caixa de entrada', role: 'inbox' }];
      if (folders) return folders;
      folders = toFolders(await call<ImapFolder[]>('folders'));
      return folders;
    },

    async syncDelta(cursor) {
      const c = cursor ? (JSON.parse(cursor) as Cursor) : null;
      return isPop ? popSync(c) : imapSync(c);
    },

    async getMessage(id) {
      return (await parseFull(id)).detail;
    },

    async modifyFlags(ids, change) {
      if (isPop) return; // POP3 não guarda marcações: ficam só neste aparelho
      for (const [folder, uids] of byFolder(ids)) {
        const add: string[] = [];
        const remove: string[] = [];
        if (change.unread !== undefined) (change.unread ? remove : add).push('\\Seen');
        if (change.starred !== undefined) (change.starred ? add : remove).push('\\Flagged');
        await call('flags', { req: { folder, uids, add, remove } });
      }
    },

    async moveToRole(ids, role) {
      if (isPop) {
        if (role === 'trash')
          await call('move', {
            req: { popUids: ids.map((i) => i.replace(/^pop:/, '')), to: 'trash' },
          });
        return; // arquivar/spam no POP3: só neste aparelho
      }
      for (const [folder, uids] of byFolder(ids))
        await call('move', { req: { folder, uids, to: role } });
    },

    async moveToFolder(ids, toId) {
      if (isPop)
        throw new EmailProviderError(
          'provider',
          'Contas POP3 não têm pastas no servidor. Use uma conta IMAP para mover para pastas.',
        );
      for (const [folder, uids] of byFolder(ids))
        if (folder !== toId) await call('move', { req: { folder, uids, toPath: toId } });
    },

    async createFolder(name) {
      if (isPop)
        throw new EmailProviderError(
          'provider',
          'Contas POP3 não têm pastas no servidor. Use uma conta IMAP para criar pastas.',
        );
      const r = await call<{ path: string; name: string }>('create-folder', { req: { name } });
      folders = null; // a lista muda: lê de novo na próxima vez
      return { id: r.path, name: r.name };
    },

    async send({ mime, from, recipients, onProgress }) {
      const progressId = onProgress ? crypto.randomUUID() : undefined;
      let timer = 0;
      if (progressId && onProgress) {
        onProgress(0);
        // Pergunta ao app quantos bytes já saíram (o envio é feito no processo principal).
        const poll = async () => {
          const p = await desktopApi<{ sent: number; total: number; done: boolean } | null>(
            'send-progress',
            { progressId },
          ).catch(() => null);
          if (p && p.total > 0 && !p.done) onProgress(Math.min(0.99, p.sent / p.total));
          if (timer) timer = window.setTimeout(() => void poll(), 200);
        };
        timer = window.setTimeout(() => void poll(), 200);
      }
      let r: { savedToSent: boolean; savingToSent?: boolean };
      try {
        r = await call<{ savedToSent: boolean; savingToSent?: boolean }>('send', {
          req: {
            from,
            recipients,
            rawBase64: bytesToBase64(new TextEncoder().encode(mime)),
            saveToSent: true,
          },
          ...(progressId ? { progressId } : {}),
        });
      } finally {
        window.clearTimeout(timer);
        timer = 0;
      }
      onProgress?.(1);
      return {
        id: r.savedToSent
          ? 'salvo-em-enviados'
          : r.savingToSent
            ? 'salvando-em-enviados'
            : 'enviado',
      };
    },

    async getAttachment(messageId, attachmentId) {
      const data = (await parseFull(messageId)).contents.get(attachmentId);
      if (!data) throw new EmailProviderError('not_found', 'Anexo não encontrado.');
      return data;
    },
  };
}

/** Papel da pasta, para a caixa unificada. */
export { type FolderRole };
