import type { EmailAddress, MessageDetail } from '@marandu/email-core';
import { Button, Input, Label } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  CalendarClock,
  LoaderCircle,
  MailCheck,
  Paperclip,
  Printer,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { resolveAdapter } from '../lib/adapters';
import { db } from '../lib/db';
import { addLocalSent, requestSyncAfterSend } from '../lib/local-sent';
import { formatAddress, parseRecipientsInput } from '../providers/addresses';
import { RecipientInput } from '../components/RecipientInput';
import { RichEditor } from '../components/RichEditor';
import { EditorProfileBar } from '../components/EditorProfileBar';
import type { PageLayout } from '../components/editor-format';
import { SignaturePreview } from '../components/SignatureSettings';
import { saveContact } from '../lib/contacts';
import { deleteLocalDraft, saveLocalDraft } from '../lib/local-drafts';
import { signatureFor, signatureHtml, withSignature } from '../lib/signatures';
import { activeStyles } from '../lib/style-profiles';
import { trackSent } from '../lib/read-receipts';
import { playSentSound } from '../lib/sounds';
import { UnsavedRecipients } from '../components/UnsavedRecipients';
import { htmlToPlainText, textToEditorHtml, toEmailHtml } from '../lib/email-out';
import {
  buildMime,
  newMessageId,
  type OutgoingAttachment,
  type OutgoingMessage,
} from '../providers/mime';
import { sanitizeIncomingHtml } from '@marandu/email-html';
import { printWithContacts } from '../lib/print-message';
import { nowMs, quickTimes, scheduleMessage, toLocalInput, whenFmt } from '../lib/scheduled';

const MAX_ATTACHMENTS_BYTES = 24 * 1024 * 1024; // limite do Gmail: 25 MB por mensagem
const quoteDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function prefixed(subject: string, prefix: 'Re:' | 'Enc:') {
  const s = subject.trim();
  const re = prefix === 'Re:' ? /^(re|res):/i : /^(fw|fwd|enc|encaminhada):/i;
  return re.test(s) ? s : `${prefix} ${s}`;
}

