import { type ServerConfig } from './autoconfig';
import { encodeMailboxName, ImapClient, type ImapFolder, type ImapHeaderInfo } from './imap';
import { b64, fromB64, ProtocolError, withTimeout, type Connector } from './net';
import { Pop3Client } from './pop3';
import { SmtpClient } from './smtp';

/**
 * Operações de alto nível usadas pelo app (abre a conexão, entra, faz a operação e sai).
 * A senha chega em cada pedido e NUNCA é guardada, registrada ou devolvida.
 */

export type IncomingConfig = ServerConfig & { protocol: 'imap' | 'pop3' };

export interface AccountConfig {
  email: string;
  incoming: IncomingConfig;
  outgoing: ServerConfig;
}

export interface Credentials {
  password: string;
  /** Senha do SMTP, se for diferente da de entrada. */
  outgoingPassword?: string;
}

export type FolderRole = ImapFolder['role'];

export interface FolderState {
  uidValidity: number;
  lastUid: number;
  /** UIDs conhecidos mais recentes (para detectar lidas/excluídas). */
  uids: number[];
  /** Menor UID já baixado (para continuar trazendo os mais antigos). */
  oldest?: number;
  /** true quando todos os e-mails da pasta já foram baixados. */
  complete?: boolean;
}

/** Quais pastas sincronizar numa rodada (a Caixa de entrada sempre vai). */
export interface SyncScope {
  /** Caminhos de pastas abertas na tela. */
  paths?: string[];
  /** Papéis abertos na tela (ex.: 'sent' quando Enviados está aberto). */
  roles?: FolderRole[];
  /** Quantos e-mails mais antigos trazer por pasta nesta rodada (0 = só os novos). */
  backfill?: number;
}

export interface FolderDelta {
  path: string;
  role: FolderRole;
  name: string;
  uidValidity: number;
  reset: boolean;
  added: ImapHeaderInfo[];
  flags: { uid: number; flags: string[] }[];
  removed: number[];
  state: FolderState;
}

export interface Pop3Delta {
  reset: boolean;
  added: { uid: string; size: number; headers: string }[];
  removed: string[];
  state: { uids: string[] };
}

const TIMEOUT = 60_000;
const WINDOW = 500;
const FIRST_LIMIT: Record<FolderRole, number> = {
  inbox: 300,
  sent: 60,
  drafts: 30,
  archive: 60,
  spam: 30,
  trash: 30,
  custom: 50,
};
/** Limite de pastas personalizadas sincronizadas por conta (para não demorar demais). */
const MAX_CUSTOM_FOLDERS = 60;
const SYNC_ROLES: FolderRole[] = ['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash'];

function chunk<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

export class MailService {
  constructor(private connect: Connector) {}

  private async imap<T>(
    acc: AccountConfig,
    cred: Credentials,
    fn: (c: ImapClient) => Promise<T>,
  ): Promise<T> {
    const t = await withTimeout(
      this.connect({
        host: acc.incoming.host,
        port: acc.incoming.port,
        security: acc.incoming.security,
      }),
      20_000,
      'conexão IMAP',
    );
    const c = await withTimeout(
      ImapClient.open(t, acc.incoming.security === 'starttls'),
      20_000,
      'IMAP',
    );
    try {
      await withTimeout(c.login(acc.incoming.username, cred.password), 30_000, 'login IMAP');
      return await withTimeout(fn(c), TIMEOUT * 4, 'IMAP');
    } finally {
      await c.logout();
    }
  }

  private async pop<T>(
    acc: AccountConfig,
    cred: Credentials,
    fn: (c: Pop3Client) => Promise<T>,
  ): Promise<T> {
    const t = await withTimeout(
      this.connect({
        host: acc.incoming.host,
        port: acc.incoming.port,
        security: acc.incoming.security,
      }),
      20_000,
      'conexão POP3',
    );
    const c = await withTimeout(
      Pop3Client.open(t, acc.incoming.security === 'starttls'),
      20_000,
      'POP3',
    );
    try {
      await withTimeout(c.login(acc.incoming.username, cred.password), 30_000, 'login POP3');
      return await withTimeout(fn(c), TIMEOUT * 4, 'POP3');
    } finally {
      await c.quit();
    }
  }

