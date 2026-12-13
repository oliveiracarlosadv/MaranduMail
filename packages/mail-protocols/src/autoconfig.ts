/**
 * Configuração automática de contas de e-mail.
 * Ordem: lista própria (provedores comuns no Brasil) → autoconfig do domínio → base pública do
 * Thunderbird (ISPDB) → provedor do registro MX → palpite (imap./smtp./mail.<domínio>).
 */
import type { Security } from './net';

export interface ServerConfig {
  host: string;
  port: number;
  security: Security;
  /** Usuário: e-mail completo, parte antes do @ ou outro texto. */
  username: string;
}

export interface MailConfig {
  incoming: ServerConfig & { protocol: 'imap' | 'pop3' };
  /** Alternativa POP3 quando a principal é IMAP (e vice-versa), se conhecida. */
  alternative?: ServerConfig & { protocol: 'imap' | 'pop3' };
  outgoing: ServerConfig;
  source: 'conhecido' | 'dominio' | 'thunderbird' | 'mx' | 'palpite';
  providerName?: string;
  /** Observação para o usuário (ex.: exige senha de app). */
  note?: string;
}

const APP_PASSWORD_NOTE = {
  google:
    'O Google exige uma "senha de app": ative a verificação em duas etapas e crie a senha em myaccount.google.com/apppasswords.',
  yahoo: 'O Yahoo exige uma "senha de app": crie em Segurança da conta → Gerar senha de app.',
  apple:
    'O iCloud exige uma "senha de app": crie em account.apple.com → Iniciar sessão e segurança.',
  microsoft:
    'A Microsoft desligou a entrada por senha em contas pessoais (Outlook.com/Hotmail). Use a entrada com Microsoft quando estiver disponível.',
};

type Known = {
  name: string;
  domains: string[];
  imap?: [string, number];
  pop3?: [string, number];
  smtp: [string, number, Security];
  user?: 'email' | 'local';
  note?: string;
};

/** Provedores comuns. Portas: IMAP 993 e POP3 995 com TLS; SMTP 465 (TLS) ou 587 (STARTTLS). */
export const KNOWN_PROVIDERS: Known[] = [
  {
    name: 'Gmail',
    domains: ['gmail.com', 'googlemail.com'],
    imap: ['imap.gmail.com', 993],
    pop3: ['pop.gmail.com', 995],
    smtp: ['smtp.gmail.com', 465, 'tls'],
    note: APP_PASSWORD_NOTE.google,
  },
  {
    name: 'Outlook / Hotmail',
    domains: [
      'outlook.com',
      'hotmail.com',
      'live.com',
      'msn.com',
      'outlook.com.br',
      'hotmail.com.br',
    ],
    imap: ['outlook.office365.com', 993],
    pop3: ['outlook.office365.com', 995],
    smtp: ['smtp-mail.outlook.com', 587, 'starttls'],
    note: APP_PASSWORD_NOTE.microsoft,
  },
  {
    name: 'Yahoo',
    domains: ['yahoo.com', 'yahoo.com.br', 'ymail.com', 'rocketmail.com'],
    imap: ['imap.mail.yahoo.com', 993],
    pop3: ['pop.mail.yahoo.com', 995],
    smtp: ['smtp.mail.yahoo.com', 465, 'tls'],
    note: APP_PASSWORD_NOTE.yahoo,
  },
  {
    name: 'iCloud',
    domains: ['icloud.com', 'me.com', 'mac.com'],
    imap: ['imap.mail.me.com', 993],
    smtp: ['smtp.mail.me.com', 587, 'starttls'],
    user: 'local',
    note: APP_PASSWORD_NOTE.apple,
  },
  {
    name: 'UOL',
    domains: ['uol.com.br'],
    imap: ['imap.uol.com.br', 993],
    pop3: ['pop3.uol.com.br', 995],
    smtp: ['smtps.uol.com.br', 587, 'starttls'],
  },
  {
    name: 'BOL',
    domains: ['bol.com.br'],
    imap: ['imap.bol.com.br', 993],
    pop3: ['pop3.bol.com.br', 995],
    smtp: ['smtps.bol.com.br', 587, 'starttls'],
  },
  {
    name: 'Terra',
    domains: ['terra.com.br'],
    imap: ['imap.terra.com.br', 993],
    pop3: ['pop.terra.com.br', 995],
    smtp: ['smtp.terra.com.br', 587, 'starttls'],
  },
  {
    name: 'Zoho',
    domains: ['zoho.com', 'zohomail.com'],
    imap: ['imap.zoho.com', 993],
    pop3: ['pop.zoho.com', 995],
    smtp: ['smtp.zoho.com', 465, 'tls'],
  },
  {
    name: 'Proton (Bridge)',
    domains: ['proton.me', 'protonmail.com'],
    imap: ['127.0.0.1', 1143],
    smtp: ['127.0.0.1', 1025, 'starttls'],
    note: 'O Proton só funciona com o programa Proton Mail Bridge aberto no computador.',
  },
  {
    name: 'GMX',
    domains: ['gmx.com', 'gmx.net'],
    imap: ['imap.gmx.com', 993],
    pop3: ['pop.gmx.com', 995],
    smtp: ['mail.gmx.com', 465, 'tls'],
  },
];

