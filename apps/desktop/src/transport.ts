import type { Connector, Transport } from '@marandu/mail-protocols';
import { ProtocolError } from '@marandu/mail-protocols';
import net from 'node:net';
import tls from 'node:tls';

/** Portas aceitas: só as de e-mail (evita usar o app para outras conexões). */
const ALLOWED_PORTS = new Set([110, 143, 465, 587, 993, 995, 1025, 1143, 2525]);

function wrap(socket: net.Socket): Transport {
  const chunks: Uint8Array[] = [];
  const waiters: ((v: Uint8Array | null) => void)[] = [];
  let ended = false;
  let error: Error | null = null;
  const onData = (d: Buffer) => {
    const w = waiters.shift();
    if (w) w(new Uint8Array(d));
    else chunks.push(new Uint8Array(d));
  };
  const onEnd = () => {
    ended = true;
    while (waiters.length) waiters.shift()?.(null);
  };
  socket.on('data', onData);
  socket.on('end', onEnd);
  socket.on('close', onEnd);
  socket.on('error', (e) => {
    error = e;
    onEnd();
  });
  const detach = () => {
    socket.off('data', onData);
    socket.off('end', onEnd);
    socket.off('close', onEnd);
  };
  return {
    read() {
      if (chunks.length) return Promise.resolve(chunks.shift()!);
      if (ended)
        return error
          ? Promise.reject(new ProtocolError('network', friendly(error)))
          : Promise.resolve(null);
      return new Promise((r) => waiters.push(r));
    },
    write: (data) =>
      new Promise((res, rej) =>
        socket.write(data, (e) => (e ? rej(new ProtocolError('network', friendly(e))) : res())),
      ),
    startTls() {
      detach();
      const host = (socket as net.Socket & { _host?: string })._host ?? '';
      return new Promise((res, rej) => {
        const secure = tls.connect({ socket, servername: host, minVersion: 'TLSv1.2' }, () =>
          res(wrap(secure)),
        );
        secure.once('error', (e) => rej(new ProtocolError('network', friendly(e))));
      });
    },
    close: async () => {
      socket.destroy();
    },
  };
}

function friendly(e: Error & { code?: string }): string {
  switch (e.code) {
    case 'ENOTFOUND':
      return 'Servidor não encontrado. Confira o endereço do servidor.';
    case 'ECONNREFUSED':
      return 'O servidor recusou a conexão. Confira a porta.';
    case 'ETIMEDOUT':
      return 'O servidor não respondeu. Confira o endereço, a porta e a internet.';
    case 'CERT_HAS_EXPIRED':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return 'O certificado de segurança do servidor não é válido. Por segurança, a conexão foi bloqueada.';
    default:
      return 'Falha de conexão com o servidor de e-mail.';
  }
}

/** Abre a conexão com o servidor de e-mail (TLS direto ou texto puro para depois fazer STARTTLS). */
export const nodeConnector: Connector = ({ host, port, security }) => {
  if (!ALLOWED_PORTS.has(port))
    return Promise.reject(new ProtocolError('network', `Porta ${port} não é uma porta de e-mail.`));
  return new Promise((resolve, reject) => {
    const fail = (e: Error) => reject(new ProtocolError('network', friendly(e)));
    if (security === 'tls') {
      const s = tls.connect(
        { host, port, servername: host, minVersion: 'TLSv1.2', timeout: 20_000 },
        () => {
          s.setTimeout(0);
          resolve(wrap(s));
        },
      );
      s.once('error', fail);
      s.once('timeout', () => fail(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    } else {
      const s = net.connect({ host, port, timeout: 20_000 }, () => {
        (s as net.Socket & { _host?: string })._host = host;
        s.setTimeout(0);
        resolve(wrap(s));
      });
      s.once('error', fail);
      s.once('timeout', () => fail(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    }
  });
};
