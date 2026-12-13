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
import { Mail, Trash2 } from 'lucide-react';
import { unregisterAdapter } from '../lib/adapters';
import { db, type AccountRecord, type AccountStatus } from '../lib/db';
import { formatRelative } from '../lib/format';

const STATUS: Record<
  AccountStatus,
  { label: string; variant: 'secondary' | 'warning' | 'destructive' }
> = {
  ok: { label: 'Sincronizada', variant: 'secondary' },
  syncing: { label: 'Sincronizando…', variant: 'secondary' },
  auth_required: { label: 'Entrar novamente', variant: 'warning' },
  error: { label: 'Erro', variant: 'destructive' },
};

async function setDefault(id: string) {
  await db.transaction('rw', db.accounts, async () => {
    await db.accounts.toCollection().modify((a) => {
      a.isDefault = a.id === id;
    });
  });
}

async function removeAccount(a: AccountRecord) {
  if (
    !window.confirm(
      `Remover a conta ${a.email} deste navegador? As mensagens continuam guardadas no provedor.`,
    )
  )
    return;
  unregisterAdapter(a.id);
  await db.transaction('rw', db.accounts, db.folders, db.messages, async () => {
    await db.messages.where('accountId').equals(a.id).delete();
    await db.folders.where('accountId').equals(a.id).delete();
    await db.accounts.delete(a.id);
  });
}

export function AccountsPage() {
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-semibold">Contas conectadas</h1>
        <p className="text-sm text-muted-foreground">
          As contas ficam só neste navegador. As senhas nunca passam pelo MARANDU MAIL: a entrada é
          feita na página oficial do Google ou da Microsoft.
        </p>
      </div>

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
                <p className="text-xs text-muted-foreground">
                  {a.kind === 'gmail' ? 'Gmail' : 'Outlook'}
                  {a.lastSyncAt ? ` · sincronizada ${formatRelative(a.lastSyncAt)}` : ''}
                  {a.lastError ? ` · ${a.lastError}` : ''}
                </p>
              </div>
              <Badge variant={STATUS[a.status].variant}>{STATUS[a.status].label}</Badge>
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
                onClick={() => void removeAccount(a)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          {
            name: 'Gmail',
            text: 'Contas @gmail.com e Google Workspace, pela API oficial do Gmail.',
          },
          {
            name: 'Outlook e Microsoft 365',
            text: 'Contas Outlook.com, Hotmail, Live e Microsoft 365, pelo Microsoft Graph.',
          },
        ].map((p) => (
          <Card key={p.name}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-primary" aria-hidden /> {p.name}
              </CardTitle>
              <CardDescription>{p.text}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="warning">FUTURA IMPLEMENTAÇÃO — Etapa 2</Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                A conexão de contas está em desenvolvimento e chega na próxima versão.
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Outros provedores (IMAP/SMTP) exigem um servidor intermediário, pois o navegador não abre
        esse tipo de conexão. Estão no roteiro como possibilidade futura.
      </p>
    </div>
  );
}
