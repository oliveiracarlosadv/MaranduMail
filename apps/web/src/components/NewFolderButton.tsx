import { FolderPlus, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import type { AccountRecord } from '../lib/db';
import { resolveAdapter } from '../lib/adapters';
import { createFolder } from '../lib/message-actions';

/** "+" ao lado da conta no menu: cria uma pasta nova no servidor. */
export function NewFolderButton({ account }: { account: AccountRecord }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPop = account.kind === 'pop3' || account.servers?.incoming.protocol === 'pop3';

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!resolveAdapter({ id: account.id }))
        throw new Error('Entre novamente na conta para criar pastas.');
      await createFolder(account.id, name);
      setName('');
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar a pasta.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        title={isPop ? 'Contas POP3 não têm pastas no servidor' : 'Nova pasta'}
        aria-label={`Nova pasta em ${account.email}`}
        aria-expanded={open}
        disabled={isPop}
        onClick={() => {
          setOpen((o) => !o);
          setError(null);
        }}
        className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
      >
        <FolderPlus className="size-4" aria-hidden />
      </button>
      {open && (
        <form
          className="basis-full space-y-1 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="flex gap-1">
            <input
              autoFocus
              aria-label={`Nome da nova pasta em ${account.email}`}
              placeholder="Nome da pasta"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              {busy && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />} Criar
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
    </>
  );
}
