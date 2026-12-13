import { ProtocolError, Wire, type Transport } from './net';

/** Cliente POP3 mínimo (RFC 1939 + UIDL, TOP e STLS). */
export class Pop3Client {
  constructor(private wire: Wire) {}

  static async open(transport: Transport, startTls: boolean): Promise<Pop3Client> {
    const c = new Pop3Client(new Wire(transport));
    const greeting = await c.wire.readLine();
    if (!greeting.startsWith('+OK'))
      throw new ProtocolError('protocol', 'O servidor POP3 não respondeu como esperado.');
    if (startTls) {
      await c.ok('STLS');
      await c.wire.startTls();
    }
    return c;
  }

  private async ok(cmd: string, hideInErrors = false): Promise<string> {
    await this.wire.write(`${cmd}\r\n`);
    const line = await this.wire.readLine();
    if (!line.startsWith('+OK')) {
      throw new ProtocolError(
        'protocol',
        hideInErrors ? 'O servidor recusou o comando.' : `${cmd.split(' ')[0]}: ${line}`,
      );
    }
    return line;
  }

  /** Lê uma resposta de várias linhas terminada em "." (desfaz o "dot-stuffing"). */
  private async multiline(cmd: string): Promise<string[]> {
    await this.ok(cmd);
    const lines: string[] = [];
    for (;;) {
      const l = await this.wire.readLine(60 * 1024 * 1024);
      if (l === '.') return lines;
      lines.push(l.startsWith('..') ? l.slice(1) : l);
    }
  }

  async login(user: string, pass: string): Promise<void> {
    try {
      await this.ok(`USER ${user}`, true);
      await this.ok(`PASS ${pass}`, true);
    } catch {
      throw new ProtocolError(
        'auth',
        'Usuário ou senha incorretos (ou o acesso POP3 está desligado no provedor).',
      );
    }
  }

  /** Número da mensagem → identificador único e estável (UIDL). */
  async uidl(): Promise<{ n: number; uid: string }[]> {
    return (await this.multiline('UIDL'))
      .map((l) => l.split(' '))
      .map(([n, uid]) => ({ n: Number(n), uid: uid ?? '' }))
      .filter((x) => x.n > 0 && x.uid);
  }

  async sizes(): Promise<Map<number, number>> {
    const out = new Map<number, number>();
    for (const l of await this.multiline('LIST')) {
      const [n, size] = l.split(' ');
      out.set(Number(n), Number(size));
    }
    return out;
  }

  async headers(n: number): Promise<string> {
    return (await this.multiline(`TOP ${n} 0`)).join('\r\n');
  }

  async retrieve(n: number): Promise<string> {
    return (await this.multiline(`RETR ${n}`)).join('\r\n');
  }

  async delete(n: number): Promise<void> {
    await this.ok(`DELE ${n}`);
  }

  /** QUIT confirma as exclusões marcadas com DELE. */
  async quit(): Promise<void> {
    try {
      await this.ok('QUIT');
    } catch {
      /* já fechado */
    }
    await this.wire.close();
  }
}
