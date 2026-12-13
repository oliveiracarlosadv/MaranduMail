/** Modelos de domínio independentes de provedor. */

/** gmail/outlook: APIs oficiais (OAuth). imap/pop3: qualquer provedor, pelo app de computador. */
export type ProviderKind = 'gmail' | 'outlook' | 'imap' | 'pop3';

export interface EmailAddress {
  name?: string;
  address: string;
}

/** Papéis padronizados de pasta. Cada adaptador mapeia os nomes nativos do provedor. */
export type FolderRole =
  'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'starred' | 'custom';

export interface Folder {
  /** Identificador nativo do provedor (labelId no Gmail, folderId no Graph). */
  id: string;
  accountId: string;
  name: string;
  role: FolderRole;
  unreadCount?: number;
  totalCount?: number;
}

export interface AttachmentMeta {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  inline: boolean;
  contentId?: string;
}

export interface MessageSummary {
  /** Identificador nativo do provedor. */
  id: string;
  accountId: string;
  threadId?: string;
  folderIds: string[];
  from: EmailAddress;
  to: EmailAddress[];
  cc: EmailAddress[];
  subject: string;
  snippet: string;
  /** Data de recebimento em milissegundos desde a época Unix. */
  receivedAt: number;
  unread: boolean;
  starred: boolean;
  hasAttachments: boolean;
}

export interface MessageBody {
  /** HTML ainda NÃO sanitizado, exatamente como veio do provedor. Sempre passe por @marandu/email-html antes de exibir. */
  html?: string;
  text?: string;
}

export interface MessageDetail extends MessageSummary {
  bcc: EmailAddress[];
  replyTo: EmailAddress[];
  body: MessageBody;
  attachments: AttachmentMeta[];
  /** Cabeçalho Message-ID, usado em respostas (In-Reply-To / References). */
  internetMessageId?: string;
  /** Cabeçalho References, para manter a conversa nas respostas. */
  references?: string;
  /** Quem enviou pediu confirmação de leitura para este endereço (Disposition-Notification-To). */
  readReceiptTo?: string;
  /** Se esta mensagem é uma confirmação de leitura: o texto da parte message/disposition-notification. */
  dispositionReport?: string;
}

export interface Capabilities {
  /** O provedor aceita agendamento de envio executado no próprio servidor dele. */
  nativeScheduledSend: boolean;
  /** Uma mensagem pode estar em várias "pastas" ao mesmo tempo (marcadores do Gmail). */
  multiLabel: boolean;
  threads: boolean;
}
