import { Badge, Button, cn } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { FilePen, Folder, Paperclip, Printer, Star, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { printStoredMessage } from '../lib/print-message';
import { MoveToFolder } from '../components/MoveToFolder';
import { useSync } from '../lib/sync-context';
import { openFolderView } from '../lib/open-folders';
import { Link, useNavigate, useParams } from 'react-router';
import { db, type AccountRecord, type MessageRecord } from '../lib/db';
import { deleteLocalDraft, draftSnippet } from '../lib/local-drafts';
import { findMailbox, type MailboxDef } from '../lib/mailboxes';
import { useSettings } from '../lib/settings';
import { NotFoundPage } from './NotFoundPage';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toDateString() === new Date().toDateString() ? timeFmt.format(d) : dateFmt.format(d);
}

const sentFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });

/** Enviados: tabela com conta que enviou, data, assunto e destinatário (nome dos Contatos). */
function SentTable({
  messages,
  accounts,
  printing,
  onPrint,
  onMoved,
}: {
  messages: MessageRecord[];
  accounts: Map<string, AccountRecord>;
  printing: string | null;
  onPrint: (m: MessageRecord) => void;
  onMoved: () => void;
}) {
  const navigate = useNavigate();
  const emails = [...new Set(messages.flatMap((m) => m.to.map((a) => a.address.toLowerCase())))];
  const names = useLiveQuery(
    async () => {
      const list = await db.contacts.bulkGet(emails);
      return new Map(list.filter(Boolean).map((c) => [c!.id, c!.name]));
    },
    [emails.join('|')],
    new Map<string, string>(),
  );
  const who = (a: { name?: string; address: string }) =>
    names.get(a.address.toLowerCase()) || a.name || a.address;
  const th =
    'px-3 py-2 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase';
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">E-mails enviados</caption>
        <thead className="hidden border-b border-border bg-muted/40 md:table-header-group">
          <tr>
            <th scope="col" className={cn(th, 'w-[22%]')}>
              Enviado de
            </th>
            <th scope="col" className={cn(th, 'w-[17%]')}>
              Data
            </th>
            <th scope="col" className={th}>
              Assunto
            </th>
            <th scope="col" className={cn(th, 'w-[26%]')}>
              Destinatário
            </th>
            <th scope="col" className={cn(th, 'w-24')}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {messages.map((m) => {
            const acc = accounts.get(m.accountId);
            const open = () => navigate(`/mensagem/${encodeURIComponent(m.key)}`);
            const to = m.to.length ? m.to : m.cc;
            return (
              <tr
                key={m.key}
                className="grid cursor-pointer grid-cols-[1fr_auto] gap-x-2 px-3 py-2 hover:bg-accent md:table-row md:px-0 md:py-0"
                onClick={open}
              >
                <td className="col-span-2 truncate text-xs text-muted-foreground md:px-3 md:py-2.5 md:text-sm md:text-foreground">
                  <span className="md:hidden">De: </span>
                  <span
                    className="mr-1.5 inline-block size-2 rounded-full align-middle"
                    style={{ backgroundColor: acc?.color ?? '#999' }}
                    aria-hidden
                  />
                  {m.from.address || acc?.email}
                </td>
                <td className="order-3 text-xs whitespace-nowrap text-muted-foreground md:px-3 md:py-2.5 md:text-sm">
                  {sentFmt.format(m.receivedAt)}
                  <span className="hidden text-xs lg:inline">
                    , {weekdayFmt.format(m.receivedAt)}
                  </span>
                </td>
                <td className="col-span-2 md:px-3 md:py-2.5">
                  <Link
                    to={`/mensagem/${encodeURIComponent(m.key)}`}
                    className="block truncate font-medium hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {m.subject || '(sem assunto)'}
                  </Link>
                </td>
                <td
                  className="order-2 truncate md:px-3 md:py-2.5"
                  title={to.map((a) => a.address).join(', ')}
                >
                  <span className="text-xs text-muted-foreground md:hidden">Para: </span>
                  {to.length ? to.map(who).join(', ') : '—'}
                </td>
                <td
                  className="order-4 flex justify-end gap-1 md:table-cell md:px-2 md:py-1.5 md:text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoveToFolder message={m} iconOnly onMoved={onMoved} />{' '}
                  <button
                    type="button"
                    title="Imprimir ou salvar como PDF"
                    aria-label={`Imprimir: ${m.subject || '(sem assunto)'}`}
                    disabled={printing === m.key}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPrint(m);
                    }}
                    className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-60"
                  >
                    <Printer className="size-4" aria-hidden />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** E-mails mostrados por vez na lista. */
const PAGE = 200;

export function MailboxPage() {
  const { checkNow } = useSync();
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
  // Quantos mostrar (a lista cresce com "Mostrar mais antigos"; o resto já está no computador).
  const [limit, setLimit] = useState(PAGE);
  const [listKey, setListKey] = useState(`${pasta}|${conta}|${pastaId}`);
  if (listKey !== `${pasta}|${conta}|${pastaId}`) {
    setListKey(`${pasta}|${conta}|${pastaId}`);
    setLimit(PAGE);
  }
  const all = useLiveQuery(
    async () =>
      conta && pastaId
        ? (
            await db.messages
              .where('accountId')
              .equals(conta)
              .filter((m) => m.folderIds.includes(pastaId))
              .sortBy('receivedAt')
          ).reverse()
        : mailbox
          ? (await db.messages.where('roles').equals(mailbox.role).sortBy('receivedAt')).reverse()
          : [],
    [mailbox?.role, conta, pastaId],
    [],
  );
  const messages = all.slice(0, limit);
  // Pasta aberta na tela: entra na sincronização (a Caixa de entrada sempre entra).
  const openRole = conta && pastaId ? null : mailbox?.role;
  useEffect(() => {
    if (conta && pastaId) return openFolderView({ accountId: conta, folderId: pastaId });
    if (openRole && openRole !== 'inbox') return openFolderView({ role: openRole });
    return undefined;
  }, [conta, pastaId, openRole]);
  const isDrafts = mailbox?.role === 'drafts' && !conta;
  const localDrafts = useLiveQuery(
    async () => (isDrafts ? (await db.localDrafts.orderBy('updatedAt').toArray()).reverse() : []),
    [isDrafts],
    [],
  );
  if (!mailbox) return <NotFoundPage />;
  const colorOf = new Map(accounts.map((a) => [a.id, a]));

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <mailbox.icon className="size-5 text-primary" aria-hidden />
        <h1 className="text-xl font-semibold">{mailbox.label}</h1>
        {messages.length + localDrafts.length > 0 && (
          <Badge variant="secondary">{all.length + localDrafts.length}</Badge>
        )}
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
      ) : (
        localDrafts.length > 0 && (
          <section aria-label="Rascunhos neste computador" className="mb-4">
            <p className="mb-2 text-xs text-muted-foreground">
              E-mails começados e ainda não enviados. Ficam salvos neste computador (anexos não são
              guardados).
            </p>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {localDrafts.map((d) => {
                const acc = colorOf.get(d.accountId);
                return (
                  <li key={d.id} className="relative">
                    <Link
                      to={`/escrever?rascunho=${encodeURIComponent(d.id)}`}
                      className={cn(
                        'flex items-start gap-3 px-4 pr-14 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
                        density === 'compact' ? 'py-1.5' : 'py-3',
                      )}
                    >
                      <FilePen className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="truncate text-sm">
                            <span className="text-destructive">Rascunho</span>
                            {d.to ? ` · Para: ${d.to}` : ''}
                          </span>
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                            {formatDate(d.updatedAt)}
                          </span>
                        </div>
                        <p className="truncate text-sm text-foreground/80">
                          {d.subject || '(sem assunto)'}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {draftSnippet(d) || acc?.email}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      title="Descartar rascunho"
                      aria-label={`Descartar rascunho: ${d.subject || '(sem assunto)'}`}
                      onClick={() => void deleteLocalDraft(d.id)}
                      className="absolute top-1/2 right-3 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )
      )}
      {accounts.length === 0 ? null : messages.length === 0 &&
        localDrafts.length > 0 ? null : messages.length === 0 ? (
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
          {mailbox.role === 'sent' ? (
            <SentTable
              onMoved={() => void checkNow()}
              messages={messages}
              accounts={colorOf}
              printing={printing}
              onPrint={(m) => {
                setPrinting(m.key);
                setPrintError(null);
                printStoredMessage(m, !blockRemoteImages)
                  .catch((e: unknown) =>
                    setPrintError(e instanceof Error ? e.message : 'Não foi possível imprimir.'),
                  )
                  .finally(() => setPrinting(null));
              }}
            />
          ) : (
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
                        {m.hasAttachments && (
                          <Paperclip className="size-4" aria-label="Com anexo" />
                        )}
                      </div>
                    </Link>
                    <div className="absolute right-12 bottom-2 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <MoveToFolder message={m} iconOnly onMoved={() => void checkNow()} />
                    </div>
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
          )}
          {all.length > messages.length && (
            <div className="flex justify-center py-2">
              <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
                Mostrar mais antigos ({all.length - messages.length} restantes)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
