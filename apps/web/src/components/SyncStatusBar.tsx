import { Button, cn } from '@marandu/ui';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnline } from '../lib/online';
import { useSync } from '../lib/sync-context';

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Barra de contagem até a próxima verificação de novos e-mails + botão "Sincronizar agora". */
export function SyncStatusBar({ className }: { className?: string }) {
  const { running, nextRunAt, intervalMinutes, checkNow, lastError } = useSync();
  const online = useOnline();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const total = intervalMinutes * 60_000;
  const remaining = nextRunAt ? Math.max(0, nextRunAt - now) : 0;
  const progress = running
    ? 100
    : nextRunAt
      ? Math.min(100, ((total - remaining) / total) * 100)
      : 0;

  let label: string;
  if (!online) label = 'Sem conexão — a verificação volta quando a internet voltar';
  else if (running) label = 'Sincronizando…';
  else if (nextRunAt) label = `Próxima sincronização em ${formatCountdown(remaining)}`;
  else label = 'Aguardando…';

  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      <div className="min-w-0 flex-1">
        <div
          className="mb-1 flex items-center gap-2 text-xs text-muted-foreground"
          aria-live="polite"
        >
          {!online && <WifiOff className="size-3.5" aria-hidden />}
          <span className="truncate">{label}</span>
          {lastError && online && !running && (
            <span className="truncate text-destructive">· {lastError}</span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Tempo até a próxima sincronização"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              'h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear',
              running && 'animate-pulse',
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void checkNow()}
        disabled={running || !online}
      >
        <RefreshCw className={cn(running && 'animate-spin')} aria-hidden />
        <span className="hidden sm:inline">Sincronizar agora</span>
        <span className="sm:hidden">Sincronizar</span>
      </Button>
    </div>
  );
}
