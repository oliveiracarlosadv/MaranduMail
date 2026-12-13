import { DEFAULT_SYNC_INTERVAL_MINUTES, MINUTE, clampSyncInterval } from '@marandu/shared';

/** 'send': logo depois de enviar um e-mail (se já houver uma rodada em andamento, faz outra em seguida). */
export type SyncTrigger = 'interval' | 'manual' | 'online' | 'visible' | 'start' | 'send';

export interface SyncSchedulerOptions {
  /** Executa uma rodada de sincronização de todas as contas. */
  run: (trigger: SyncTrigger) => Promise<void>;
  intervalMinutes?: number;
  /** Indica se há conexão. Sem conexão a rodada é pulada (não há como receber e-mails offline). */
  isOnline?: () => boolean;
  onError?: (error: unknown) => void;
  /** Injeção para testes. */
  timers?: {
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (handle: unknown) => void;
  };
  /** Espera máxima após falhas seguidas (backoff exponencial). */
  maxBackoffMs?: number;
  /** Avisado sempre que a próxima verificação é (re)agendada — usado na barra de contagem. */
  onSchedule?: (nextRunAt: number | null) => void;
  now?: () => number;
}

export interface SyncScheduler {
  start(): void;
  stop(): void;
  /** Dispara uma rodada imediata (ex.: botão "Verificar agora"). Não sobrepõe rodadas. */
  trigger(reason: SyncTrigger): Promise<void>;
  setInterval(minutes: number): void;
  readonly running: boolean;
  readonly intervalMs: number;
  /** Momento (ms) da próxima verificação automática, ou null se não há uma agendada. */
  readonly nextRunAt: number | null;
}

/**
 * Agenda a verificação periódica de novos e-mails (padrão: a cada 3 minutos).
 * Garante que duas rodadas nunca rodem ao mesmo tempo e aplica backoff quando falha.
 */
export function createSyncScheduler(options: SyncSchedulerOptions): SyncScheduler {
  const timers = options.timers ?? {
    setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms),
    clearTimeout: (h: unknown) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
  };
  const isOnline = options.isOnline ?? (() => true);
  const maxBackoffMs = options.maxBackoffMs ?? 30 * MINUTE;
  const now = options.now ?? (() => Date.now());

  let intervalMs =
    clampSyncInterval(options.intervalMinutes ?? DEFAULT_SYNC_INTERVAL_MINUTES) * MINUTE;
  let handle: unknown = null;
  let active = false;
  let inFlight: Promise<void> | null = null;
  let rerun: Promise<void> | null = null;
  let failures = 0;
  let nextRunAt: number | null = null;

  const setNext = (value: number | null) => {
    nextRunAt = value;
    options.onSchedule?.(value);
  };

  const nextDelay = () =>
    failures === 0 ? intervalMs : Math.min(maxBackoffMs, intervalMs * 2 ** Math.min(failures, 10));

  const schedule = () => {
    if (!active) return;
    if (handle !== null) timers.clearTimeout(handle);
    const delay = nextDelay();
    handle = timers.setTimeout(() => {
      handle = null;
      void trigger('interval');
    }, delay);
    setNext(now() + delay);
  };

  async function trigger(reason: SyncTrigger): Promise<void> {
    if (inFlight) {
      // A rodada em andamento começou antes do envio e não traria o e-mail enviado.
      if (reason !== 'send') return inFlight;
      rerun ??= inFlight.then(() => {
        rerun = null;
        return trigger('send');
      });
      return rerun;
    }
    if (!isOnline()) {
      schedule();
      return;
    }
    if (handle !== null) timers.clearTimeout(handle);
    handle = null;
    setNext(null);
    inFlight = (async () => {
      try {
        await options.run(reason);
        failures = 0;
      } catch (error) {
        failures += 1;
        options.onError?.(error);
      } finally {
        inFlight = null;
        schedule();
      }
    })();
    return inFlight;
  }

  return {
    start() {
      if (active) return;
      active = true;
      void trigger('start');
    },
    stop() {
      active = false;
      if (handle !== null) timers.clearTimeout(handle);
      handle = null;
      setNext(null);
    },
    trigger,
    setInterval(minutes: number) {
      intervalMs = clampSyncInterval(minutes) * MINUTE;
      if (active && !inFlight) schedule();
    },
    get running() {
      return inFlight !== null;
    },
    get intervalMs() {
      return intervalMs;
    },
    get nextRunAt() {
      return nextRunAt;
    },
  };
}
