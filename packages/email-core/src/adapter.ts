import type { Capabilities, Folder, MessageDetail, MessageSummary, ProviderKind } from './model';

/** Resultado de uma rodada de sincronização incremental. */
export interface SyncDelta {
  upserted: MessageSummary[];
  /** IDs de mensagens removidas da conta desde o último cursor. */
  removed: string[];
  /** Cursor opaco a ser guardado e reenviado na próxima rodada (historyId, deltaLink…). */
  cursor: string;
  /** true quando o cursor anterior expirou e foi feita uma sincronização completa. */
  fullResync: boolean;
  /** Mudanças de marcação em mensagens já conhecidas (lida/favorita), sem reenviar o resumo inteiro. */
  flagChanges?: { id: string; unread?: boolean; starred?: boolean }[];
  /** true quando ainda há e-mails antigos a baixar (a próxima rodada continua de onde parou). */
  hasMore?: boolean;
}

export interface FlagChange {
  unread?: boolean;
  starred?: boolean;
}

/**
 * EMAIL PROVIDER ADAPTER — contrato único que cada provedor implementa.
 * A interface do usuário e a fila de sincronização só conhecem esta interface.
 */
export interface EmailProviderAdapter {
  readonly kind: ProviderKind;
  readonly capabilities: Capabilities;

  listFolders(): Promise<Folder[]>;
  /** Sincroniza alterações a partir do cursor (ou inicial, se cursor for null). */
  syncDelta(cursor: string | null): Promise<SyncDelta>;
  getMessage(id: string): Promise<MessageDetail>;
  modifyFlags(ids: string[], change: FlagChange): Promise<void>;
  moveToRole(ids: string[], role: 'archive' | 'trash' | 'spam' | 'inbox'): Promise<void>;
}
