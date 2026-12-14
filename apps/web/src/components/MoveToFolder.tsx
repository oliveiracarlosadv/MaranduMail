import { Button, cn } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Folder, FolderInput, FolderPlus, Inbox, Archive, LoaderCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { db, type FolderRecord, type MessageRecord } from '../lib/db';
import { createFolder, moveToFolder } from '../lib/message-actions';

const coll = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** Botão "Mover para…": lista as pastas da conta e permite criar uma nova. */
export function MoveToFolder({
  message,
  onMoved,
  iconOnly,
  disabled,
}: {
  message: MessageRecord;
  onMoved?: (folder: FolderRecord) => void;
  iconOnly?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const account = useLiveQuery(() => db.accounts.get(message.accountId), [message.accountId]);
  const folders = useLiveQuery(
    () => db.folders.where('accountId').equals(message.accountId).toArray(),
    [message.accountId],
    [],
  );
  const isPop = account?.kind === 'pop3' || account?.servers?.incoming.protocol === 'pop3';

  const targets = [
    ...folders.filter((f) => f.role === 'inbox'),
    ...folders.filter((f) => f.role === 'archive'),
    ...folders.filter((f) => f.role === 'custom').sort((a, b) => coll.compare(a.name, b.name)),
  ];

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const width = 272;
    setPos({
      top: Math.min(r.bottom + 4, window.innerHeight - 340),
      left: Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8)),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const run = async (fn: () => Promise<FolderRecord>) => {
    setBusy(true);
    setError(null);
    try {
      const f = await fn();
      setOpen(false);
      setCreating(false);
      setName('');
      onMoved?.(f);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível mover.');
    } finally {
      setBusy(false);
    }
  };

  const go = (f: FolderRecord) =>
    run(async () => {
      await moveToFolder(message, f);
      return f;
    });

  const iconOf = (f: FolderRecord) =>
    f.role === 'inbox' ? Inbox : f.role === 'archive' ? Archive : Folder;

  return (
    <>
      {iconOnly ? (
        <button
          ref={btn}
          type="button"
          title="Mover para pasta"
          aria-label={`Mover para pasta: ${message.subject || '(sem assunto)'}`}
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={disabled}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground shadow-sm hover:text-foreground disabled:opacity-60"
        >
          <FolderInput className="size-4" aria-hidden />
        </button>
      ) : (
        <Button
          ref={btn}
          variant="outline"
          size="sm"
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
        >
          <FolderInput /> Mover para…
        </Button>
      )}
      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            aria-label="Mover para pasta"
            className="fixed z-50 w-68 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg"
            style={{ top: pos.top, left: pos.left, width: 272 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">
              Mover para
            </p>
            {isPop ? (
              <p className="p-3 text-sm text-muted-foreground">
                Contas POP3 não têm pastas no servidor: só baixam a Caixa de entrada. Para usar
                pastas, conecte a conta por IMAP.
              </p>
            ) : (
              <>
                <div className="max-h-64 overflow-y-auto py-1">
                  {targets.map((f) => {
                    const Icon = iconOf(f);
                    const here = message.folderIds.includes(f.id);
                    return (
                      <button
                        key={f.key}
                        type="button"
                        role="menuitem"
                        disabled={busy || here}
                        onClick={() => void go(f)}
                        className={cn(
                          'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50',
                        )}
                      >
                        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="truncate">{f.name}</span>
                        {here && <span className="ml-auto text-xs">(está aqui)</span>}
                      </button>
                    );
                  })}
                  {targets.length === 0 && (
                    <p className="px-3 py-2 text-sm text-muted-foreground">
                      As pastas aparecem depois da primeira sincronização.
                    </p>
                  )}
                </div>
                <div className="border-t border-border p-2">
                  {creating ? (
                    <form
                      className="flex gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run(async () => {
                          const f = await createFolder(message.accountId, name);
                          await moveToFolder(message, f);
                          return f;
                        });
                      }}
                    >
                      <input
                        autoFocus
                        aria-label="Nome da nova pasta"
                        placeholder="Nome da pasta"
                        maxLength={100}
                        className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                      <Button type="submit" size="sm" disabled={busy || !name.trim()}>
                        Criar e mover
                      </Button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => setCreating(true)}
                      className="flex w-full items-center gap-2 rounded px-1 py-1.5 text-left text-sm text-primary hover:bg-accent"
                    >
                      <FolderPlus className="size-4" aria-hidden /> Nova pasta…
                    </button>
                  )}
                </div>
              </>
            )}
            {busy && (
              <p className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> Movendo no servidor…
              </p>
            )}
            {error && (
              <p role="alert" className="border-t border-border px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
