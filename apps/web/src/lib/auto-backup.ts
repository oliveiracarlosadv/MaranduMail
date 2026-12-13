import { MINUTE } from '@marandu/shared';
import { backupFileName, createBackup } from './backup';
import { db } from './db';
import { folderWritableSilently, saveGeneratedFile } from './folders';
import { getSettings, updateSettings } from './settings';

const HOUR = 60 * MINUTE;

export type AutoBackupFrequency = 'off' | 'daily' | 'weekly';

const PERIOD: Record<Exclude<AutoBackupFrequency, 'off'>, number> = {
  daily: 24 * HOUR,
  weekly: 7 * 24 * HOUR,
};

/** Quantos backups automáticos manter na pasta (os mais antigos são apagados). */
export const AUTO_BACKUPS_KEPT = 10;
const AUTO_PREFIX = 'marandu-backup-auto_';

export function autoBackupDue(freq: AutoBackupFrequency, last: number, now = Date.now()): boolean {
  return freq !== 'off' && now - last >= PERIOD[freq];
}

export type AutoBackupResult = 'done' | 'not-due' | 'off' | 'no-folder' | 'needs-permission';

/**
 * Faz o backup automático se estiver na hora. Nunca pergunta nada ao usuário nem baixa arquivos:
 * se a pasta não estiver liberada, devolve "needs-permission" e a tela de Configurações avisa.
 */
export async function runAutoBackup(force = false): Promise<AutoBackupResult> {
  const s = await getSettings();
  if (s.autoBackup === 'off') return 'off';
  if (!force && !autoBackupDue(s.autoBackup, s.lastAutoBackupAt)) return 'not-due';
  const folder = await db.folderHandles.get('backup');
  if (!folder) return 'no-folder';
  if (!(await folderWritableSilently('backup'))) return 'needs-permission';
  const name = backupFileName().replace('marandu-backup_', AUTO_PREFIX);
  const blob = new Blob([JSON.stringify(await createBackup(), null, 2)], {
    type: 'application/json',
  });
  const saved = await saveGeneratedFile(name, blob, 'backup', { silent: true });
  if (!saved) return 'needs-permission';
  await updateSettings({ lastAutoBackupAt: Date.now() });
  await pruneOldAutoBackups(folder.handle);
  return 'done';
}

async function pruneOldAutoBackups(dir: FileSystemDirectoryHandle): Promise<void> {
  const iterable = dir as FileSystemDirectoryHandle & { keys?: () => AsyncIterable<string> };
  if (!iterable.keys) return;
  const names: string[] = [];
  for await (const n of iterable.keys())
    if (n.startsWith(AUTO_PREFIX) && n.endsWith('.json')) names.push(n);
  names.sort();
  for (const old of names.slice(0, Math.max(0, names.length - AUTO_BACKUPS_KEPT))) {
    await dir.removeEntry(old).catch(() => undefined);
  }
}

/** Verifica ao abrir o app e depois a cada hora. */
export function startAutoBackup(): () => void {
  const tick = () => void runAutoBackup().catch(() => undefined);
  const first = window.setTimeout(tick, 15_000);
  const every = window.setInterval(tick, HOUR);
  return () => {
    window.clearTimeout(first);
    window.clearInterval(every);
  };
}
