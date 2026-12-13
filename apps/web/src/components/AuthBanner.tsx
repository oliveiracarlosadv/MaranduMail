import { Button } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { KeyRound, LogIn } from 'lucide-react';
import { useState } from 'react';
import { UnlockDialog } from './UnlockDialog';
import type { AccountRecord } from '../lib/db';
import { reconnectAccount } from '../lib/accounts';
import { db } from '../lib/db';
import { useSync } from '../lib/sync-context';
import { useGoogleClientId, usePrepareGoogle } from '../lib/use-google';

/** Aviso no topo quando alguma conta precisa entrar de novo (o acesso do Google dura ~1 hora). */
export function AuthBanner() {
  const all = useLiveQuery(
    () => db.accounts.filter((a) => a.status === 'auth_required').toArray(),
    [],
    [],
  );
  const pending = all.filter((a) => a.kind === 'gmail' || a.kind === 'outlook');
  const locked = all.filter((a) => a.kind === 'imap' || a.kind === 'pop3');
  const [unlocking, setUnlocking] = useState<AccountRecord | null>(null);
  const clientId = useGoogleClientId();
  const google = usePrepareGoogle(pending.length > 0 && clientId !== '');
  const { checkNow } = useSync();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mail = locked.length > 0 && (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <span className="flex-1">
        Digite a senha para receber e enviar e-mails (só desta vez: ela fica guardada com
        segurança).
      </span>
      {locked.map((a) => (
        <Button key={a.id} size="sm" onClick={() => setUnlocking(a)}>
          <KeyRound /> {a.email}
        </Button>
      ))}
      {unlocking && (
        <UnlockDialog
          account={unlocking}
          onClose={() => setUnlocking(null)}
          onUnlocked={() => {
            setUnlocking(null);
            void checkNow();
          }}
        />
      )}
    </div>
  );
  if (pending.length === 0 || !clientId) return mail || null;
  return (
    <>
      {mail}
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
      >
        <span className="flex-1">
          {pending.length === 1
            ? `Entre de novo em ${pending[0]?.email} para continuar recebendo e-mails.`
            : 'Algumas contas precisam entrar de novo para continuar recebendo e-mails.'}
          {error && <span className="block text-destructive">{error}</span>}
        </span>
        {pending.map((a) => (
          <Button
            key={a.id}
            size="sm"
            disabled={busy || !google.ready}
            onClick={() => {
              setBusy(true);
              setError(null);
              reconnectAccount(a, clientId)
                .then(() => checkNow())
                .catch((e: unknown) =>
                  setError(e instanceof Error ? e.message : 'Falha ao entrar.'),
                )
                .finally(() => setBusy(false));
            }}
          >
            <LogIn /> Entrar{pending.length > 1 ? ` (${a.email})` : ''}
          </Button>
        ))}
      </div>
    </>
  );
}