  private async smtp<T>(
    acc: AccountConfig,
    cred: Credentials,
    fn: (c: SmtpClient) => Promise<T>,
  ): Promise<T> {
    const o = acc.outgoing;
    const t = await withTimeout(
      this.connect({ host: o.host, port: o.port, security: o.security }),
      20_000,
      'conexão SMTP',
    );
    const c = await withTimeout(SmtpClient.open(t, o.security === 'starttls'), 20_000, 'SMTP');
    try {
      await withTimeout(
        c.login(o.username, cred.outgoingPassword || cred.password),
        30_000,
        'login SMTP',
      );
      return await withTimeout(fn(c), TIMEOUT * 3, 'envio');
    } finally {
      await c.quit();
    }
  }

  /** Confere entrada e envio. Usado ao conectar a conta. */
  async test(acc: AccountConfig, cred: Credentials): Promise<{ incoming: true; outgoing: true }> {
    if (acc.incoming.protocol === 'imap') await this.imap(acc, cred, (c) => c.listFolders());
    else await this.pop(acc, cred, (c) => c.uidl());
    await this.smtp(acc, cred, async () => undefined);
    return { incoming: true, outgoing: true };
  }

  async folders(acc: AccountConfig, cred: Credentials): Promise<ImapFolder[]> {
    if (acc.incoming.protocol === 'pop3')
      return [
        { path: 'INBOX', name: 'Caixa de entrada', delimiter: '/', flags: [], role: 'inbox' },
      ];
    return this.imap(acc, cred, (c) => c.listFolders());
  }

  async syncImap(
    acc: AccountConfig,
    cred: Credentials,
    states: Record<string, FolderState>,
    scope?: SyncScope,
  ): Promise<{ folders: ImapFolder[]; deltas: FolderDelta[] }> {
    return this.imap(acc, cred, async (c) => {
      const folders = await c.listFolders();
      const targets: ImapFolder[] = [];
      // "Importante" e "Com estrela" do Gmail ficam de fora: repetem mensagens de outras pastas
      // (os favoritos já vêm pela marcação \Flagged).
      const SKIP = /^\\(important|flagged|all|noselect|nonexistent)$/i;
      if (scope) {
        // Só a Caixa de entrada e as pastas abertas na tela (rápido; o resto sincroniza ao abrir).
        const roles = new Set<FolderRole>(['inbox', ...(scope.roles ?? [])]);
        const paths = new Set(scope.paths ?? []);
        for (const f of folders) {
          if (f.flags.some((x) => SKIP.test(x)) && f.role === 'custom') continue;
          if ((f.role !== 'custom' && roles.has(f.role)) || paths.has(f.path)) targets.push(f);
        }
        targets.sort((a, b) => (a.role === 'inbox' ? -1 : b.role === 'inbox' ? 1 : 0));
      } else {
        for (const role of SYNC_ROLES) {
          const f = folders.find((x) => x.role === role);
          if (f) targets.push(f);
        }
        // Pastas e marcadores criados pelo usuário (no Gmail, cada marcador é uma pasta IMAP).
        for (const f of folders) {
          if (targets.length >= SYNC_ROLES.length + MAX_CUSTOM_FOLDERS) break;
          if (f.role !== 'custom' || f.flags.some((x) => SKIP.test(x))) continue;
          targets.push(f);
        }
      }
      const backfill = Math.max(0, Math.min(1000, scope?.backfill ?? 0));
      const deltas: FolderDelta[] = [];
      for (const f of targets) {
        const sel = await c.select(f.path, true);
        const prev = states[f.path];
        const reset = !prev || prev.uidValidity !== sel.uidValidity;
        let addedUids: number[];
        const flags: { uid: number; flags: string[] }[] = [];
        const removed: number[] = [];
        let window = reset ? [] : [...prev.uids];
        let oldest = reset
          ? undefined
          : (prev.oldest ?? (prev.uids.length ? Math.min(...prev.uids) : undefined));
        let complete = reset ? false : (prev.complete ?? false);
        if (reset) {
          const all = sel.exists ? await c.searchUids('ALL') : [];
          addedUids = all.slice(-FIRST_LIMIT[f.role]);
          complete = addedUids.length >= all.length;
          oldest = addedUids.length ? Math.min(...addedUids) : undefined;
        } else {
          addedUids = sel.exists
            ? (await c.searchUids(`UID ${prev.lastUid + 1}:*`))
                .filter((u) => u > prev.lastUid)
                .slice(-300)
            : [];
          if (window.length) {
            const min = Math.min(...window);
            const present = sel.exists ? await c.fetchFlags(`${min}:*`) : [];
            const presentSet = new Set(present.map((p) => p.uid));
            for (const u of window) if (!presentSet.has(u)) removed.push(u);
            const known = new Set(window);
            for (const p of present) if (known.has(p.uid)) flags.push(p);
            window = window.filter((u) => presentSet.has(u));
          }
        }
        // E-mails mais antigos ainda não baixados: um lote por rodada, até chegar ao primeiro.
        if (!reset && !complete && backfill > 0) {
          if (!sel.exists || oldest === undefined || oldest <= 1) complete = true;
          else {
            const older = (await c.searchUids(`UID 1:${oldest - 1}`)).filter((u) => u < oldest!);
            const take = older.slice(-backfill);
            addedUids = [...take, ...addedUids];
            if (take.length) oldest = Math.min(oldest, ...take);
            complete = older.length <= backfill;
          }
        }
        if (oldest === undefined && addedUids.length) oldest = Math.min(...addedUids);
        const added: ImapHeaderInfo[] = [];
        for (const part of chunk(addedUids, 100))
          added.push(...(await c.fetchHeaders(part.join(','))));
        window = [...new Set([...window, ...added.map((a) => a.uid)])]
          .sort((a, b) => a - b)
          .slice(-WINDOW);
        const lastUid = Math.max(
          reset ? 0 : prev.lastUid,
          ...added.map((a) => a.uid),
          sel.uidNext ? sel.uidNext - 1 : 0,
        );
        deltas.push({
          path: f.path,
          role: f.role,
          name: f.name,
          uidValidity: sel.uidValidity,
          reset,
          added,
          flags,
          removed,
          state: {
            uidValidity: sel.uidValidity,
            lastUid,
            uids: window,
            ...(oldest !== undefined ? { oldest } : {}),
            complete,
          },
        });
      }
      return { folders, deltas };
    });
  }

