import { Badge, Button, cn } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Folder, Paperclip, Printer, Star, Users } from 'lucide-react';
import { useState } from 'react';
import { printStoredMessage } from '../lib/print-message';
import { Link, useParams } from 'react-router';
import { db } from '../lib/db';
import { findMailbox, type MailboxDef } from '../lib/mailboxes';
import { useSettings } from '../lib/settings';
import { NotFoundPage } from './NotFoundPage';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toDateString() === new Date().toDateString() ? timeFmt.format(d) : dateFmt.format(d);
}

export function MailboxPage() {
  const { pasta, conta, pastaId } = useParams();
  const folder = useLiveQuery(
    () => (conta && pastaId ? db.folders.get(`${conta}:${pastaId}`) : undefined),
    [conta, pastaId],
  );
  // Pasta de uma conta (ex.: marcador do Gmail) ou caixa padrão unificada.
  const mailbox: MailboxDef | undefined =
    conta && pastaId
      ? {
          slug: pastaId,
          role: 'custom',
          label: folder?.name ?? pastaId,
          icon: Folder,
          emptyText: 'Nenhuma mensagem nesta pasta.',
        }
      : findMailbox(pasta);
  const { density, blockRemoteImages } = useSettings();
  const [printing, setPrinting] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const messages = useLiveQuery(
    async () =>
      conta && pastaId
        ? (
            await db.messages
              .where('accountId')
              .equals(conta)
              .filter((m) => m.folderIds.includes(pastaId))
              .sortBy('receivedAt')
          )
            .reverse()
            .slice(0, 500)
        : mailbox
          ? (await db.messages.where('roles').equals(mailbox.role).sortBy('receivedAt'))
              .reverse()
              .slice(0, 500)
          : [],
    [mailbox?.role, conta, pastaId],
    [],
  );
  if (!mailbox) return <NotFoundPage />;
  const colorOf = new Map(accounts.map((a) => [a.id, a]));

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <mailbox.icon className="size-5 text-primary" aria-hidden />
        <h1 className="text-xl font-semibold">{mailbox.label}</h1>
        {messages.length > 0 && <Badge variant="secondary">{messages.length}</Badge>}
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <Users className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-semibold">Nenhuma conta conectada</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Conecte o seu e-mail para ver as mensagens aqui. Todas as contas aparecem juntas nesta
            caixa.
          </p>
          <Button asChild className="mt-5">
            <Link to="/contas">Conectar minha conta</Link>
          </Button>
        </div>
      ) : messages.length === 0 ? (
        <p className="rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
          {mailbox.emptyText}
        </p>
      ) : (
        <>
          {printError && (
            <p
              role="alert"
              className="mb-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {printError}
            </p>
          )}
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {messages.map((m) => {
              const acc = colorOf.get(m.accountId);
              return (
                <li key={m.key} className="group relative">
                  <Link
                    to={`/mensagem/${encodeURIComponent(m.key)}`}
                    className={cn(
                      'flex items-start gap-3 px-4 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
                      density === 'compact' ? 'py-1.5' : 'py-3',
                      m.unread && 'bg-primary/5',
                    )}
                  >
                    <span
                      className="mt-1.5 size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: acc?.color ?? '#999' }}
                      title={acc?.email}
                      aria-label={`Conta: ${acc?.email ?? 'desconhecida'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className={cn('truncate text-sm', m.unread && 'font-semibold')}>
                          {m.from.name || m.from.address}
                        </span>
                        {m.unread && <span className="sr-only">(não lida)</span>}
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {formatDate(m.receivedAt)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          'truncate text-sm',
                          m.unread ? 'font-medium' : 'text-foreground/80',
                        )}
                      >
                        {m.subject || '(sem assunto)'}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{m.snippet}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5 text-muted-foreground">
                      {m.starred && (
                        <Star
                          className="size-4 fill-amber-400 text-amber-500"
                          aria-label="Favorita"
                        />
                      )}
                      {m.hasAttachments && <Paperclip className="size-4" aria-label="Com anexo" />}
                    </div>
                  </Link>
                  <button
                    type="button"
                    title="Imprimir ou salvar como PDF"
                    aria-label={`Imprimir: ${m.subject || '(sem assunto)'}`}
                    disabled={printing === m.key}
                    onClick={() => {
                      setPrinting(m.key);
                      setPrintError(null);
                      printStoredMessage(m, !blockRemoteImages)
                        .catch((e: unknown) =>
                          setPrintError(
                            e instanceof Error ? e.message : 'Não foi possível imprimir.',
                          ),
                        )
                        .finally(() => setPrinting(null));
                    }}
                    className="absolute right-3 bottom-2 inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground shadow-sm transition-opacity hover:text-foreground focus-visible:opacity-100 disabled:opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Printer className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
