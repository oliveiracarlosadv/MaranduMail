import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, KeyRound, LogIn, Mail, Monitor, Trash2 } from 'lucide-react';
import { MailAccountForm } from '../components/MailAccountForm';
import { UnlockDialog } from '../components/UnlockDialog';
import { forgetMailPassword, hasPassword, isPasswordSaved, setDisplayName } from '../lib/accounts';
import { isDesktop, RELEASES_URL } from '../lib/desktop';
import { useState } from 'react';
import { GoogleClientIdForm } from '../components/GoogleClientIdForm';
import { connectGmail, reconnectAccount, removeAccount } from '../lib/accounts';
import { db, type AccountRecord, type AccountStatus } from '../lib/db';
import { formatRelative } from '../lib/format';
import { useSync } from '../lib/sync-context';
import { useGoogleClientId, usePrepareGoogle } from '../lib/use-google';

const STATUS: Record<
  AccountStatus,
  { label: string; variant: 'secondary' | 'warning' | 'destructive' }
> = {
  ok: { label: 'Conectada', variant: 'secondary' },
  syncing: { label: 'Sincronizando…', variant: 'secondary' },
  auth_required: { label: 'Precisa entrar', variant: 'warning' },
  error: { label: 'Erro', variant: 'destructive' },
};

function DisplayNameField({ account }: { account: AccountRecord }) {
  const current = account.displayName === account.email ? '' : account.displayName;
  const [value, setValue] = useState(current);
  const [saved, setSaved] = useState(false);
  const id = `nome-${account.id}`;
  return (
    <form
      className="mt-1 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void setDisplayName(account.id, value).then(() => {
          setSaved(true);
          window.setTimeout(() => setSaved(false), 2000);
        });
      }}
    >
      <label htmlFor={id} className="text-xs text-muted-foreground">
        Nome de exibição
      </label>
      <input
        id={id}
        className="h-7 w-56 max-w-full rounded-md border border-input bg-background px-2 text-xs"
        placeholder="Nome que aparece para quem recebe"
        maxLength={80}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        className="h-7"
        disabled={value.trim() === current}
      >
        Salvar
      </Button>
      {saved && (
        <span role="status" className="text-xs text-primary">
          Salvo
        </span>
      )}
    </form>
  );
}

const KIND_LABEL: Record<AccountRecord['kind'], string> = {
  gmail: 'Gmail',
  outlook: 'Outlook',
  imap: 'IMAP + SMTP',
  pop3: 'POP3 + SMTP',
};

async function setDefault(id: string) {
  await db.transaction('rw', db.accounts, async () => {
    await db.accounts.toCollection().modify((a) => {
      a.isDefault = a.id === id;
    });
  });
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  );
}

