import type { MessageDetail } from '@marandu/email-core';
import { sanitizeIncomingHtml } from '@marandu/email-html';
import { Badge, Button } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ArrowLeft,
  Download,
  Forward,
  ImageOff,
  LoaderCircle,
  MailOpen,
  Printer,
  Paperclip,
  Reply,
  ReplyAll,
  ShieldAlert,
  Star,
  Trash2,
  MailCheck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { resolveAdapter } from '../lib/adapters';
import { answerReceipt, sendReadReceipt } from '../lib/read-receipts';
import { db, type MessageRecord } from '../lib/db';
import { saveGeneratedFile } from '../lib/folders';
import { moveTo, setStarred, setUnread } from '../lib/message-actions';
import { MoveToFolder } from '../components/MoveToFolder';
import { ContactDialog } from '../components/ContactForm';
import { useSync } from '../lib/sync-context';
import { printWithContacts } from '../lib/print-message';
import { useSettings } from '../lib/settings';
import { formatAddress } from '../providers/addresses';
import { isLocalSent } from '../lib/local-sent';

/** Salva o remetente nos contatos (ou mostra que já está salvo). */
/** Pedido de confirmação de leitura: pergunta uma vez; só envia se o usuário aceitar. */
function ReadReceiptAsk({
  msgKey,
  detail,
  account,
}: {
  msgKey: string;
  detail: MessageDetail;
  account: { id: string; email: string; displayName?: string };
}) {
  const answer = useLiveQuery(() => db.receiptAnswers.get(msgKey), [msgKey]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!detail.readReceiptTo) return null;
  if (detail.from.address.toLowerCase() === account.email.toLowerCase()) return null;
  if (answer)
    return (
      <p className="text-xs text-muted-foreground">
        {answer.sent
          ? 'Confirmação de leitura enviada.'
          : 'Você não enviou a confirmação de leitura.'}
      </p>
    );
  return (
    <div
      role="region"
      aria-label="Pedido de confirmação de leitura"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm"
    >
      <MailCheck className="size-4 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        Quem enviou pediu uma confirmação de leitura. Enviar o aviso de que você abriu esta
        mensagem?
      </span>
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await sendReadReceipt(detail, account);
            await answerReceipt(msgKey, true);
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Não foi possível enviar.');
          } finally {
            setBusy(false);
          }
        }}
      >
        Enviar confirmação
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => void answerReceipt(msgKey, false)}
      >
        Não enviar
      </Button>
      {err && <span className="w-full text-xs text-destructive">{err}</span>}
    </div>
  );
}

function SaveContactButton({ name, email }: { name: string; email: string }) {
  const saved = useLiveQuery(() => db.contacts.get(email.toLowerCase()), [email]);
  const [open, setOpen] = useState(false);
  if (!email) return null;
  return saved ? (
    <span className="ml-2 text-xs text-muted-foreground">· nos contatos</span>
  ) : (
    <>
      <button
        type="button"
        className="ml-2 text-xs font-medium text-primary underline-offset-2 hover:underline"
        onClick={() => setOpen(true)}
      >
        + Salvar contato
      </button>
      {open && <ContactDialog prefill={{ email, name }} onClose={() => setOpen(false)} />}
    </>
  );
}

const full = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' });

