import {
  discover,
  MailService,
  ProtocolError,
  type AccountConfig,
  type Credentials,
} from '@marandu/mail-protocols';
import { promises as dns } from 'node:dns';
import { nodeConnector } from './transport';

const service = new MailService(nodeConnector);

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
    case 'send':
      return service.send(
        validAccount(body.account),
        need(body.credentials, 'a senha'),
        need(body.req as never, 'o pedido'),
      );
    default:
      throw new ProtocolError('not_found', 'Operação desconhecida.');
  }
}
