const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

/** "agora", "há 2 minutos", "há 3 horas"… */
export function formatRelative(timestamp: number, now = Date.now()): string {
  const diff = Math.round((timestamp - now) / 1000);
  const abs = Math.abs(diff);
  if (abs < 45) return 'agora';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}
