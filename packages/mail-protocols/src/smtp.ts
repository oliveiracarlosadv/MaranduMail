import { ProtocolError, utf8, Wire, type Transport } from './net';

interface Reply {
  code: number;
  lines: string[];
}

/** Cliente SMTP de envio (RFC 5321 + STARTTLS + AUTH PLAIN/LOGIN). */
export class SmtpClient {
  private extensions = new Set<string>();
  constructor(private wire: Wire) {}

  static async open(
    transport: Transport,
    startTls: boolean,
    heloName = 'marandu.mail',
  ): Promise<SmtpClient> {
    const c = new SmtpClient(new Wire(transport));
    await c.expect(await c.read(), 220, 'O servidor SMTP não respondeu como esperado.');
    await c.ehlo(heloName);
    if (startTls) {
      if (!c.extensions.has('STARTTLS'))
        throw new ProtocolError('protocol', 'O servidor SMTP não oferece STARTTLS.');
      await c.cmd('STARTTLS', 220);
      await c.wire.startTls();
      await c.ehlo(heloName);
    }
    return c;
  }

  private async read(): Promise<Reply> {
    const lines: string[] = [];
    for (;;) {
      const l = await this.wire.readLine();
      lines.push(l.slice(4));
      if (l[3] !== '-') return { code: Number(l.slice(0, 3)), lines };
    }
  }

  private async expect(r: Reply, code: number | number[], message?: string): Promise<Reply> {
    const ok = Array.isArray(code) ? code.includes(r.code) : r.code === code;
    if (!ok) throw new ProtocolError('protocol', message ?? `${r.code} ${r.lines.join(' ')}`);
    return r;
  }

  private async cmd(line: string, code: number | number[], message?: string): Promise<Reply> {
    await this.wire.write(`${line}\r\n`);
    return this.expect(await this.read(), code, message);
  }

  private async ehlo(name: string) {
    const r = await this.cmd(`EHLO ${name}`, 250);
    this.extensions = new Set(r.lines.slice(1).map((l) => l.toUpperCase()));
    for (const l of r.lines.slice(1)) {
      const [k] = l.toUpperCase().split(' ');
      if (k) this.extensions.add(k);
    }
  }

  async login(user: string, pass: string): Promise<void> {
    const auth = [...this.extensions].find((e) => e.startsWith('AUTH')) ?? '';
    const fail = new ProtocolError(
      'auth',
      'O servidor de envio (SMTP) recusou o usuário ou a senha.',
    );
    try {
      if (/\bPLAIN\b/.test(auth) || !/\bLOGIN\b/.test(auth)) {
        const token = btoa(String.fromCharCode(...utf8(`\u0000${user}\u0000${pass}`)));
        await this.cmd(`AUTH PLAIN ${token}`, 235);
      } else {
        await this.cmd('AUTH LOGIN', 334);
        await this.cmd(btoa(String.fromCharCode(...utf8(user))), 334);
        await this.cmd(btoa(String.fromCharCode(...utf8(pass))), 235);
      }
    } catch {
      throw fail;
    }
  }

  /** Envia a mensagem MIME pronta. `raw` em texto com CRLF. */
  /**
   * Envia a mensagem. `onProgress(enviados, total)` é chamado a cada pedaço de 64 KB que sai
   * (bytes já entregues à conexão); o fim só vale quando o servidor responde 250.
   */
  async send(
    from: string,
    recipients: string[],
    raw: string,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<void> {
    await this.cmd(`MAIL FROM:<${from}>`, 250, 'O servidor recusou o remetente.');
    for (const r of recipients)
      await this.cmd(`RCPT TO:<${r}>`, [250, 251], `O servidor recusou o destinatário ${r}.`);
    await this.cmd('DATA', 354);
    const body = raw.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
    const bytes = utf8(body);
    const CHUNK = 64 * 1024;
    onProgress?.(0, bytes.length);
    for (let i = 0; i < bytes.length; i += CHUNK) {
      await this.wire.write(bytes.subarray(i, i + CHUNK));
      onProgress?.(Math.min(bytes.length, i + CHUNK), bytes.length);
    }
    await this.wire.write(body.endsWith('\r\n') ? '.\r\n' : '\r\n.\r\n');
    await this.expect(await this.read(), 250, 'O servidor não aceitou a mensagem.');
  }

  async quit(): Promise<void> {
    try {
      await this.cmd('QUIT', 221);
    } catch {
      /* ignore */
    }
    await this.wire.close();
  }
}
