import { Button, Input, Label } from '@marandu/ui';
import { KeyRound, LoaderCircle, X } from 'lucide-react';
import { useState } from 'react';
import { unlockMailAccount } from '../lib/accounts';
import type { AccountRecord } from '../lib/db';
import { AppPasswordHelp, needsAppPassword } from './AppPasswordHelp';

/** Pede a senha de uma conta IMAP/POP3 (ela fica só na memória). */
export function UnlockDialog({
  account,
  onClose,
  onUnlocked,
}: {
  account: AccountRecord;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const [password, setPassword] = useState('');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const separate = account.servers?.separateOutgoingPassword === true;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="unlock-title"
        className="relative w-full max-w-sm space-y-3 rounded-2xl border border-border bg-background p-6 shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          unlockMailAccount(account, {
            password,
            ...(separate && out ? { outgoingPassword: out } : {}),
          })
            .then(() => {
              setPassword('');
              onUnlocked();
            })
            .catch((err: unknown) =>
              setError(err instanceof Error ? err.message : 'Não foi possível entrar.'),
            )
            .finally(() => setBusy(false));
        }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2"
          aria-label="Fechar"
          onClick={onClose}
        >
          <X />
        </Button>
        <h2 id="unlock-title" className="flex items-center gap-2 text-lg font-semibold">
          <KeyRound className="size-5 text-primary" /> Senha de {account.email}
        </h2>
        <p className="text-xs text-muted-foreground">
          Digite uma vez: a senha fica guardada criptografada pelo cofre do seu computador e não
          será pedida de novo (só se o provedor recusá-la).
        </p>
        <div>
          <Label htmlFor="unlock-pass">Senha</Label>
          <Input
            id="unlock-pass"
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {separate && (
          <div>
            <Label htmlFor="unlock-out">Senha de envio (SMTP)</Label>
            <Input
              id="unlock-out"
              type="password"
              value={out}
              onChange={(e) => setOut(e.target.value)}
            />
          </div>
        )}
        {needsAppPassword(error) && (
          <AppPasswordHelp email={account.email} mx={account.servers?.incoming.host} />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy || !password}>
          {busy && <LoaderCircle className="animate-spin" />} Entrar
        </Button>
      </form>
    </div>
  );
}
