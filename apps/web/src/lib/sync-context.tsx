import { createSyncScheduler, type SyncScheduler } from '@marandu/email-core';
import { MINUTE } from '@marandu/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { restoreSavedPasswords } from './accounts';
import { resolveAdapter } from './adapters';
import { db } from './db';
import { showNotification } from './notifications';
import { getSettings, useSettings } from './settings';
import { sendDueScheduled } from './scheduled';
import { setAfterSend } from './local-sent';
import { onFolderOpened } from './open-folders';
import { syncAllAccounts } from './sync-engine';

interface SyncState {
  running: boolean;
  lastRunAt: number | null;
  lastError: string | null;
  /** Momento da próxima verificação automática (para a barra de contagem). */
  nextRunAt: number | null;
  intervalMinutes: number;
  checkNow: () => Promise<void>;
}

const SyncContext = createContext<SyncState | null>(null);

/**
 * Verifica novos e-mails a cada N minutos (padrão 3) enquanto o app estiver aberto,
 * e também ao voltar a conexão e ao reabrir a janela.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const [running, setRunning] = useState(false);
  const [lastRunAt, setLastRunAt] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [nextRunAt, setNextRunAt] = useState<number | null>(null);
  const schedulerRef = useRef<SyncScheduler | null>(null);
  const lastRunRef = useRef(0);

  useEffect(() => {
    const scheduler = createSyncScheduler({
      intervalMinutes: settings.syncIntervalMinutes,
      isOnline: () => navigator.onLine,
      onSchedule: setNextRunAt,
      run: async () => {
        setRunning(true);
        try {
          await restoreSavedPasswords();
          const results = await syncAllAccounts(db, resolveAdapter);
          // Ainda faltam e-mails antigos: continua logo em seguida, em lotes, até baixar tudo.
          if (results.some((r) => r.ok && r.hasMore))
            window.setTimeout(() => void schedulerRef.current?.trigger('send'), 1500);
          const failed = results.filter((r) => !r.ok);
          setLastError(failed.length ? `${failed.length} conta(s) com problema` : null);
          const fresh = results.flatMap((r) => r.newInbox);
          const prefs = await getSettings();
          if (
            fresh.length &&
            prefs.notificationsEnabled &&
            document.visibilityState !== 'visible'
          ) {
            const first = fresh[0]!;
            await showNotification(
              fresh.length === 1
                ? `Novo e-mail de ${first.from.name || first.from.address}`
                : `${fresh.length} novos e-mails`,
              fresh.length === 1
                ? first.subject
                : fresh
                    .slice(0, 3)
                    .map((m) => m.subject)
                    .join(' · '),
            );
          }
        } finally {
          lastRunRef.current = Date.now();
          setLastRunAt(lastRunRef.current);
          setRunning(false);
        }
      },
      onError: (e) => setLastError(e instanceof Error ? e.message : 'Falha na verificação'),
    });
    schedulerRef.current = scheduler;
    scheduler.start();

    const onOnline = () => void scheduler.trigger('online');
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRunRef.current > MINUTE) {
        void scheduler.trigger('visible');
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      scheduler.stop();
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // O agendador é criado uma vez; mudanças de intervalo são aplicadas no efeito abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    schedulerRef.current?.setInterval(settings.syncIntervalMinutes);
  }, [settings.syncIntervalMinutes]);

  // E-mails programados: confere a cada 30 s (e logo ao abrir) se a hora de algum chegou.
  useEffect(() => {
    const tick = () => {
      void restoreSavedPasswords()
        .then(() => sendDueScheduled())
        .then((n) => {
          if (n > 0) void schedulerRef.current?.trigger('manual');
        })
        .catch(() => undefined);
    };
    const first = window.setTimeout(tick, 3000);
    const id = window.setInterval(tick, 30_000);
    window.addEventListener('online', tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      window.removeEventListener('online', tick);
    };
  }, []);

  // Abriu uma pasta: sincroniza essa pasta agora (as fechadas não são sincronizadas).
  useEffect(() => onFolderOpened(() => void schedulerRef.current?.trigger('send')), []);

  useEffect(() => {
    setAfterSend(() => {
      void schedulerRef.current?.trigger('send');
      window.setTimeout(() => void schedulerRef.current?.trigger('send'), 10_000);
      // Com anexos grandes a cópia em Enviados demora a subir: confere mais uma vez.
      window.setTimeout(() => void schedulerRef.current?.trigger('send'), 40_000);
    });
    return () => setAfterSend(null);
  }, []);

  const checkNow = useCallback(async () => {
    await schedulerRef.current?.trigger('manual');
  }, []);

  const value = useMemo(
    () => ({
      running,
      lastRunAt,
      lastError,
      nextRunAt,
      intervalMinutes: settings.syncIntervalMinutes,
      checkNow,
    }),
    [running, lastRunAt, lastError, nextRunAt, settings.syncIntervalMinutes, checkNow],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncState {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync precisa estar dentro de <SyncProvider>');
  return ctx;
}
