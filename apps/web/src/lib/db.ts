import type { ReceiptRecord } from './read-receipts';
import type { StyleProfile } from './style-profiles';
import type { OutgoingMessage } from '../providers/mime';
import Dexie, { type EntityTable } from 'dexie';
import type { FolderRole, MessageSummary, ProviderKind } from '@marandu/email-core';
import { DEFAULT_SYNC_INTERVAL_MINUTES } from '@marandu/shared';

export type AccountStatus = 'ok' | 'syncing' | 'auth_required' | 'error';

/** Conta de e-mail conectada. Tokens de acesso NUNCA são gravados aqui (ficam só na memória). */
export interface AccountRecord {
  id: string;
  kind: ProviderKind;
  email: string;
  displayName: string;
  color: string;
  isDefault: boolean;
  status: AccountStatus;
  lastError?: string | undefined;
  lastSyncAt?: number;
  /** Servidores (IMAP/POP3 e SMTP). A senha NUNCA é gravada aqui: fica só no cofre do sistema (app de computador). */
  servers?: MailServers;
  /** Cursor opaco de sincronização incremental do provedor. */
  syncCursor?: string | null;
  /** Assinatura desta conta: id, '' = nenhuma, ausente = a assinatura padrão. */
  signatureId?: string;
  createdAt: number;
}

export interface ServerSettings {
  host: string;
  port: number;
  security: 'tls' | 'starttls';
  username: string;
}

export interface MailServers {
  incoming: ServerSettings & { protocol: 'imap' | 'pop3' };
  outgoing: ServerSettings;
  /** A senha de envio é diferente da de entrada (será pedida separadamente). */
  separateOutgoingPassword?: boolean;
}

export interface FolderRecord {
  key: string; // `${accountId}:${id}`
  id: string;
  accountId: string;
  name: string;
  role: FolderRole;
  unreadCount?: number;
}

export interface MessageRecord extends MessageSummary {
  key: string; // `${accountId}:${id}`
  /** Papéis padronizados das pastas em que a mensagem está (para a caixa unificada). */
  roles: FolderRole[];
}

/** E-mail com envio programado (fica só neste computador até sair). */
export interface ScheduledRecord {
  id: string;
  accountId: string;
  /** Quando enviar (ms desde a época Unix). */
  sendAt: number;
  createdAt: number;
  status: 'pendente' | 'erro';
  attempts: number;
  lastTryAt?: number;
  lastError?: string;
  /** Para a lista: assunto e destinatários. */
  subject: string;
  toLabel: string;
  /** A mensagem pronta (o MIME é montado na hora do envio, com a data certa). */
  message: OutgoingMessage;
  recipients: string[];
  threadId?: string;
}