  async syncPop3(
    acc: AccountConfig,
    cred: Credentials,
    state: { uids: string[] } | null,
  ): Promise<Pop3Delta> {
    return this.pop(acc, cred, async (c) => {
      const list = await c.uidl();
      const sizes = await c.sizes();
      const current = new Set(list.map((x) => x.uid));
      const known = new Set(state?.uids ?? []);
      const removed = [...known].filter((u) => !current.has(u));
      const fresh = list.filter((x) => !known.has(x.uid)).slice(-200);
      const added: Pop3Delta['added'] = [];
      for (const m of fresh)
        added.push({ uid: m.uid, size: sizes.get(m.n) ?? 0, headers: await c.headers(m.n) });
      return { reset: !state, added, removed, state: { uids: [...current] } };
    });
  }

  /** Mensagem completa (RFC 822) em base64. */
  async message(
    acc: AccountConfig,
    cred: Credentials,
    ref: { folder: string; uid: number } | { popUid: string },
  ): Promise<string> {
    if ('popUid' in ref) {
      return this.pop(acc, cred, async (c) => {
        const m = (await c.uidl()).find((x) => x.uid === ref.popUid);
        if (!m) throw new ProtocolError('not_found', 'A mensagem não está mais no servidor.');
        const raw = await c.retrieve(m.n);
        return b64(Uint8Array.from(raw, (ch) => ch.charCodeAt(0) & 0xff));
      });
    }
    return this.imap(acc, cred, async (c) => {
      await c.select(ref.folder, true);
      return b64(await c.fetchRaw(ref.uid));
    });
  }

  async flags(
    acc: AccountConfig,
    cred: Credentials,
    req: { folder: string; uids: number[]; add?: string[]; remove?: string[] },
  ): Promise<void> {
    if (acc.incoming.protocol === 'pop3') return; // POP3 não guarda marcações no servidor
    await this.imap(acc, cred, async (c) => {
      await c.select(req.folder, false);
      if (req.add?.length) await c.store(req.uids, '+', req.add);
      if (req.remove?.length) await c.store(req.uids, '-', req.remove);
    });
  }

