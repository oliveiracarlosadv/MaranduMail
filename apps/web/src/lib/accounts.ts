import { EmailProviderError } from '@marandu/email-core';
import { createGmailAdapter } from '../providers/gmail';
import { requestGoogleToken, revokeGoogleToken, type GoogleToken } from '../providers/google-auth';
import { registerAdapter, unregisterAdapter } from './adapters';
import { db, type AccountRecord } from './db';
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
