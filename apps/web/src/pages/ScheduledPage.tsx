import { Button, Input } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, CalendarClock, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { db, type ScheduledRecord } from '../lib/db';
import {
  cancelScheduled,
  MAX_ATTEMPTS,
  nowMs,
  reschedule,
  sendDueScheduled,
  toLocalInput,
  whenFmt,
} from '../lib/scheduled';

function Row({ r, email }: { r: ScheduledRecord; email: string }) {
  const [editing, setEditing] = useState(false);
  const [when, setWhen] = useState(toLocalInput(new Date(r.sendAt)));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const late = r.sendAt <= nowMs();
  return (
    <li className="space-y-2 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{r.subject || '(sem assunto)'}</p>
          <p className="truncate text-sm text-muted-foreground">
            Para: {r.toLabel} · De: {email}
          </p>
          <p className="text-sm">
            {late ? 'Na fila para sair agora' : 'Sai em'}{' '}
            <strong>{whenFmt.format(r.sendAt)}</strong>
          </p>
          {r.lastError && (
            <p
              role="alert"
              className="mt-1 flex items-start gap-1 text-xs text-amber-700 dark:text-amber-300"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {r.lastError}
              {r.status === 'erro' &&
                r.attempts >= MAX_ATTEMPTS &&
                ' (tentativas esgotadas: use Enviar agora)'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError(null);
              reschedule(r.id, nowMs())
                .then(() => sendDueScheduled())
                .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Falhou.'))
                .finally(() => setBusy(false));
            }}
          >
            <Send className="size-4" aria-hidden /> Enviar agora
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing((e) => !e)}>
            Mudar horário
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Cancelar envio: ${r.subject || '(sem assunto)'}`}
            onClick={() => {
              if (window.confirm('Cancelar este envio? O e-mail programado será apagado.'))
                void cancelScheduled(r.id);
            }}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
      {editing && (
        <form
          className="flex flex-wrap items-center gap-2 pl-8"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            reschedule(r.id, new Date(when).getTime())
              .then(() => setEditing(false))
              .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falhou.'));
          }}
        >
          <label htmlFor={`quando-${r.id}`} className="text-sm">
            Novo dia e hora
          </label>
          <Input
            id={`quando-${r.id}`}
            type="datetime-local"
            className="w-auto"
            min={toLocalInput(new Date())}
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
          <Button type="submit" size="sm">
            Salvar
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="pl-8 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

export function ScheduledPage() {
  const list = useLiveQuery(() => db.scheduled.orderBy('sendAt').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const emailOf = new Map(accounts.map((a) => [a.id, a.email]));
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <CalendarClock className="size-5" aria-hidden /> Programados
        </h1>
        <p className="text-sm text-muted-foreground">
          E-mails com envio marcado. Eles ficam neste computador e saem sozinhos na hora, com o
          MARANDU MAIL aberto; se o app estiver fechado nessa hora, saem assim que você abri-lo.
        </p>
      </header>
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum envio programado. Em{' '}
          <Link to="/escrever" className="text-primary underline">
            Escrever
          </Link>
          , use o botão <strong>Programar</strong>.
        </div>
      ) : (
        <ul
          className="divide-y divide-border rounded-xl border border-border bg-card"
          aria-label="Envios programados"
        >
          {list.map((r) => (
            <Row key={r.id} r={r} email={emailOf.get(r.accountId) ?? ''} />
          ))}
        </ul>
      )}
    </div>
  );
}
