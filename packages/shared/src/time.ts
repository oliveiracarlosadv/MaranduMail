export const SECOND = 1000;
export const MINUTE = 60 * SECOND;

/** Intervalo padrão de verificação de novos e-mails: 3 minutos. */
export const DEFAULT_SYNC_INTERVAL_MINUTES = 3;
export const MIN_SYNC_INTERVAL_MINUTES = 1;
export const MAX_SYNC_INTERVAL_MINUTES = 60;

export function clampSyncInterval(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_SYNC_INTERVAL_MINUTES;
  return Math.min(
    MAX_SYNC_INTERVAL_MINUTES,
    Math.max(MIN_SYNC_INTERVAL_MINUTES, Math.round(minutes)),
  );
}