/** Assinatura de e-mail. */
export interface SignatureRecord {
  id: string;
  name: string;
  /** Como foi criada: editor (texto formatado e imagens), HTML colado ou texto simples. */
  kind: 'editor' | 'html' | 'texto';
  /** O que o usuário escreveu (HTML do editor, HTML colado ou texto). */
  content: string;
  /** Usada quando a conta não tem uma assinatura própria escolhida. */
  isDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Contato salvo neste computador. */
export interface ContactRecord {
  /** E-mail em minúsculas (um contato por endereço). */
  id: string;
  email: string;
  name: string;
  phone?: string;
  company?: string;
  notes?: string;
  favorite?: boolean;
  source: 'manual' | 'mensagens' | 'vcard' | 'csv';
  createdAt: number;
  updatedAt: number;
}

/** Grupo de contatos: um nome e uma lista de e-mails, para escrever a todos de uma vez. */
export interface ContactGroupRecord {
  id: string;
  name: string;
  /** E-mails em minúsculas, sem repetição. */
  emails: string[];
  createdAt: number;
  updatedAt: number;
}

/** E-mail começado e ainda não enviado (salvo sozinho, só neste computador). Anexos não são guardados. */
export interface LocalDraftRecord {
  id: string;
  accountId: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  /** Corpo em HTML do editor (sem a assinatura). */
  body: string;
  page: 'livre' | 'a4-retrato' | 'a4-paisagem';
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  createdAt: number;
  updatedAt: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export interface AppSettings {
  id: 'app';
  theme: ThemePreference;
  density: Density;
  /** Intervalo de verificação de novos e-mails, em minutos (padrão 3). */
  syncIntervalMinutes: number;
  notificationsEnabled: boolean;
  /** Som de vento ao enviar um e-mail. */
  sendSound: boolean;
  blockRemoteImages: boolean;
  /** Assistente de escrita: desativado, IA embutida do navegador ou Ollama no computador. */
  aiProvider: AiProvider;
  ollamaUrl: string;
  ollamaModel: string;
  /** Quando a apresentação inicial foi concluída (0 = ainda não vista). */
  onboardingCompletedAt: number;
  /** Backup automático na pasta escolhida em Configurações → Diretórios. */
  autoBackup: 'off' | 'daily' | 'weekly';
  lastAutoBackupAt: number;
  /** ID do cliente OAuth do Google (público, não é senha). Vazio = usa o do build. */
  googleClientId: string;
  /** Última versão do app cujas novidades o usuário já viu ('' = nenhuma). */
  lastSeenVersion: string;
  updatedAt: number;
}

export type AiProvider = 'off' | 'browser' | 'ollama';

export type AvatarType = 'initials' | 'icon' | 'photo';

/** Perfil local de quem usa o app neste navegador. */
export interface ProfileRecord {
  id: 'me';
  name: string;
  /** Texto opcional exibido abaixo do nome (cargo, escritório…). */
  subtitle: string;
  avatarType: AvatarType;
  iconName: string;
  avatarColor: string;
  /** Foto já reduzida para no máximo 256×256 px. */
  photo?: Blob;
  updatedAt: number;
}

/** Referências a pastas do computador escolhidas pelo usuário (File System Access API). */
export interface FolderHandleRecord {
  /** backup = backups do app; arquivos = anexos baixados e documentos gerados. */
  id: 'backup' | 'arquivos';
  name: string;
  handle: FileSystemDirectoryHandle;
  savedAt: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  theme: 'system',
  density: 'comfortable',
  syncIntervalMinutes: DEFAULT_SYNC_INTERVAL_MINUTES,
  notificationsEnabled: false,
  sendSound: true,
  blockRemoteImages: true,
  aiProvider: 'off',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: '',
  onboardingCompletedAt: 0,
  lastSeenVersion: '',
  googleClientId: '',
  autoBackup: 'daily',
  lastAutoBackupAt: 0,
  updatedAt: 0,
};

export const DEFAULT_PROFILE: ProfileRecord = {
  id: 'me',
  name: '',
  subtitle: '',
  avatarType: 'initials',
  iconName: 'user',
  avatarColor: '#374D29',
  updatedAt: 0,
};

export class MaranduDB extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>;
  accounts!: EntityTable<AccountRecord, 'id'>;
  folders!: EntityTable<FolderRecord, 'key'>;
  messages!: EntityTable<MessageRecord, 'key'>;
  profile!: EntityTable<ProfileRecord, 'id'>;
  folderHandles!: EntityTable<FolderHandleRecord, 'id'>;
  contacts!: EntityTable<ContactRecord, 'id'>;
  contactGroups!: EntityTable<ContactGroupRecord, 'id'>;
  localDrafts!: EntityTable<LocalDraftRecord, 'id'>;
  signatures!: EntityTable<SignatureRecord, 'id'>;
  scheduled!: EntityTable<ScheduledRecord, 'id'>;
  styleProfiles!: EntityTable<StyleProfile, 'id'>;
  receipts!: EntityTable<ReceiptRecord, 'messageId'>;
  receiptScans!: EntityTable<{ key: string; at: number }, 'key'>;
  receiptAnswers!: EntityTable<{ key: string; sent: boolean; at: number }, 'key'>;

  constructor(name = 'marandu-mail') {
    super(name);
    this.version(1).stores({
      settings: 'id',
      accounts: 'id, kind, email',
      folders: 'key, accountId, role',
      messages: 'key, accountId, receivedAt, *roles, [accountId+receivedAt]',
      profile: 'id',
      folderHandles: 'id',
    });
    this.version(2).stores({ contacts: 'id, name, updatedAt', signatures: 'id, name' });
    this.version(3).stores({ scheduled: 'id, sendAt, accountId', styleProfiles: 'id' });
    this.version(4).stores({
      receipts: 'messageId, sentAt, accountId',
      receiptScans: 'key',
      receiptAnswers: 'key',
    });
    this.version(5).stores({ contactGroups: 'id, name, updatedAt', localDrafts: 'id, updatedAt' });
  }
}

export const db = new MaranduDB();