function quoted(d: MessageDetail, forward: boolean): string {
  const text =
    d.body.text ??
    (d.body.html ?? '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  const head = forward
    ? [
        '---------- Mensagem encaminhada ----------',
        `De: ${formatAddress(d.from)}`,
        `Data: ${quoteDate.format(new Date(d.receivedAt))}`,
        `Assunto: ${d.subject}`,
        `Para: ${d.to.map(formatAddress).join(', ')}`,
        '',
      ].join('\n')
    : `Em ${quoteDate.format(new Date(d.receivedAt))}, ${formatAddress(d.from)} escreveu:`;
  // Corpo em HTML do editor: duas linhas em branco para escrever e a mensagem original citada.
  return `<p></p><p></p>${textToEditorHtml(head)}<blockquote>${textToEditorHtml(text)}</blockquote>`;
}

const savedFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

interface Draft {
  accountId: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  /** Corpo em HTML (editor). */
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}

export function ComposePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const replyKey = params.get('responder') ?? params.get('encaminhar');
  const forward = params.has('encaminhar');
  const replyAll = params.get('todos') === '1';
  // Rascunho: o e-mail começado e não enviado fica salvo sozinho em Rascunhos.
  const openDraft = params.get('rascunho');
  const [draftId] = useState(() => openDraft ?? crypto.randomUUID());
  const touched = useRef(false);
  const finished = useRef(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>({
    accountId: '',
    to: params.get('para') ?? '',
    cc: '',
    bcc: params.get('cco') ?? '',
    subject: '',
    body: '',
  });
  const [showCc, setShowCc] = useState(params.has('cco'));
  const signatures = useLiveQuery(() => db.signatures.toArray(), [], []);
  // undefined = a assinatura da conta (ou a padrão); '' = sem assinatura; id = a escolhida.
  const [page, setPage] = useState<PageLayout>('a4-retrato');
  // Vem marcada por padrão; desmarque se não quiser pedir o aviso.
  const [askReceipt, setAskReceipt] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [customWhen, setCustomWhen] = useState('');
  const [sigChoice, setSigChoice] = useState<string | undefined>(undefined);
  // Conteúdo inicial do editor (vazio ou a mensagem citada, ao responder/encaminhar).
  const [seed, setSeed] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  /** Progresso do envio com anexos (0 a 100), ou null quando não está enviando. */
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<{
    kind: 'idle' | 'loading' | 'sending' | 'error' | 'sent';
    text?: string;
  }>({
    kind: replyKey || openDraft ? 'loading' : 'idle',
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (patch: Partial<Draft>) => {
    touched.current = true;
    setDraft((d) => ({ ...d, ...patch }));
  };
  const accountId =
    draft.accountId || accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || '';
  const account = accounts.find((a) => a.id === accountId);
  const connected = !!account && !!resolveAdapter(account);
  const signature =
    sigChoice === undefined
      ? signatureFor(account, signatures)
      : (signatures.find((s) => s.id === sigChoice) ?? null);

  // Abrir um rascunho salvo.
  useEffect(() => {
    if (!openDraft) return;
    let alive = true;
    void db.localDrafts.get(openDraft).then((r) => {
      if (!alive) return;
      if (r) {
        setDraft({
          accountId: r.accountId,
          to: r.to,
          cc: r.cc,
          bcc: r.bcc,
          subject: r.subject,
          body: r.body,
          ...(r.threadId ? { threadId: r.threadId } : {}),
          ...(r.inReplyTo ? { inReplyTo: r.inReplyTo } : {}),
          ...(r.references ? { references: r.references } : {}),
        });
        setSeed(r.body);
        setPage(r.page);
        if (r.cc || r.bcc) setShowCc(true);
        setSavedAt(r.updatedAt);
      }
      setStatus({ kind: 'idle' });
    });
    return () => {
      alive = false;
    };
  }, [openDraft]);

  // Salva o rascunho sozinho, logo depois de cada alteração e ao sair da tela.
  const saveNow = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    saveNow.current = async () => {
      if (!touched.current || finished.current || status.kind === 'loading') return;
      const r = await saveLocalDraft(draftId, {
        accountId,
        to: draft.to,
        cc: draft.cc,
        bcc: draft.bcc,
        subject: draft.subject,
        body: draft.body,
        page,
        ...(draft.threadId ? { threadId: draft.threadId } : {}),
        ...(draft.inReplyTo ? { inReplyTo: draft.inReplyTo } : {}),
        ...(draft.references ? { references: draft.references } : {}),
      });
      setSavedAt(r ? r.updatedAt : null);
    };
  });
  useEffect(() => {
    const t = window.setTimeout(() => void saveNow.current(), 800);
    return () => window.clearTimeout(t);
  }, [draft, page, accountId]);
  useEffect(() => () => void saveNow.current(), []);

  /** Enviado ou programado: o rascunho sai de Rascunhos. */
  const finishDraft = async () => {
    finished.current = true;
    await deleteLocalDraft(draftId);
  };

  // Resposta/encaminhamento: carrega a mensagem original.
  useEffect(() => {
    if (!replyKey) return;
    let alive = true;
    (async () => {
      const original = await db.messages.get(replyKey);
      if (!original) throw new Error('Mensagem original não encontrada neste aparelho.');
      const adapter = resolveAdapter({ id: original.accountId });
      if (!adapter) throw new Error('Entre novamente na conta para responder.');
      const acc = await db.accounts.get(original.accountId);
      const d = await adapter.getMessage(original.id);
      if (!alive) return;
      const me = acc?.email ?? '';
      const notMe = (a: EmailAddress) => a.address.toLowerCase() !== me;
      const replyTo = d.replyTo.length ? d.replyTo : [d.from];
      const sentByMe = !notMe(d.from);
      const to = forward ? [] : sentByMe ? d.to : replyTo;
      const cc =
        forward || !replyAll
          ? []
          : [...d.to, ...d.cc]
              .filter(notMe)
              .filter((a) => !to.some((t) => t.address === a.address));
      setDraft({
        accountId: original.accountId,
        to: to.map(formatAddress).join(', '),
        cc: cc.map(formatAddress).join(', '),
        bcc: '',
        subject: prefixed(d.subject, forward ? 'Enc:' : 'Re:'),
        body: quoted(d, forward),
        ...(d.threadId && !forward ? { threadId: d.threadId } : {}),
        ...(d.internetMessageId && !forward
          ? {
              inReplyTo: d.internetMessageId,
              references: `${d.references ? `${d.references} ` : ''}${d.internetMessageId}`,
            }
          : {}),
      });
      setSeed(quoted(d, forward));
      if (cc.length) setShowCc(true);
      setStatus({ kind: 'idle' });
    })().catch(
      (e: unknown) =>
        alive &&
        setStatus({ kind: 'error', text: e instanceof Error ? e.message : 'Falha ao carregar.' }),
    );
    return () => {
      alive = false;
    };
  }, [replyKey, forward, replyAll]);

  const totalSize = files.reduce((n, f) => n + f.size, 0);

  /** Confere os campos e monta a mensagem. Devolve null (e mostra o erro) se faltar algo. */
  const prepare = async (verb: string) => {
    if (!account) return null;
    const to = parseRecipientsInput(draft.to);
    const cc = parseRecipientsInput(draft.cc);
    const bcc = parseRecipientsInput(draft.bcc);
    const invalid = [...to.invalid, ...cc.invalid, ...bcc.invalid];
    if (invalid.length) {
      setStatus({ kind: 'error', text: `Endereço inválido: ${invalid.join(', ')}` });
      return null;
    }
    if (to.ok.length + cc.ok.length + bcc.ok.length === 0) {
      setStatus({ kind: 'error', text: 'Informe pelo menos um destinatário.' });
      return null;
    }
    if (!draft.subject.trim() && !window.confirm(`${verb} sem assunto?`)) return null;
    if (totalSize > MAX_ATTACHMENTS_BYTES) {
      setStatus({ kind: 'error', text: 'Os anexos passam de 24 MB, o limite do Gmail.' });
      return null;
    }
    const attachments: OutgoingAttachment[] = await Promise.all(
      files.map(async (f) => ({
        filename: f.name,
        mimeType: f.type || 'application/octet-stream',
        data: new Uint8Array(await f.arrayBuffer()),
      })),
    );
    const fullBody = withSignature(draft.body, signature ? signatureHtml(signature) : '');
    const email = toEmailHtml(fullBody, page, await activeStyles());
    const message: OutgoingMessage = {
      from:
        account.displayName && account.displayName !== account.email
          ? { name: account.displayName, address: account.email }
          : { address: account.email },
      to: to.ok,
      cc: cc.ok,
      bcc: bcc.ok,
      subject: draft.subject,
      text: htmlToPlainText(fullBody),
      html: email.html,
      inlineImages: email.inlineImages,
      ...(draft.inReplyTo ? { inReplyTo: draft.inReplyTo } : {}),
      ...(draft.references ? { references: draft.references } : {}),
      messageId: newMessageId(account.email),
      ...(askReceipt ? { requestReadReceipt: true } : {}),
      attachments,
    };
    const all = [...to.ok, ...cc.ok, ...bcc.ok];
    return { message, all, fullBody };
  };

  const send = async () => {
    if (!account) return;
    const adapter = resolveAdapter(account);
    if (!adapter) {
      setStatus({ kind: 'error', text: 'Entre novamente na conta (aviso no topo) para enviar.' });
      return;
    }
    setStatus({
      kind: 'sending',
      text:
        totalSize > 2 * 1024 * 1024
          ? `Enviando com ${files.length} anexo(s) (${(totalSize / 1024 / 1024).toFixed(1).replace('.', ',')} MB). O tempo depende da velocidade de envio da sua internet.`
          : 'Enviando…',
    });
    // Sincroniza já, no clique (e de novo quando o servidor aceitar o e-mail).
    requestSyncAfterSend();
    try {
      const p = await prepare('Enviar');
      if (!p) return;
      const withFiles = files.length > 0;
      if (withFiles) setProgress(0);
      await adapter.send({
        mime: buildMime(p.message),
        from: account.email,
        recipients: p.all.map((a) => a.address),
        ...(draft.threadId ? { threadId: draft.threadId } : {}),
        ...(withFiles
          ? {
              onProgress: (f: number) =>
                setProgress((old) => Math.max(old ?? 0, Math.round(f * 100))),
            }
          : {}),
      });
      if (withFiles) setProgress(100);
      await finishDraft();
      await addLocalSent(db, account.id, p.message);
      await trackSent(account.id, p.message);
      // Quem recebeu vira contato salvo (sem apagar o que você já editou).
      for (const r of p.all)
        await saveContact({ email: r.address, ...(r.name ? { name: r.name } : {}) }).catch(
          () => {},
        );
      void playSentSound();
      setStatus({ kind: 'sent', text: 'Mensagem enviada.' });
      requestSyncAfterSend();
      window.setTimeout(() => navigate('/caixa/entrada'), 1200);
    } catch (e) {
      setProgress(null);
      setStatus({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Não foi possível enviar.',
      });
    } finally {
      setStatus((s) => (s.kind === 'sending' ? { kind: 'idle' } : s));
    }
  };

  const schedule = async (when: Date) => {
    if (!account) return;
    if (!(when.getTime() > nowMs() + 30_000)) {
      setStatus({ kind: 'error', text: 'Escolha uma data e hora no futuro.' });
      return;
    }
    try {
      const p = await prepare('Programar');
      if (!p) return;
      await scheduleMessage({
        accountId: account.id,
        sendAt: when.getTime(),
        subject: draft.subject,
        toLabel: p.all.map((a) => a.name || a.address).join(', '),
        message: p.message,
        recipients: p.all.map((a) => a.address),
        ...(draft.threadId ? { threadId: draft.threadId } : {}),
      });
      await finishDraft();
      setScheduleOpen(false);
      setStatus({ kind: 'sent', text: `Envio programado para ${whenFmt.format(when)}.` });
      window.setTimeout(() => navigate('/programados'), 1200);
    } catch (e) {
      setStatus({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Não foi possível programar.',
      });
    }
  };

  const printDraft = () => {
    if (!account) return;
    const fullBody = withSignature(draft.body, signature ? signatureHtml(signature) : '');
    void printWithContacts({
      subject: draft.subject,
      from: account.displayName
        ? { name: account.displayName, address: account.email }
        : { address: account.email },
      to: parseRecipientsInput(draft.to).ok,
      cc: parseRecipientsInput(draft.cc).ok,
      date: nowMs(),
      attachments: files.map((f) => f.name),
      bodyHtml: sanitizeIncomingHtml(fullBody, { allowRemoteImages: true }).html,
      page,
    });
  };

  if (accounts.length === 0) {
    return (
      <div className="mx-auto max-w-xl p-6 text-center">
        <h1 className="text-xl font-semibold">Escrever</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Conecte uma conta de e-mail para poder enviar mensagens.
        </p>
        <Button asChild className="mt-4">
          <Link to="/contas">Conectar conta</Link>
        </Button>
      </div>
    );
  }

  const busy = status.kind === 'sending' || status.kind === 'loading' || status.kind === 'sent';
  return (
    <form
      className="mx-auto max-w-6xl space-y-3 p-4 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft /> Voltar
        </Button>
        <h1 className="text-xl font-semibold">
          {forward
            ? 'Encaminhar'
            : replyKey
              ? 'Responder'
              : openDraft
                ? 'Rascunho'
                : 'Nova mensagem'}
        </h1>
        {savedAt && (
          <span className="hidden text-xs text-muted-foreground md:inline" aria-live="polite">
            Rascunho salvo às {savedFmt.format(savedAt)}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {(savedAt || openDraft) && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              title="Apagar este rascunho"
              onClick={async () => {
                await finishDraft();
                navigate('/caixa/rascunhos');
              }}
            >
              <Trash2 /> <span className="hidden sm:inline">Descartar</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={printDraft}
            title="Imprimir ou salvar como PDF"
          >
            <Printer /> <span className="hidden sm:inline">Imprimir</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-expanded={scheduleOpen}
            disabled={busy}
            onClick={() => setScheduleOpen((o) => !o)}
            title="Escolher dia e hora para o envio"
          >
            <CalendarClock /> <span className="hidden sm:inline">Programar</span>
          </Button>
          <Button type="submit" size="lg" disabled={busy || !connected}>
            {status.kind === 'sending' ? <LoaderCircle className="animate-spin" /> : <Send />}{' '}
            {status.kind === 'sending' && progress !== null ? `Enviando ${progress}%` : 'Enviar'}
          </Button>
        </div>
      </div>

      {progress !== null && (
        <div className="space-y-1 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">
              {progress >= 100 ? 'E-mail enviado' : 'Enviando o e-mail com anexos…'}
            </span>
            <span className="font-semibold tabular-nums">{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Progresso do envio"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-valuetext={`${progress}%`}
            className="h-3 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {scheduleOpen && (
        <section
          aria-label="Programar envio"
          className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="size-4" aria-hidden /> Programar envio
          </h2>
          <div className="flex flex-wrap gap-2">
            {quickTimes().map((q) => (
              <Button
                key={q.label}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void schedule(q.at)}
              >
                {q.label}
                <span className="text-xs text-muted-foreground">({whenFmt.format(q.at)})</span>
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label htmlFor="quando">Outro dia e hora</Label>
              <Input
                id="quando"
                type="datetime-local"
                min={toLocalInput(new Date())}
                value={customWhen}
                onChange={(e) => setCustomWhen(e.target.value)}
              />
            </div>
            <Button
              type="button"
              disabled={!customWhen}
              onClick={() => void schedule(new Date(customWhen))}
            >
              Programar envio
            </Button>
            <Button type="button" variant="ghost" onClick={() => setScheduleOpen(false)}>
              Cancelar
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            O e-mail fica guardado neste computador e sai sozinho na hora marcada, com o MARANDU
            MAIL aberto. Se o app estiver fechado ou o computador desligado nessa hora, ele sai
            assim que você abrir o app. Veja e altere em <strong>Programados</strong>.
          </p>
        </section>
      )}

      {status.kind === 'loading' && (
        <p className="text-sm text-muted-foreground">Carregando a mensagem original…</p>
      )}
      {status.text && (
        <p
          role={status.kind === 'error' ? 'alert' : 'status'}
          className={
            status.kind === 'error'
              ? 'rounded-lg bg-destructive/10 p-3 text-sm text-destructive'
              : 'rounded-lg bg-primary/10 p-3 text-sm text-primary'
          }
        >
          {status.text}
        </p>
      )}
      {account && !connected && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Entre novamente em {account.email} (aviso no topo da tela) para poder enviar.
        </p>
      )}

      <div className="grid gap-3 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-1 sm:grid-cols-[5rem_1fr] sm:items-center">
          <Label htmlFor="de">De</Label>
          <select
            id="de"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={accountId}
            onChange={(e) => set({ accountId: e.target.value })}
            disabled={!!replyKey}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.displayName && a.displayName !== a.email
                  ? `${a.displayName} <${a.email}>`
                  : a.email}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1 sm:grid-cols-[5rem_1fr] sm:items-center">
          <Label htmlFor="para">Para</Label>
          <div className="flex gap-2">
            <RecipientInput
              id="para"
              placeholder="nome@exemplo.com, outro@exemplo.com"
              value={draft.to}
              onChange={(v) => set({ to: v })}
            />
            {!showCc && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowCc(true)}>
                Cc/Cco
              </Button>
            )}
          </div>
        </div>
        {showCc && (
          <>
            <div className="grid gap-1 sm:grid-cols-[5rem_1fr] sm:items-center">
              <Label htmlFor="cc">Cc</Label>
              <RecipientInput id="cc" value={draft.cc} onChange={(v) => set({ cc: v })} />
            </div>
            <div className="grid gap-1 sm:grid-cols-[5rem_1fr] sm:items-center">
              <Label htmlFor="cco">Cco</Label>
              <RecipientInput id="cco" value={draft.bcc} onChange={(v) => set({ bcc: v })} />
            </div>
          </>
        )}
        <UnsavedRecipients fields={[draft.to, draft.cc, draft.bcc]} />
        <div className="grid gap-1 sm:grid-cols-[5rem_1fr] sm:items-center">
          <Label htmlFor="assunto">Assunto</Label>
          <Input
            id="assunto"
            value={draft.subject}
            onChange={(e) => set({ subject: e.target.value })}
          />
        </div>
        <EditorProfileBar />
        <RichEditor
          initialHtml={seed}
          onChange={(html) => set({ body: html })}
          page={page}
          onPageChange={(p) => {
            touched.current = true;
            setPage(p);
          }}
        />
        <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="assinatura" className="font-medium">
              Assinatura
            </label>
            <select
              id="assinatura"
              className="h-8 rounded-md border border-input bg-background px-2"
              value={sigChoice ?? signature?.id ?? ''}
              onChange={(e) => setSigChoice(e.target.value)}
            >
              <option value="">Sem assinatura</option>
              {signatures.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Link
              to="/configuracoes#assinaturas"
              className="text-xs text-primary underline-offset-2 hover:underline"
            >
              {signatures.length ? 'Editar assinaturas' : 'Criar uma assinatura'}
            </Link>
          </div>
          {signature && <SignaturePreview sig={signature} />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            multiple
            className="sr-only"
            id="anexos"
            onChange={(e) => {
              const picked = [...(e.target.files ?? [])];
              setFiles((f) => [...f, ...picked]);
              e.target.value = '';
            }}
          />
          <label
            className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm"
            title="Pede ao programa de quem recebe que avise quando a mensagem for aberta. Nem todos atendem."
          >
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={askReceipt}
              onChange={(e) => setAskReceipt(e.target.checked)}
            />
            <MailCheck className="size-4" aria-hidden /> Solicitar confirmação de leitura
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip /> Anexar arquivo
          </Button>
          {files.map((f, i) => (
            <span
              key={`${f.name}-${i}`}
              className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs"
            >
              {f.name}
              <button
                type="button"
                aria-label={`Remover ${f.name}`}
                onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {totalSize > MAX_ATTACHMENTS_BYTES && (
            <span className="text-xs text-destructive">Anexos acima de 24 MB.</span>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        A mensagem vai formatada (HTML) e também em texto simples, para leitores de e-mail que não
        mostram formatação. Os estilos seguem o perfil escolhido em Configurações → Estilos do
        editor.
      </p>
    </form>
  );
}
