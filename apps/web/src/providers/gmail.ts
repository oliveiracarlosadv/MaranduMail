import {
  EmailProviderError,
  type AttachmentMeta,
  type EmailProviderAdapter,
  type FlagChange,
  type Folder,
  type FolderRole,
  type MessageDetail,
  type MessageSummary,
  type SyncDelta,
} from '@marandu/email-core';
import { parseAddressList } from './addresses';
import { base64UrlToBytes, decodeBytes, decodeEntities, textToBase64Url } from './encoding';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

/** Pasta sintética: no Gmail, "arquivado" = sem o marcador Caixa de entrada. */
export const GMAIL_ARCHIVE = 'ARCHIVE';

const SYSTEM_ROLES: Record<string, { role: FolderRole; name: string }> = {
  INBOX: { role: 'inbox', name: 'Caixa de entrada' },
  SENT: { role: 'sent', name: 'Enviados' },
  DRAFT: { role: 'drafts', name: 'Rascunhos' },
  SPAM: { role: 'spam', name: 'Spam' },
  TRASH: { role: 'trash', name: 'Lixeira' },
  STARRED: { role: 'starred', name: 'Com estrela' },
};
const HIDDEN_LABELS = new Set(['UNREAD', 'IMPORTANT', 'CHAT', 'YELLOW_STAR']);
const PLACE_LABELS = ['INBOX', 'SENT', 'DRAFT', 'SPAM', 'TRASH'];

/** Quantas mensagens trazer de cada pasta na primeira sincronização. */
const INITIAL_LIMITS: [string, number][] = [
  ['in:inbox', 150],
  ['in:sent', 50],
  ['in:drafts', 30],
  ['is:starred', 50],
  ['-in:inbox -in:sent -in:drafts -in:spam -in:trash -in:chats', 50],
  ['in:spam', 20],
  ['in:trash', 20],
];

interface GmailHeader {
  name: string;
  value: string;
}
interface GmailPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: { size?: number; data?: string; attachmentId?: string };
  parts?: GmailPart[];
}
interface GmailMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}

export type TokenProvider = () => Promise<string>;

export interface SendOptions {
  /** Mensagem MIME completa (ver providers/mime.ts). */
  mime: string;
  threadId?: string;
  /** Fração já enviada (0 a 1). Chega a 1 só quando o Gmail confirma o envio. */
  onProgress?: (fraction: number) => void;
}

export interface GmailAdapter extends EmailProviderAdapter {
  getProfile(): Promise<{ emailAddress: string; historyId: string }>;
  send(options: SendOptions): Promise<{ id: string }>;
  getAttachment(messageId: string, attachmentId: string): Promise<Uint8Array>;
  moveToFolder(ids: string[], toId: string, fromId?: string): Promise<void>;
  createFolder(name: string): Promise<{ id: string; name: string }>;
}

function header(part: GmailPart | undefined, name: string): string | undefined {
  const lower = name.toLowerCase();
  return part?.headers?.find((h) => h.name.toLowerCase() === lower)?.value;
}

function folderIdsOf(labelIds: string[]): string[] {
  const ids = labelIds.filter((l) => !HIDDEN_LABELS.has(l) && !l.startsWith('CATEGORY_'));
  if (!labelIds.some((l) => PLACE_LABELS.includes(l))) ids.push(GMAIL_ARCHIVE);
  return ids;
}

export function toSummary(m: GmailMessage, accountId: string): MessageSummary {
  const labels = m.labelIds ?? [];
  const p = m.payload;
  const from = parseAddressList(header(p, 'From'))[0] ?? { address: '' };
  const date = Number(m.internalDate) || Date.parse(header(p, 'Date') ?? '') || Date.now();
  return {
    id: m.id,
    accountId,
    ...(m.threadId ? { threadId: m.threadId } : {}),
    folderIds: folderIdsOf(labels),
    from,
    to: parseAddressList(header(p, 'To')),
    cc: parseAddressList(header(p, 'Cc')),
    subject: header(p, 'Subject') ?? '',
    snippet: decodeEntities(m.snippet ?? ''),
    receivedAt: date,
    unread: labels.includes('UNREAD'),
    starred: labels.includes('STARRED'),
    hasAttachments: p?.mimeType === 'multipart/mixed' || p?.mimeType === 'multipart/related',
  };
}

function charsetOf(part: GmailPart): string {
  const ct = header(part, 'Content-Type') ?? '';
  return /charset="?([^";\s]+)"?/i.exec(ct)?.[1] ?? 'utf-8';
}

