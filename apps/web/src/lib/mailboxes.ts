import type { FolderRole } from '@marandu/email-core';
import {
  Archive,
  FileText,
  Inbox,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  type LucideIcon,
} from 'lucide-react';

export interface MailboxDef {
  slug: string;
  role: FolderRole;
  label: string;
  icon: LucideIcon;
  emptyText: string;
}

/** Pastas padrão exibidas no menu lateral. "Entrada" reúne as caixas de todas as contas (caixa unificada). */
export const MAILBOXES: MailboxDef[] = [
  {
    slug: 'entrada',
    role: 'inbox',
    label: 'Entrada (todas as contas)',
    icon: Inbox,
    emptyText: 'Nenhuma mensagem na caixa de entrada.',
  },
  {
    slug: 'favoritos',
    role: 'starred',
    label: 'Favoritos',
    icon: Star,
    emptyText: 'Nenhuma mensagem marcada como favorita.',
  },
  {
    slug: 'enviados',
    role: 'sent',
    label: 'Enviados',
    icon: Send,
    emptyText: 'Nenhuma mensagem enviada.',
  },
  {
    slug: 'rascunhos',
    role: 'drafts',
    label: 'Rascunhos',
    icon: FileText,
    emptyText: 'Nenhum rascunho.',
  },
  {
    slug: 'arquivados',
    role: 'archive',
    label: 'Arquivados',
    icon: Archive,
    emptyText: 'Nenhuma mensagem arquivada.',
  },
  {
    slug: 'spam',
    role: 'spam',
    label: 'Spam',
    icon: ShieldAlert,
    emptyText: 'Nenhuma mensagem marcada como spam.',
  },
  {
    slug: 'lixeira',
    role: 'trash',
    label: 'Lixeira',
    icon: Trash2,
    emptyText: 'A lixeira está vazia.',
  },
];

export function findMailbox(slug: string | undefined): MailboxDef | undefined {
  return MAILBOXES.find((m) => m.slug === slug);
}