function sizeLabel(n: number) {
  return n > 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** Mostra o HTML já sanitizado num iframe sem scripts, isolado do app. */
function MailFrame({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html{overflow-x:auto}body{margin:0;padding:24px 32px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1d1d1f;overflow-wrap:anywhere;word-break:normal}@media (max-width:640px){body{padding:16px}}img{max-width:100%;height:auto}table{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>${html}</body></html>`;
  return (
    <iframe
      ref={ref}
      title="Conteúdo da mensagem"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      srcDoc={doc}
      className="w-full rounded-lg border border-border bg-white"
      style={{ height }}
      onLoad={() => {
        const b = ref.current?.contentDocument?.documentElement;
        if (b) setHeight(Math.min(Math.max(b.scrollHeight + 8, 120), 20000));
      }}
    />
  );
}

function textToSafeHtml(text: string) {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<pre style="font-family:inherit">${esc}</pre>`;
}

export function MessagePage() {
  const { key = '' } = useParams();
  const navigate = useNavigate();
  const { blockRemoteImages } = useSettings();
  const summary = useLiveQuery(() => db.messages.get(key), [key]);
  const { checkNow } = useSync();
  const account = useLiveQuery(
    () => (summary ? db.accounts.get(summary.accountId) : undefined),
    [summary?.accountId],
  );
  const [detail, setDetail] = useState<MessageDetail | null>(null);
  const [inline, setInline] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [showImages, setShowImages] = useState(false);
  const [busy, setBusy] = useState(false);

  const accountId = summary?.accountId;
  const localNote = isLocalSent(summary?.id)
    ? 'E-mail enviado agora há pouco. O texto completo aparece aqui assim que o servidor terminar de colocá-lo em Enviados (em instantes).'
    : null;
  const messageId = summary?.id;
  useEffect(() => {
    if (!accountId || !messageId) return;
    if (isLocalSent(messageId)) return;
    const adapter = resolveAdapter({ id: accountId });
    if (!adapter) return;
    let alive = true;
    const urls: string[] = [];
    adapter
      .getMessage(messageId)
      .then(async (d) => {
        if (!alive) return;
        setDetail(d);
        setError(null);
        const map: Record<string, string> = {};
        for (const a of d.attachments.filter((x) => x.inline && x.contentId).slice(0, 20)) {
          try {
            const bytes = await adapter.getAttachment(d.id, a.id);
            const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: a.mimeType }));
            urls.push(url);
            map[a.contentId as string] = url;
          } catch {
            /* imagem embutida indisponível */
          }
        }
        if (alive) setInline(map);
      })
      .catch(
        (e: unknown) =>
          alive && setError(e instanceof Error ? e.message : 'Não foi possível abrir a mensagem.'),
      );
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [accountId, messageId]);

  // Ao abrir, marca como lida (no provedor e aqui).
  const markedRef = useRef(false);
  useEffect(() => {
    if (
      !summary ||
      !summary.unread ||
      markedRef.current ||
      !resolveAdapter({ id: summary.accountId })
    )
      return;
    markedRef.current = true;
    void setUnread(summary, false).catch(() => undefined);
  }, [summary]);

  const body = useMemo(() => {
    if (!detail) return null;
    if (detail.body.html) {
      return sanitizeIncomingHtml(detail.body.html, {
        allowRemoteImages: showImages || !blockRemoteImages,
        inlineImages: inline,
      });
    }
    return { html: textToSafeHtml(detail.body.text ?? ''), blockedRemoteImages: 0 };
  }, [detail, showImages, blockRemoteImages, inline]);

  if (summary === undefined) {
    return (
      <p className="p-6 text-sm text-muted-foreground">Mensagem não encontrada neste aparelho.</p>
    );
  }
  const m: MessageRecord = summary;
  const connected = !!resolveAdapter({ id: m.accountId });

  const act = (fn: () => Promise<void>, back = false) => {
    setBusy(true);
    setError(null);
    fn()
      .then(() => back && navigate(-1))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Não deu certo.'))
      .finally(() => setBusy(false));
  };

  const download = async (attId: string, filename: string, mimeType: string) => {
    const adapter = resolveAdapter({ id: m.accountId });
    if (!adapter) return;
    const bytes = await adapter.getAttachment(m.id, attId);
    await saveGeneratedFile(
      filename,
      new Blob([bytes as BlobPart], { type: mimeType }),
      'arquivos',
    );
  };

  return (
    <article className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft /> Voltar
        </Button>
        <div className="ml-auto flex flex-wrap gap-1">
          <Button size="sm" asChild>
            <Link to={`/escrever?responder=${encodeURIComponent(m.key)}`}>
              <Reply /> Responder
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to={`/escrever?responder=${encodeURIComponent(m.key)}&todos=1`}>
              <ReplyAll /> Responder a todos
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to={`/escrever?encaminhar=${encodeURIComponent(m.key)}`}>
              <Forward /> Encaminhar
            </Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!detail || !body}
            title="Imprimir ou salvar como PDF"
            onClick={() =>
              detail &&
              body &&
              void printWithContacts({
                subject: m.subject,
                from: m.from,
                to: detail.to,
                cc: detail.cc,
                date: m.receivedAt,
                attachments: detail.attachments.filter((a) => !a.inline).map((a) => a.filename),
                bodyHtml: body.html,
              })
            }
          >
            <Printer /> Imprimir
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !connected}
          onClick={() => act(() => moveTo(m, 'archive'), true)}
        >
          <Archive /> Arquivar
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !connected}
          onClick={() => act(() => moveTo(m, 'trash'), true)}
        >
          <Trash2 /> Excluir
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !connected}
          onClick={() => act(() => moveTo(m, 'spam'), true)}
        >
          <ShieldAlert /> Spam
        </Button>
        <MoveToFolder
          message={m}
          disabled={busy || !connected}
          onMoved={() => {
            void checkNow();
            navigate(-1);
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !connected}
          onClick={() => act(() => setUnread(m, true), true)}
        >
          <MailOpen /> Marcar como não lida
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !connected}
          aria-pressed={m.starred}
          onClick={() => act(() => setStarred(m, !m.starred))}
        >
          <Star className={m.starred ? 'fill-amber-400 text-amber-500' : ''} />{' '}
          {m.starred ? 'Tirar dos favoritos' : 'Favoritar'}
        </Button>
      </div>

      <header className="space-y-1">
        <h1 className="text-xl font-semibold break-words">{m.subject || '(sem assunto)'}</h1>
        <p className="text-sm">
          <strong>{m.from.name || m.from.address}</strong>
          {m.from.name && <span className="text-muted-foreground"> &lt;{m.from.address}&gt;</span>}
          <SaveContactButton name={m.from.name ?? ''} email={m.from.address} />
        </p>
        <p className="text-xs text-muted-foreground">
          Para: {m.to.map(formatAddress).join(', ') || '—'}
          {m.cc.length > 0 && <> · Cc: {m.cc.map(formatAddress).join(', ')}</>}
        </p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {full.format(new Date(m.receivedAt))}
          {account && (
            <Badge variant="outline">
              <span
                className="mr-1 inline-block size-2 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              {account.email}
            </Badge>
          )}
        </p>
      </header>
      {detail && account && (
        <ReadReceiptAsk
          msgKey={key}
          detail={detail}
          account={{
            id: account.id,
            email: account.email,
            ...(account.displayName ? { displayName: account.displayName } : {}),
          }}
        />
      )}

      {(error ?? localNote) && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error ?? localNote}
        </p>
      )}
      {!connected && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Para ver o conteúdo completo, entre de novo na conta (aviso no topo da tela). Prévia:{' '}
          {m.snippet}
        </p>
      )}

      {body && body.blockedRemoteImages > 0 && !showImages && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <ImageOff className="size-4" aria-hidden />
          <span className="flex-1">
            {body.blockedRemoteImages} imagem(ns) externa(s) bloqueada(s) para proteger sua
            privacidade.
          </span>
          <Button size="sm" variant="outline" onClick={() => setShowImages(true)}>
            Mostrar imagens
          </Button>
        </div>
      )}

      {connected && !detail && !error && !localNote && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> Abrindo a mensagem…
        </p>
      )}
      {body && <MailFrame html={body.html} />}

      {detail && detail.attachments.some((a) => !a.inline) && (
        <section aria-label="Anexos" className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Paperclip className="size-4" /> Anexos
          </h2>
          <ul className="flex flex-wrap gap-2">
            {detail.attachments
              .filter((a) => !a.inline)
              .map((a) => (
                <li key={a.id}>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void download(a.id, a.filename, a.mimeType).catch((e: unknown) =>
                        setError(e instanceof Error ? e.message : 'Falha ao baixar.'),
                      )
                    }
                  >
                    <Download /> {a.filename}{' '}
                    <span className="text-muted-foreground">({sizeLabel(a.size)})</span>
                  </Button>
                </li>
              ))}
          </ul>
        </section>
      )}
    </article>
  );
}
