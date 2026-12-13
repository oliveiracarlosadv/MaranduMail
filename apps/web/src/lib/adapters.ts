import type { EmailProviderAdapter } from '@marandu/email-core';
import type { AccountRecord } from './db';

/**
 * Adaptadores ativos na sessão atual, por conta.
 * Os tokens de acesso vivem apenas dentro dos adaptadores (memória) e somem ao fechar o app.
 * Os adaptadores de Gmail e Outlook são registrados aqui a partir da Etapa 2.
 */
const active = new Map<string, EmailProviderAdapter>();

export function registerAdapter(accountId: string, adapter: EmailProviderAdapter): void {
  active.set(accountId, adapter);
}

export function unregisterAdapter(accountId: string): void {
  active.delete(accountId);
}

export function resolveAdapter(account: AccountRecord): EmailProviderAdapter | undefined {
  return active.get(account.id);
}