/** Percorre as partes MIME: corpo em HTML/texto e lista de anexos. */
export function extractBody(payload: GmailPart | undefined): {
  html?: string;
  text?: string;
  attachments: AttachmentMeta[];
  report?: string;
} {
  let report: string | undefined;
  let html: string | undefined;
  let text: string | undefined;
  const attachments: AttachmentMeta[] = [];
  const walk = (part: GmailPart) => {
    const type = (part.mimeType ?? '').toLowerCase();
    if (part.parts?.length) {
      part.parts.forEach(walk);
      return;
    }
    const disposition = (header(part, 'Content-Disposition') ?? '').toLowerCase();
    if (type === 'message/disposition-notification' && part.body?.data) {
      report = decodeBytes(base64UrlToBytes(part.body.data), 'utf-8');
      return;
    }
    if (part.body?.attachmentId || (part.filename && part.filename.length > 0)) {
      const cid = header(part, 'Content-ID')?.replace(/[<>]/g, '');
      attachments.push({
        id: part.body?.attachmentId ?? part.partId ?? '',
        filename: part.filename || 'anexo',
        mimeType: type || 'application/octet-stream',
        size: part.body?.size ?? 0,
        inline: disposition.startsWith('inline') || (!!cid && type.startsWith('image/')),
        ...(cid ? { contentId: cid } : {}),
      });
      return;
    }
    const data = part.body?.data;
    if (!data) return;
    const decoded = decodeBytes(base64UrlToBytes(data), charsetOf(part));
    if (type === 'text/html' && html === undefined) html = decoded;
    else if (type === 'text/plain' && text === undefined) text = decoded;
  };
  if (payload) walk(payload);
  return {
    ...(html !== undefined ? { html } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(report !== undefined ? { report } : {}),
    attachments,
  };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx] as T);
    }
  });
  await Promise.all(workers);
  return out;
}