/** Hospedagens comuns, reconhecidas pelo registro MX do domínio próprio. */
const MX_PROVIDERS: { match: RegExp; config: (email: string) => Omit<MailConfig, 'source'> }[] = [
  { match: /(google|googlemail)\.com\.?$/i, config: (e) => fromKnown(KNOWN_PROVIDERS[0]!, e) },
  {
    match: /(outlook|protection\.outlook)\.com\.?$/i,
    config: (e) => ({
      ...fromKnown(KNOWN_PROVIDERS[1]!, e),
      outgoing: { host: 'smtp.office365.com', port: 587, security: 'starttls', username: e },
      providerName: 'Microsoft 365',
      note: 'No Microsoft 365, o administrador precisa permitir IMAP/SMTP com senha (SMTP AUTH) para a conta.',
    }),
  },
  { match: /zoho\.com\.?$/i, config: (e) => fromKnown(KNOWN_PROVIDERS[7]!, e) },
  {
    match: /locaweb\.com\.br\.?$/i,
    config: (e) => simple('Locaweb', e, 'email-ssl.com.br', 'email-ssl.com.br'),
  },
  {
    match: /kinghost\.net\.?$/i,
    config: (e) => simple('KingHost', e, `imap.${domainOf(e)}`, `smtp.${domainOf(e)}`),
  },
  {
    match: /(hostinger|titan\.email)/i,
    config: (e) => simple('Hostinger', e, 'imap.hostinger.com', 'smtp.hostinger.com'),
  },
  {
    match: /hostgator/i,
    config: (e) => simple('HostGator', e, `mail.${domainOf(e)}`, `mail.${domainOf(e)}`),
  },
  {
    match: /umbler\.com\.?$/i,
    config: (e) => simple('Umbler', e, 'imap.umbler.com', 'smtp.umbler.com'),
  },
];

export function domainOf(email: string): string {
  return (email.split('@')[1] ?? '').trim().toLowerCase();
}

function simple(
  name: string,
  email: string,
  imapHost: string,
  smtpHost: string,
): Omit<MailConfig, 'source'> {
  return {
    providerName: name,
    incoming: { protocol: 'imap', host: imapHost, port: 993, security: 'tls', username: email },
    outgoing: { host: smtpHost, port: 465, security: 'tls', username: email },
  };
}

function fromKnown(k: Known, email: string): Omit<MailConfig, 'source'> {
  const username = k.user === 'local' ? (email.split('@')[0] ?? email) : email;
  const imap = k.imap
    ? {
        protocol: 'imap' as const,
        host: k.imap[0],
        port: k.imap[1],
        security: 'tls' as Security,
        username,
      }
    : undefined;
  const pop = k.pop3
    ? {
        protocol: 'pop3' as const,
        host: k.pop3[0],
        port: k.pop3[1],
        security: 'tls' as Security,
        username,
      }
    : undefined;
  const incoming = imap ?? pop;
  if (!incoming) throw new Error('Provedor sem servidor de entrada');
  return {
    providerName: k.name,
    incoming,
    ...(imap && pop ? { alternative: pop } : {}),
    outgoing: { host: k.smtp[0], port: k.smtp[1], security: k.smtp[2], username },
    ...(k.note ? { note: k.note } : {}),
  };
}

