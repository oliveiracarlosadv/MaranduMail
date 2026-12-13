import { Button } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCheck, Clock, MailCheck, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { db } from '../lib/db';
import { checkReceipts, forgetReceipt, type ReceiptRecord } from '../lib/read-receipts';

const fmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const DISPOSITION: Record<string, string> = {
  displayed: 'aberta',
  deleted: 'apagada sem abrir',
  dispatched: 'repassada',
  processed: 'processada',
};

function Row({ r }: { r: ReceiptRecord }) {
  const reads = new Map(r.reads.map((x) => [x.address.toLowerCase(), x]));
  const total = r.recipients.length;
  const done = r.recipients.filter((a) => reads.has(a.address.toLowerCase())).length;
  return (
    <li className="space-y-2 p-4">
      <div className="flex flex-wrap items-start gap-3">
        {done === total ? (
          <CheckCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        ) : (
          <Clock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{r.subject || '(sem assunto)'}</p>
          <p className="text-sm text-muted-foreground">
            Enviado em {fmt.format(r.sentAt)} · {done} de {total} confirmaram
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`Tirar do relatório: ${r.subject || '(sem assunto)'}`}
          onClick={() => {
            if (window.confirm('Tirar este envio do relatório de leitura?'))
              void forgetReceipt(r.messageId);
          }}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
      <ul className="ml-8 space-y-1 text-sm">
        {r.recipients.map((a) => {
          const read = reads.get(a.address.toLowerCase());
          return (
            <li key={a.address} className="flex flex-wrap items-center gap-x-2">
              <span className="font-medium">{a.name || a.address}</span>
              {a.name && <span className="text-muted-foreground">&lt;{a.address}&gt;</span>}
              {read ? (
                <span className="text-primary">
                  — {DISPOSITION[read.disposition] ?? read.disposition} em {fmt.format(read.at)}
                  {read.via === 'assunto' && (
                    <span className="text-muted-foreground"> (reconhecida pelo assunto)</span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">— aguardando confirmação</span>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export default function ReadReportPage() {
  const list = useLiveQuery(() => db.receipts.orderBy('sentAt').reverse().toArray(), [], []);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await checkReceipts();
      setNote(
        r.found
          ? `${r.found} confirmação(ões) nova(s) encontrada(s).`
          : 'Nenhuma confirmação nova na Entrada.',
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void checkReceipts();
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <MailCheck className="size-5" aria-hidden /> Relatório de leitura
        </h1>
        <p className="text-sm text-muted-foreground">
          E-mails enviados com “Solicitar confirmação de leitura”. A confirmação depende do programa
          de quem recebe: alguns enviam sozinhos, outros perguntam à pessoa, e alguns (como o Gmail
          pessoal) nunca enviam. “Aguardando” não quer dizer que não foi lido.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => void check()}>
          <RefreshCw className={busy ? 'animate-spin' : ''} aria-hidden /> Verificar confirmações
        </Button>
        {note && (
          <span role="status" className="text-sm text-muted-foreground">
            {note}
          </span>
        )}
      </div>
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum envio com confirmação de leitura. Em{' '}
          <Link to="/escrever" className="text-primary underline">
            Escrever
          </Link>
          , marque “Solicitar confirmação de leitura” antes de enviar.
        </div>
      ) : (
        <ul
          aria-label="Envios com confirmação de leitura"
          className="divide-y divide-border rounded-xl border border-border bg-card"
        >
          {list.map((r) => (
            <Row key={r.messageId} r={r} />
          ))}
        </ul>
      )}
    </div>
  );
}
