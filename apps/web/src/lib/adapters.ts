import type { EmailProviderAdapter } from '@marandu/email-core';
import type { AccountRecord } from './db';

/** Recursos extras que todo provedor conectado oferece além do contrato básico. */
export interface MailAdapter extends EmailProviderAdapter {
  send(options: {
    mime: string;
    threadId?: string;
    /** Envelope SMTP (usado por IMAP/POP3; o Gmail lê do próprio MIME). */
    from: string;
    recipients: string[];
    /** Fração já enviada (0 a 1). Chega a 1 só quando o servidor aceita o e-mail. */
    onProgress?: (fraction: number) => void;
  }): Promise<{ id: string }>;
  getAttachment(messageId: string, attachmentId: string): Promise<Uint8Array>;
  /** Move para uma pasta qualquer (id da pasta). `fromId` = pasta de onde sai. */
  moveToFolder(ids: string[], toId: string, fromId?: string): Promise<void>;
  /** Cria uma pasta (no Gmail, um marcador). */
  createFolder(name: string): Promise<{ id: string; name: string }>;
}

/**
 * Adaptadores ativos na sessão atual, por conta.
 * Os tokens de acesso vivem apenas dentro dos adaptadores (memória) e somem ao fechar o app.
 */
const active = new Map<string, MailAdapter>();
const listeners = new Set<() => void>();

export function registerAdapter(accountId: string, adapter: MailAdapter): void {
  active.set(accountId, adapter);
  listeners.forEach((l) => l());
}

export function unregisterAdapter(accountId: string): void {
  active.delete(accountId);
  listeners.forEach((l) => l());
}

export function resolveAdapter(account: Pick<AccountRecord, 'id'>): MailAdapter | undefined {
  return active.get(account.id);
}

export function onAdaptersChange(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