/** Lê o XML de autoconfiguração (formato do Thunderbird) sem depender de DOMParser. */
export function parseAutoconfigXml(xml: string, email: string): Omit<MailConfig, 'source'> | null {
  const local = email.split('@')[0] ?? email;
  const domain = domainOf(email);
  const sub = (s: string) =>
    s
      .replace(/%EMAILADDRESS%/g, email)
      .replace(/%EMAILLOCALPART%/g, local)
      .replace(/%EMAILDOMAIN%/g, domain);
  const tag = (block: string, name: string) =>
    new RegExp(`<${name}>\\s*([^<]*?)\\s*</${name}>`, 'i').exec(block)?.[1] ?? '';
  const server = (block: string): ServerConfig | null => {
    const socket = tag(block, 'socketType').toUpperCase();
    if (socket !== 'SSL' && socket !== 'STARTTLS') return null; // nunca sem criptografia
    const host = sub(tag(block, 'hostname'));
    const port = Number(tag(block, 'port'));
    if (!host || !port) return null;
    return {
      host,
      port,
      security: socket === 'SSL' ? 'tls' : 'starttls',
      username: sub(tag(block, 'username')) || email,
    };
  };
  const incoming: (ServerConfig & { protocol: 'imap' | 'pop3' })[] = [];
  for (const m of xml.matchAll(
    /<incomingServer\s+type="(imap|pop3)"[^>]*>([\s\S]*?)<\/incomingServer>/gi,
  )) {
    const s = server(m[2] ?? '');
    if (s) incoming.push({ ...s, protocol: (m[1] ?? 'imap').toLowerCase() as 'imap' | 'pop3' });
  }
  const outgoing: ServerConfig[] = [];
  for (const m of xml.matchAll(
    /<outgoingServer\s+type="smtp"[^>]*>([\s\S]*?)<\/outgoingServer>/gi,
  )) {
    const s = server(m[1] ?? '');
    if (s) outgoing.push(s);
  }
  const imap = incoming.find((s) => s.protocol === 'imap');
  const pop = incoming.find((s) => s.protocol === 'pop3');
  const first = imap ?? pop;
  const out = outgoing[0];
  if (!first || !out) return null;
  const name = tag(xml, 'displayName');
  return {
    incoming: first,
    ...(imap && pop ? { alternative: pop } : {}),
    outgoing: out,
    ...(name ? { providerName: name } : {}),
  };
}

export interface AutoconfigDeps {
  fetch: (url: string) => Promise<{ ok: boolean; text(): Promise<string> }>;
  resolveMx?: (domain: string) => Promise<string[]>;
}

/** Descobre a configuração de um endereço. Nunca lança erro: no pior caso, devolve um palpite. */
export async function discover(email: string, deps: AutoconfigDeps): Promise<MailConfig> {
  const domain = domainOf(email);
  const known = KNOWN_PROVIDERS.find((k) => k.domains.includes(domain));
  if (known) return { ...fromKnown(known, email), source: 'conhecido' };

  const tryXml = async (url: string) => {
    try {
      const r = await deps.fetch(url);
      return r.ok ? parseAutoconfigXml(await r.text(), email) : null;
    } catch {
      return null;
    }
  };
  const enc = encodeURIComponent(email);
  const fromDomain =
    (await tryXml(`https://autoconfig.${domain}/mail/config-v1.1.xml?emailaddress=${enc}`)) ??
    (await tryXml(
      `https://${domain}/.well-known/autoconfig/mail/config-v1.1.xml?emailaddress=${enc}`,
    ));
  if (fromDomain) return { ...fromDomain, source: 'dominio' };
  const ispdb = await tryXml(`https://autoconfig.thunderbird.net/v1.1/${domain}`);
  if (ispdb) return { ...ispdb, source: 'thunderbird' };

  if (deps.resolveMx) {
    try {
      const mx = await deps.resolveMx(domain);
      for (const host of mx) {
        const p = MX_PROVIDERS.find((x) => x.match.test(host));
        if (p) return { ...p.config(email), source: 'mx' };
        const base = host.split('.').slice(-2).join('.');
        const viaMx = await tryXml(`https://autoconfig.thunderbird.net/v1.1/${base}`);
        if (viaMx) return { ...viaMx, source: 'mx' };
      }
    } catch {
      /* sem MX */
    }
  }
  return {
    source: 'palpite',
    incoming: {
      protocol: 'imap',
      host: `imap.${domain}`,
      port: 993,
      security: 'tls',
      username: email,
    },
    outgoing: { host: `smtp.${domain}`, port: 465, security: 'tls', username: email },
    note: 'Não encontramos a configuração deste provedor. Conferimos um palpite comum; se não funcionar, preencha manualmente com os dados do seu provedor.',
  };
}
