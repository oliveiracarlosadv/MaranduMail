/**
 * Transporte de bytes genérico (TCP com ou sem TLS). O app de computador usa os sockets do
 * Node.js; os testes usam um servidor simulado. Os protocolos só conhecem esta interface.
 */
export interface Transport {
  read(): Promise<Uint8Array | null>;
  write(data: Uint8Array): Promise<void>;
  /** Ativa TLS na mesma conexão (STARTTLS / STLS) e devolve o novo transporte. */
  startTls(): Promise<Transport>;
  close(): Promise<void>;
}

export type Security = 'tls' | 'starttls';

export interface ServerAddress {
  host: string;
  port: number;
  security: Security;
}

export type Connector = (address: ServerAddress) => Promise<Transport>;

export type ProtocolErrorCode =
  'auth' | 'network' | 'protocol' | 'timeout' | 'not_found' | 'too_large';

export class ProtocolError extends Error {
  constructor(
    readonly code: ProtocolErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ProtocolError';
  }
}

const enc = new TextEncoder();
const latin1 = new TextDecoder('latin1');

/** Leitura em linhas (CRLF) e em blocos de bytes sobre um transporte. */
export class Wire {
  private buf = new Uint8Array(0);
  private closed = false;
  constructor(public transport: Transport) {}

  private async fill(): Promise<boolean> {
    if (this.closed) return false;
    const chunk = await this.transport.read();
    if (!chunk) {
      this.closed = true;
      return false;
    }
    const next = new Uint8Array(this.buf.length + chunk.length);
    next.set(this.buf);
    next.set(chunk, this.buf.length);
    this.buf = next;
    return true;
  }

  /** Lê uma linha sem o CRLF final. Bytes são lidos como latin1 (sem perder nada). */
  async readLine(maxLength = 1_000_000): Promise<string> {
    let from = 0;
    for (;;) {
      const i = this.buf.indexOf(10, from);
      if (i >= 0) {
        const end = i > 0 && this.buf[i - 1] === 13 ? i - 1 : i;
        const line = latin1.decode(this.buf.subarray(0, end));
        this.buf = this.buf.slice(i + 1);
        return line;
      }
      from = this.buf.length;
      if (this.buf.length > maxLength)
        throw new ProtocolError('protocol', 'Linha longa demais do servidor.');
      if (!(await this.fill())) throw new ProtocolError('network', 'O servidor fechou a conexão.');
    }
  }

  async readBytes(n: number): Promise<Uint8Array> {
    while (this.buf.length < n) {
      if (!(await this.fill())) throw new ProtocolError('network', 'O servidor fechou a conexão.');
    }
    const out = this.buf.slice(0, n);
    this.buf = this.buf.slice(n);
    return out;
  }

  async write(data: string | Uint8Array): Promise<void> {
    await this.transport.write(typeof data === 'string' ? enc.encode(data) : data);
  }

  async startTls(): Promise<void> {
    this.buf = new Uint8Array(0);
    this.transport = await this.transport.startTls();
  }

  async close(): Promise<void> {
    await this.transport.close().catch(() => undefined);
  }
}

/** Converte texto latin1 (como lido do fio) para os bytes originais. */
export function latin1Bytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

export function utf8(s: string): Uint8Array {
  return enc.encode(s);
}

export function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let id: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p.finally(() => clearTimeout(id)),
    new Promise<never>((_, rej) => {
      id = setTimeout(
        () => rej(new ProtocolError('timeout', `O servidor demorou demais (${what}).`)),
        ms,
      );
    }),
  ]);
}

export function b64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
