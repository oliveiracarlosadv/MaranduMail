import {
  discover,
  MailService,
  ProtocolError,
  type AccountConfig,
  type Credentials,
  type SyncScope,
} from '@marandu/mail-protocols';
import { promises as dns } from 'node:dns';
import { nodeConnector } from './transport';

const service = new MailService(nodeConnector);

/** Progresso dos envios em andamento (só números: nada do conteúdo do e-mail). */
const sendProgress = new Map<string, { sent: number; total: number; done: boolean }>();
const validProgressId = (v: unknown): string | null =>
  typeof v === 'string' && /^[a-z0-9-]{8,64}$/i.test(v) ? v : null;

interface Request {
  account?: AccountConfig;
  credentials?: Credentials;
  [k: string]: unknown;
}

function need<T>(v: T | undefined, what: string): T {
  if (v === undefined || v === null) throw new ProtocolError('protocol', `Faltou ${what}.`);
  return v;
}

function validAccount(a: AccountConfig | undefined): AccountConfig {
  const acc = need(a, 'a configuração da conta');
  for (const s of [acc.incoming, acc.outgoing]) {
    if (
      !s ||
      typeof s.host !== 'string' ||
      !/^[a-z0-9.-]+$/i.test(s.host) ||
      !Number.isInteger(s.port)
    )
      throw new ProtocolError('protocol', 'Servidor ou porta inválidos.');
    if (s.security !== 'tls' && s.security !== 'starttls')
      throw new ProtocolError(
        'protocol',
        'Só são aceitas conexões criptografadas (SSL/TLS ou STARTTLS).',
      );
  }
  return acc;
}

const ROLES = new Set(['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash', 'custom']);

/** Escopo da sincronização vindo da tela: só listas de textos curtos e um número. */
function validScope(v: unknown): SyncScope | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const s = v as Record<string, unknown>;
  const strings = (x: unknown) =>
    Array.isArray(x)
      ? x.filter((i): i is string => typeof i === 'string' && i.length < 500).slice(0, 50)
      : [];
  return {
    paths: strings(s.paths),
    roles: strings(s.roles).filter((r) => ROLES.has(r)) as NonNullable<SyncScope['roles']>,
    backfill: typeof s.backfill === 'number' && Number.isFinite(s.backfill) ? s.backfill : 0,
  };
}

/** Rotas da ponte interna. A senha vem em cada pedido, é usada e descartada. */
export async function handleApi(path: string, body: Request): Promise<unknown> {
  switch (path) {
    case 'autoconfig':
      return discover(String(need(body.email, 'o e-mail')), {
        fetch: (url) => fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'follow' }),
        resolveMx: async (domain) =>
          (await dns.resolveMx(domain))
            .sort((a, b) => a.priority - b.priority)
            .map((m) => m.exchange),
      });
    case 'test':
      return service.test(validAccount(body.account), need(body.credentials, 'a senha'));
    case 'folders':
      return service.folders(validAccount(body.account), need(body.credentials, 'a senha'));
    case 'sync':
      return validAccount(body.account).incoming.protocol === 'imap'
        ? service.syncImap(
            body.account!,
            need(body.credentials, 'a senha'),
            (body.states as Record<string, never>) ?? {},
            validScope(body.scope),
          )
        : service.syncPop3(
            body.account!,
            need(body.credentials, 'a senha'),
            (body.popState as { uids: string[] } | null) ?? null,
          );
    case 'message':
      return {
        rawBase64: await service.message(
          validAccount(body.account),
          need(body.credentials, 'a senha'),
          need(body.ref as never, 'a mensagem'),
        ),
      };
    case 'flags':
      await service.flags(
        validAccount(body.account),
        need(body.credentials, 'a senha'),
        need(body.req as never, 'o pedido'),
      );
      return { ok: true };
    case 'move':
      await service.move(
        validAccount(body.account),
        need(body.credentials, 'a senha'),
        need(body.req as never, 'o pedido'),
      );
      return { ok: true };
    case 'create-folder':
      return service.createFolder(
        validAccount(body.account),
        need(body.credentials, 'a senha'),
        need(body.req as never, 'o pedido'),
      );
    case 'send': {
      const id = validProgressId(body.progressId);
      if (id) sendProgress.set(id, { sent: 0, total: 0, done: false });
      try {
        const r = await service.send(
          validAccount(body.account),
          need(body.credentials, 'a senha'),
          need(body.req as never, 'o pedido'),
          id ? (sent, total) => sendProgress.set(id, { sent, total, done: false }) : undefined,
        );
        if (id) {
          const p = sendProgress.get(id);
          sendProgress.set(id, { sent: p?.total ?? 0, total: p?.total ?? 0, done: true });
        }
        return r;
      } finally {
        if (id) setTimeout(() => sendProgress.delete(id), 60_000);
      }
    }
    case 'send-progress': {
      const id = validProgressId(body.progressId);
      return (id && sendProgress.get(id)) ?? null;
    }
    default:
      throw new ProtocolError('not_found', 'Operação desconhecida.');
  }
}