export function AccountsPage() {
  const [, setTick] = useState(0);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const clientId = useGoogleClientId();
  const google = usePrepareGoogle(clientId !== '');
  const { checkNow } = useSync();
  const [busy, setBusy] = useState(false);
  const [unlocking, setUnlocking] = useState<AccountRecord | null>(null);
  const desktop = isDesktop();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    fn()
      .then((text) => {
        setMsg({ ok: true, text });
        void checkNow();
      })
      .catch((e: unknown) =>
        setMsg({ ok: false, text: e instanceof Error ? e.message : 'Falha ao entrar.' }),
      )
      .finally(() => setBusy(false));
  };
  const connect = () =>
    run(
      async () => `Conta ${(await connectGmail(clientId)).email} conectada. Buscando os e-mails…`,
    );
  const reconnect = (a: AccountRecord) =>
    run(async () => (await reconnectAccount(a, clientId), `${a.email} conectada de novo.`));

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-semibold">Contas de e-mail</h1>
        <p className="text-sm text-muted-foreground">
          {desktop
            ? 'Conecte qualquer e-mail (IMAP, POP3 e SMTP). A senha é pedida uma vez só e fica guardada criptografada pelo cofre do computador. As contas e os e-mails ficam só neste computador.'
            : 'Você entra na página oficial do Google: o MARANDU MAIL nunca vê sua senha. As contas e os e-mails ficam só neste aparelho.'}
        </p>
      </div>

      {msg && (
        <p
          role="status"
          className={
            msg.ok
              ? 'rounded-lg bg-primary/10 p-3 text-sm text-primary'
              : 'rounded-lg bg-destructive/10 p-3 text-sm text-destructive'
          }
        >
          {msg.text}
        </p>
      )}

      {accounts.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 p-4">
              <span
                className="size-3 rounded-full"
                style={{ backgroundColor: a.color }}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.email}</p>
                <DisplayNameField account={a} />
                <p className="text-xs text-muted-foreground">
                  {KIND_LABEL[a.kind]}
                  {a.servers ? ` · ${a.servers.incoming.host}` : ''}
                  {a.lastSyncAt ? ` · sincronizada ${formatRelative(a.lastSyncAt)}` : ''}
                  {a.lastError && a.status !== 'ok' ? ` · ${a.lastError}` : ''}
                </p>
              </div>
              <Badge variant={STATUS[a.status].variant}>{STATUS[a.status].label}</Badge>
              {a.status === 'auth_required' && a.kind === 'gmail' && clientId && (
                <Button size="sm" disabled={busy || !google.ready} onClick={() => reconnect(a)}>
                  <LogIn /> Entrar
                </Button>
              )}
              {(a.kind === 'imap' || a.kind === 'pop3') && desktop && !hasPassword(a.id) && (
                <Button size="sm" onClick={() => setUnlocking(a)}>
                  <KeyRound /> Digitar senha
                </Button>
              )}
              {(a.kind === 'imap' || a.kind === 'pop3') && desktop && isPasswordSaved(a.id) && (
                <Button
                  size="sm"
                  variant="outline"
                  title="Apaga a senha guardada neste computador. Ela será pedida de novo."
                  onClick={() => {
                    if (
                      window.confirm(
                        `Esquecer a senha de ${a.email} neste computador? Ela será pedida de novo para receber e enviar.`,
                      )
                    )
                      void forgetMailPassword(a.id).then(() => setTick((t) => t + 1));
                  }}
                >
                  Esquecer senha
                </Button>
              )}
              {a.isDefault ? (
                <Badge variant="outline">Conta padrão</Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={() => void setDefault(a.id)}>
                  Tornar padrão
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Remover ${a.email}`}
                onClick={() => {
                  if (
                    window.confirm(
                      `Remover ${a.email} deste aparelho? Os e-mails continuam no servidor do seu provedor.`,
                    )
                  )
                    void removeAccount(a);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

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

      {desktop ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-4 text-primary" aria-hidden /> Adicionar e-mail
            </CardTitle>
            <CardDescription>
              Gmail, Outlook, Yahoo, iCloud, UOL, BOL, Terra, Zoho, e-mail do seu domínio ou de
              qualquer provedor. Configure automaticamente pelo endereço ou preencha os servidores à
              mão.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MailAccountForm />
          </CardContent>
        </Card>
      ) : (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="size-4 text-primary" aria-hidden /> Qualquer e-mail: use o app de
              computador
            </CardTitle>
            <CardDescription>
              Navegadores não podem falar IMAP, POP3 nem SMTP. Por isso, para conectar qualquer
              e-mail só com o endereço e a senha (sem criar nada no Google Cloud), baixe o MARANDU
              MAIL para Windows, Mac ou Linux. A senha é pedida uma vez só e fica protegida pelo
              cofre do computador.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="lg">
              <a href={RELEASES_URL} target="_blank" rel="noreferrer">
                <Download /> Baixar o app de computador
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {!desktop && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-primary" aria-hidden /> Gmail
              </CardTitle>
              <CardDescription>
                Contas @gmail.com e Google Workspace, pela API oficial do Gmail.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {clientId ? (
                <>
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={busy || !google.ready}
                    onClick={connect}
                  >
                    <GoogleIcon /> {busy ? 'Aguardando o Google…' : 'Entrar com Google'}
                  </Button>
                  {google.error && <p className="text-sm text-destructive">{google.error}</p>}
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">ID do cliente do Google</summary>
                    <div className="mt-2">
                      <GoogleClientIdForm compact />
                    </div>
                  </details>
                </>
              ) : (
                <>
                  <p className="text-sm">
                    Falta só um passo: cole o <strong>ID do cliente do Google</strong>. Depois
                    disso, aparece o botão <strong>Entrar com Google</strong>.
                  </p>
                  <GoogleClientIdForm />
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-primary" aria-hidden /> Outlook e Microsoft 365
              </CardTitle>
              <CardDescription>
                Outlook.com, Hotmail, Live e Microsoft 365, pelo Microsoft Graph.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="warning">Em desenvolvimento</Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                A entrada com Microsoft é a próxima entrega, logo depois do Gmail.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
      {!desktop && (
        <p className="text-xs text-muted-foreground">
          Por segurança, o Google libera o acesso por cerca de 1 hora de cada vez. Quando expirar,
          aparece o aviso “Entrar” no topo: um clique e pronto, normalmente sem digitar a senha.
        </p>
      )}
    </div>
  );
}