export function createGmailAdapter(accountId: string, getToken: TokenProvider): GmailAdapter {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken();
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
        },
      });
    } catch (cause) {
      throw new EmailProviderError('network', 'Sem conexão com o Gmail.', { cause });
    }
    if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
    const status = res.status;
    let reason = '';
    try {
      const body = (await res.json()) as {
        error?: { message?: string; errors?: { reason?: string }[] };
      };
      reason = body.error?.errors?.[0]?.reason ?? body.error?.message ?? '';
    } catch {
      /* resposta sem JSON */
    }
    if (status === 401)
      throw new EmailProviderError('auth_required', 'Entre novamente na conta do Google.', {
        status,
      });
    if (status === 429 || reason.includes('rateLimit') || reason.includes('RateLimit')) {
      const retry = Number(res.headers.get('Retry-After')) * 1000 || undefined;
      throw new EmailProviderError('rate_limited', 'O Gmail pediu para esperar um pouco.', {
        status,
        ...(retry ? { retryAfterMs: retry } : {}),
      });
    }
    if (status === 403 && reason.includes('insufficient'))
      throw new EmailProviderError(
        'auth_required',
        'Faltam permissões do Gmail. Entre novamente e marque todas.',
        { status },
      );
    if (status === 404)
      throw new EmailProviderError('not_found', 'Mensagem não encontrada no Gmail.', { status });
    throw new EmailProviderError(
      'provider',
      `O Gmail respondeu com erro (${status}${reason ? `: ${reason}` : ''}).`,
      { status },
    );
  }

  const metadata = (id: string) =>
    call<GmailMessage>(
      `/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject&metadataHeaders=Date`,
    );

  async function fetchSummaries(
    ids: string[],
  ): Promise<{ found: MessageSummary[]; missing: string[] }> {
    const missing: string[] = [];
    const found = (
      await mapLimit(ids, 8, async (id) => {
        try {
          return toSummary(await metadata(id), accountId);
        } catch (e) {
          if (e instanceof EmailProviderError && e.code === 'not_found') {
            missing.push(id);
            return null;
          }
          throw e;
        }
      })
    ).filter((m): m is MessageSummary => m !== null);
    return { found, missing };
  }

  async function listIds(q: string, max: number): Promise<string[]> {
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q,
        maxResults: String(Math.min(100, max - ids.length)),
      });
      if (q.includes('in:spam') || q.includes('in:trash')) params.set('includeSpamTrash', 'true');
      if (pageToken) params.set('pageToken', pageToken);
      const r = await call<{ messages?: { id: string }[]; nextPageToken?: string }>(
        `/messages?${params}`,
      );
      ids.push(...(r.messages ?? []).map((m) => m.id));
      pageToken = r.nextPageToken;
    } while (pageToken && ids.length < max);
    return ids;
  }

  async function initialSync(): Promise<SyncDelta> {
    const profile = await call<{ historyId: string }>('/profile');
    const all = new Set<string>();
    for (const [q, max] of INITIAL_LIMITS) (await listIds(q, max)).forEach((id) => all.add(id));
    const { found } = await fetchSummaries([...all]);
    return { upserted: found, removed: [], cursor: profile.historyId, fullResync: true };
  }

  return {
    kind: 'gmail',
    capabilities: { nativeScheduledSend: false, multiLabel: true, threads: true },

    getProfile: () => call('/profile'),

    async listFolders(): Promise<Folder[]> {
      const r = await call<{ labels?: { id: string; name: string; type?: string }[] }>('/labels');
      const folders: Folder[] = [];
      for (const l of r.labels ?? []) {
        const sys = SYSTEM_ROLES[l.id];
        if (sys) folders.push({ id: l.id, accountId, name: sys.name, role: sys.role });
        else if (l.type === 'user')
          folders.push({ id: l.id, accountId, name: l.name, role: 'custom' });
      }
      folders.push({ id: GMAIL_ARCHIVE, accountId, name: 'Arquivados', role: 'archive' });
      try {
        const inbox = await call<{ messagesUnread?: number }>('/labels/INBOX');
        const f = folders.find((x) => x.id === 'INBOX');
        if (f && inbox.messagesUnread !== undefined) f.unreadCount = inbox.messagesUnread;
      } catch {
        /* contagem é opcional */
      }
      return folders;
    },

    async syncDelta(cursor) {
      if (!cursor) return initialSync();
      const changed = new Set<string>();
      const removed = new Set<string>();
      let pageToken: string | undefined;
      let latest = cursor;
      try {
        do {
          const params = new URLSearchParams({ startHistoryId: cursor, maxResults: '500' });
          for (const t of ['messageAdded', 'messageDeleted', 'labelAdded', 'labelRemoved'])
            params.append('historyTypes', t);
          if (pageToken) params.set('pageToken', pageToken);
          const r = await call<{
            history?: {
              messagesAdded?: { message: { id: string } }[];
              messagesDeleted?: { message: { id: string } }[];
              labelsAdded?: { message: { id: string } }[];
              labelsRemoved?: { message: { id: string } }[];
            }[];
            historyId?: string;
            nextPageToken?: string;
          }>(`/history?${params}`);
          for (const h of r.history ?? []) {
            for (const x of [
              ...(h.messagesAdded ?? []),
              ...(h.labelsAdded ?? []),
              ...(h.labelsRemoved ?? []),
            ]) {
              changed.add(x.message.id);
            }
            for (const x of h.messagesDeleted ?? []) removed.add(x.message.id);
          }
          if (r.historyId) latest = r.historyId;
          pageToken = r.nextPageToken;
        } while (pageToken);
      } catch (e) {
        // Cursor antigo demais: o Gmail não guarda mais esse histórico. Refaz do zero.
        if (e instanceof EmailProviderError && e.code === 'not_found') return initialSync();
        throw e;
      }
      for (const id of removed) changed.delete(id);
      const { found, missing } = await fetchSummaries([...changed]);
      missing.forEach((id) => removed.add(id));
      return { upserted: found, removed: [...removed], cursor: latest, fullResync: false };
    },

    async getMessage(id): Promise<MessageDetail> {
      const m = await call<GmailMessage>(`/messages/${id}?format=full`);
      const summary = toSummary(m, accountId);
      const body = extractBody(m.payload);
      const mid = header(m.payload, 'Message-ID') ?? header(m.payload, 'Message-Id');
      const refs = header(m.payload, 'References');
      const dnt = header(m.payload, 'Disposition-Notification-To');
      return {
        ...summary,
        hasAttachments: body.attachments.some((a) => !a.inline) || summary.hasAttachments,
        bcc: parseAddressList(header(m.payload, 'Bcc')),
        replyTo: parseAddressList(header(m.payload, 'Reply-To')),
        body: {
          ...(body.html !== undefined ? { html: body.html } : {}),
          ...(body.text !== undefined ? { text: body.text } : {}),
        },
        attachments: body.attachments,
        ...(mid ? { internetMessageId: mid } : {}),
        ...(refs ? { references: refs } : {}),
        ...(dnt ? { readReceiptTo: dnt } : {}),
        ...(body.report ? { dispositionReport: body.report } : {}),
      };
    },

    async modifyFlags(ids, change: FlagChange) {
      if (ids.length === 0) return;
      const addLabelIds: string[] = [];
      const removeLabelIds: string[] = [];
      if (change.unread !== undefined)
        (change.unread ? addLabelIds : removeLabelIds).push('UNREAD');
      if (change.starred !== undefined)
        (change.starred ? addLabelIds : removeLabelIds).push('STARRED');
      await call('/messages/batchModify', {
        method: 'POST',
        body: JSON.stringify({ ids, addLabelIds, removeLabelIds }),
      });
    },

    async moveToRole(ids, role) {
      for (const id of ids) {
        if (role === 'trash') await call(`/messages/${id}/trash`, { method: 'POST' });
        else if (role === 'archive')
          await call(`/messages/${id}/modify`, {
            method: 'POST',
            body: JSON.stringify({ removeLabelIds: ['INBOX'] }),
          });
        else if (role === 'spam')
          await call(`/messages/${id}/modify`, {
            method: 'POST',
            body: JSON.stringify({ addLabelIds: ['SPAM'], removeLabelIds: ['INBOX'] }),
          });
        else {
          await call(`/messages/${id}/untrash`, { method: 'POST' }).catch(() => undefined);
          await call(`/messages/${id}/modify`, {
            method: 'POST',
            body: JSON.stringify({ addLabelIds: ['INBOX'], removeLabelIds: ['SPAM', 'TRASH'] }),
          });
        }
      }
    },

    async moveToFolder(ids, toId, fromId) {
      // "Mover" no Gmail = pôr o marcador de destino e tirar o da caixa de onde saiu.
      const removable = (l?: string) =>
        !!l && l !== toId && (l === 'INBOX' || l.startsWith('Label_'));
      const add = toId === GMAIL_ARCHIVE ? [] : [toId];
      const remove = [
        ...(removable(fromId) ? [fromId!] : []),
        ...(toId === GMAIL_ARCHIVE || toId.startsWith('Label_') ? ['INBOX'] : []),
      ];
      for (const id of ids)
        await call(`/messages/${id}/modify`, {
          method: 'POST',
          body: JSON.stringify({ addLabelIds: add, removeLabelIds: [...new Set(remove)] }),
        });
    },

    async createFolder(name) {
      const clean = name.replace(/[\r\n\t]+/g, ' ').trim();
      if (!clean) throw new EmailProviderError('provider', 'Dê um nome para a pasta.');
      const r = await call<{ id: string; name: string }>('/labels', {
        method: 'POST',
        body: JSON.stringify({
          name: clean,
          labelListVisibility: 'labelShow',
          messageListVisibility: 'show',
        }),
      });
      return { id: r.id, name: r.name };
    },

    async send({ mime, threadId, onProgress }) {
      const body = JSON.stringify({
        raw: textToBase64Url(mime),
        ...(threadId ? { threadId } : {}),
      });
      if (!onProgress) return call<{ id: string }>('/messages/send', { method: 'POST', body });
      // XMLHttpRequest informa o andamento do upload (o fetch não informa).
      const token = await getToken();
      onProgress(0);
      return new Promise<{ id: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API}/messages/send`);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && e.total > 0) onProgress(Math.min(0.99, e.loaded / e.total));
        };
        xhr.onerror = () => reject(new EmailProviderError('network', 'Sem conexão com o Gmail.'));
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(1);
            try {
              resolve(JSON.parse(xhr.responseText) as { id: string });
            } catch {
              resolve({ id: 'enviado' });
            }
            return;
          }
          const status = xhr.status;
          reject(
            new EmailProviderError(
              status === 401 ? 'auth_required' : status === 429 ? 'rate_limited' : 'provider',
              status === 401
                ? 'Entre novamente na conta do Gmail para enviar.'
                : `O Gmail recusou o envio (erro ${status}).`,
              { status },
            ),
          );
        };
        xhr.send(body);
      });
    },

    async getAttachment(messageId, attachmentId) {
      const r = await call<{ data: string }>(`/messages/${messageId}/attachments/${attachmentId}`);
      return base64UrlToBytes(r.data);
    },
  };
}