  async move(
    acc: AccountConfig,
    cred: Credentials,
    req:
      | { folder: string; uids: number[]; to: 'inbox' | 'archive' | 'trash' | 'spam' }
      | { folder: string; uids: number[]; toPath: string }
      | { popUids: string[]; to: 'trash' },
  ): Promise<void> {
    if ('popUids' in req) {
      await this.pop(acc, cred, async (c) => {
        const list = await c.uidl();
        for (const u of req.popUids) {
          const m = list.find((x) => x.uid === u);
          if (m) await c.delete(m.n);
        }
      });
      return;
    }
    if ('toPath' in req) {
      await this.imap(acc, cred, async (c) => {
        const folders = await c.listFolders();
        if (!folders.some((f) => f.path === req.toPath))
          throw new ProtocolError('not_found', 'A pasta de destino não existe mais no servidor.');
        if (req.toPath === req.folder) return;
        await c.select(req.folder, false);
        await c.move(req.uids, req.toPath);
      });
      return;
    }
    await this.imap(acc, cred, async (c) => {
      const folders = await c.listFolders();
      const target = folders.find((f) => f.role === req.to);
      await c.select(req.folder, false);
      if (target && target.path !== req.folder) await c.move(req.uids, target.path);
      else if (req.to === 'trash')
        await c.expungeUids(req.uids); // já está na lixeira (ou não há lixeira): apaga
      else throw new ProtocolError('not_found', 'Este servidor não tem a pasta de destino.');
    });
  }

  /** Cria uma pasta no servidor (IMAP). Devolve o caminho criado. */
  async createFolder(
    acc: AccountConfig,
    cred: Credentials,
    req: { name: string; parent?: string },
  ): Promise<{ path: string; name: string }> {
    if (acc.incoming.protocol === 'pop3')
      throw new ProtocolError(
        'protocol',
        'Contas POP3 não têm pastas no servidor. Use uma conta IMAP para criar pastas.',
      );
    const name = req.name.replace(/[\r\n\t]+/g, ' ').trim();
    if (!name || name.length > 100)
      throw new ProtocolError('protocol', 'Dê um nome de pasta com até 100 letras.');
    return this.imap(acc, cred, async (c) => {
      const folders = await c.listFolders();
      const delim = folders.find((f) => f.delimiter)?.delimiter ?? '/';
      if (name.includes(delim))
        throw new ProtocolError('protocol', `O nome da pasta não pode ter “${delim}”.`);
      // Servidores que guardam tudo dentro da Entrada (ex.: "INBOX.Pasta").
      const custom = folders.filter((f) => f.path.toUpperCase() !== 'INBOX');
      const underInbox =
        custom.length > 0 && custom.every((f) => f.path.toUpperCase().startsWith(`INBOX${delim}`));
      const parent = req.parent ?? (underInbox ? 'INBOX' : '');
      const path = (parent ? `${parent}${delim}` : '') + encodeMailboxName(name);
      if (folders.some((f) => f.path.toLowerCase() === path.toLowerCase()))
        throw new ProtocolError('protocol', 'Já existe uma pasta com esse nome.');
      await c.createMailbox(path);
      return { path, name };
    });
  }

  async send(
    acc: AccountConfig,
    cred: Credentials,
    req: { from: string; recipients: string[]; rawBase64: string; saveToSent: boolean },
    onProgress?: (sent: number, total: number) => void,
  ): Promise<{ savedToSent: boolean; savingToSent?: boolean }> {
    const bytes = fromB64(req.rawBase64);
    const raw = new TextDecoder('latin1').decode(bytes);
    await this.smtp(acc, cred, (c) => c.send(req.from, req.recipients, raw, onProgress));
    if (
      !req.saveToSent ||
      acc.incoming.protocol !== 'imap' ||
      /gmail\.com$|googlemail\.com$/i.test(acc.incoming.host)
    )
      return { savedToSent: false };
    // A cópia em Enviados sobe em segundo plano: o e-mail já foi entregue ao servidor SMTP,
    // e não faz sentido segurar a tela enquanto os anexos sobem de novo pelo IMAP.
    this.lastSentCopy = this.saveSentCopy(acc, cred, bytes);
    return { savedToSent: false, savingToSent: true };
  }

  /** Última cópia em Enviados em andamento (para testes e para quem quiser esperar). */
  lastSentCopy: Promise<boolean> | null = null;

  private async saveSentCopy(acc: AccountConfig, cred: Credentials, bytes: Uint8Array) {
    try {
      await this.imap(acc, cred, async (c) => {
        const sent = (await c.listFolders()).find((f) => f.role === 'sent');
        if (sent) await c.append(sent.path, bytes);
      });
      return true;
    } catch {
      return false;
    }
  }
}
