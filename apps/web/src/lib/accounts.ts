import { EmailProviderError } from '@marandu/email-core';
import { createGmailAdapter } from '../providers/gmail';
import { createImapAdapter, type MailCredentials } from '../providers/imap';
import { DesktopApiError, desktopApi } from './desktop';
import { requestGoogleToken, revokeGoogleToken, type GoogleToken } from '../providers/google-auth';
import { registerAdapter, unregisterAdapter } from './adapters';
import { db, type AccountRecord, type MailServers } from './db';
import { getSettings } from './settings';

/** Cores das contas na caixa unificada, na ordem em que são conectadas. */
export const ACCOUNT_COLORS = [
  '#457029',
  '#1d6fb8',
  '#b5452b',
  '#8a4fb5',
  '#c28a12',
  '#11817a',
  '#c2366f',
  '#4b5563',
];

/** Tokens de acesso: SÓ em memória. Nunca vão para IndexedDB, localStorage, backup ou registro. */
const tokens = new Map<string, GoogleToken>();

/** ID do cliente OAuth do Google: o definido no build (GitHub) ou o colado em Configurações. */
export async function googleClientId(): Promise<string> {
  const fromSettings = (await getSettings()).googleClientId.trim();
  return fromSettings || (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
}

function tokenProvider(accountId: string) {
  return () => {
    const t = tokens.get(accountId);
    if (!t || t.expiresAt - 60_000 < Date.now()) {
      tokens.delete(accountId);
      return Promise.reject(
        new EmailProviderError(
          'auth_required',
          'O acesso expirou. Clique em "Entrar" para continuar.',
        ),
      );
    }
    return Promise.resolve(t.accessToken);
  };
}

function activate(accountId: string, token: GoogleToken) {
  tokens.set(accountId, token);
  registerAdapter(accountId, createGmailAdapter(accountId, tokenProvider(accountId)));
}

/**
 * Conecta uma conta do Gmail. Chame direto no clique (abre a janela do Google).
 * Retorna a conta criada ou atualizada.
 */
export async function connectGmail(clientId: string): Promise<AccountRecord> {
  const token = await requestGoogleToken(clientId, { selectAccount: true });
  const probe = createGmailAdapter('probe', () => Promise.resolve(token.accessToken));
  const { emailAddress } = await probe.getProfile();
  const email = emailAddress.toLowerCase();
  const id = `gmail:${email}`;
  const existing = await db.accounts.get(id);
  const count = await db.accounts.count();
  const record: AccountRecord = existing
    ? { ...existing, status: 'ok', lastError: undefined }
    : {
        id,
        kind: 'gmail',
        email,
        displayName: email,
        color: ACCOUNT_COLORS[count % ACCOUNT_COLORS.length] ?? '#457029',
        isDefault: count === 0,
        status: 'ok',
        syncCursor: null,
        createdAt: Date.now(),
      };
  await db.accounts.put(record);
  activate(id, token);
  return record;
}

/** Entra de novo numa conta já conectada (o acesso do Google dura cerca de 1 hora). */
export async function reconnectAccount(account: AccountRecord, clientId: string): Promise<void> {
  if (account.kind !== 'gmail')
    throw new EmailProviderError('provider', 'Provedor ainda não suportado.');
  const token = await requestGoogleToken(clientId, { loginHint: account.email });
  const probe = createGmailAdapter('probe', () => Promise.resolve(token.accessToken));
  const { emailAddress } = await probe.getProfile();
  if (emailAddress.toLowerCase() !== account.email) {
    revokeGoogleToken(token.accessToken);
    throw new EmailProviderError(
      'auth_required',
      `Você entrou com ${emailAddress}, mas esta conta é ${account.email}. Tente de novo escolhendo a conta certa.`,
    );
  }
  activate(account.id, token);
  await db.accounts.update(account.id, { status: 'ok', lastError: undefined });
}

/** Remove a conta deste navegador e revoga o acesso concedido ao Google. */
export async function removeAccount(account: AccountRecord): Promise<void> {
  const t = tokens.get(account.id);
  if (t) revokeGoogleToken(t.accessToken);
  tokens.delete(account.id);
  mailPasswords.delete(account.id);
  unregisterAdapter(account.id);
  await db.transaction('rw', db.accounts, db.folders, db.messages, async () => {
    await db.messages.where('accountId').equals(account.id).delete();
    await db.folders.where('accountId').equals(account.id).delete();
    await db.accounts.delete(account.id);
    if (account.isDefault) {
      const first = await db.accounts.orderBy('email').first();
      if (first) await db.accounts.update(first.id, { isDefault: true });
    }
  });
}

export function isConnected(accountId: string): boolean {
  const t = tokens.get(accountId);
  return !!t && t.expiresAt - 60_000 > Date.now();
}

// ---------------------------------------------------------------------------
// Qualquer e-mail (IMAP/POP3 + SMTP), pelo app de computador.
// A senha fica SÓ na memória: some ao fechar o app e é pedida de novo ao abrir.
// ---------------------------------------------------------------------------

const mailPasswords = new Map<string, MailCredentials>();

export function hasPassword(accountId: string): boolean {
  return mailPasswords.has(accountId);
}

/** As senhas de app do Google aparecem em 4 blocos com espaços; o servidor quer sem espaços. */
function cleanCredentials(servers: MailServers, cred: MailCredentials): MailCredentials {
  if (!/(^|\.)(gmail|googlemail)\.com$/i.test(servers.incoming.host)) return cred;
  const strip = (p: string) =>
    /^[a-z]{4}( [a-z]{4}){3}$/i.test(p.trim()) ? p.replace(/\s+/g, '') : p;
  return {
    password: strip(cred.password),
    ...(cred.outgoingPassword ? { outgoingPassword: strip(cred.outgoingPassword) } : {}),
  };
}

function activateMail(
  account: Pick<AccountRecord, 'id' | 'email' | 'servers'>,
  cred: MailCredentials,
) {
  if (!account.servers)
    throw new EmailProviderError('provider', 'Conta sem servidores configurados.');
  mailPasswords.set(account.id, cred);
  registerAdapter(
    account.id,
    createImapAdapter(account.id, account.email, account.servers, () => {
      const c = mailPasswords.get(account.id);
      if (!c) throw new EmailProviderError('auth_required', 'Digite a senha da conta.');
      return c;
    }),
  );
}

async function testMail(email: string, servers: MailServers, cred: MailCredentials) {
  try {
    await desktopApi('test', {
      account: { email, incoming: servers.incoming, outgoing: servers.outgoing },
      credentials: cred,
    });
  } catch (e) {
    throw new EmailProviderError(
      e instanceof DesktopApiError && e.code === 'auth' ? 'auth_required' : 'provider',
      e instanceof Error ? e.message : 'Falha ao conectar.',
    );
  }
}

/** Confere entrada e envio e cria a conta (sem guardar a senha). */
/** Limpa o nome de exibição (sem quebras de linha nem caracteres de cabeçalho). */
export function cleanDisplayName(name: string): string {
  return name
    .replace(/[\r\n<>"]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** Muda o nome que aparece para quem recebe os e-mails desta conta. */
export async function setDisplayName(accountId: string, name: string): Promise<void> {
  await db.accounts.update(accountId, { displayName: cleanDisplayName(name) });
}

export async function connectMailAccount(
  email: string,
  servers: MailServers,
  cred: MailCredentials,
  displayName = '',
): Promise<AccountRecord> {
  const name = cleanDisplayName(displayName);
  const address = email.trim().toLowerCase();
  cred = cleanCredentials(servers, cred);
  await testMail(address, servers, cred);
  const id = `${servers.incoming.protocol}:${address}`;
  const existing = await db.accounts.get(id);
  const count = await db.accounts.count();
  const record: AccountRecord = existing
    ? {
        ...existing,
        servers,
        status: 'ok',
        lastError: undefined,
        ...(name ? { displayName: name } : {}),
      }
    : {
        id,
        kind: servers.incoming.protocol,
        email: address,
        displayName: name,
        color: ACCOUNT_COLORS[count % ACCOUNT_COLORS.length] ?? '#457029',
        isDefault: count === 0,
        status: 'ok',
        servers,
        syncCursor: null,
        createdAt: Date.now(),
      };
  await db.accounts.put(record);
  activateMail(record, cred);
  return record;
}

/** Desbloqueia uma conta já configurada com a senha digitada agora. */
export async function unlockMailAccount(
  account: AccountRecord,
  cred: MailCredentials,
): Promise<void> {
  if (!account.servers)
    throw new EmailProviderError('provider', 'Conta sem servidores configurados.');
  cred = cleanCredentials(account.servers, cred);
  await testMail(account.email, account.servers, cred);
  activateMail(account, cred);
  await db.accounts.update(account.id, { status: 'ok', lastError: undefined });
}

export function forgetMailPassword(accountId: string): void {
  mailPasswords.delete(accountId);
  unregisterAdapter(accountId);
}
