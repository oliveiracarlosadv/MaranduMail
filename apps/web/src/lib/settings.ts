import { clampSyncInterval } from '@marandu/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS, db, type AppSettings } from './db';

export async function getSettings(database = db): Promise<AppSettings> {
  return { ...DEFAULT_SETTINGS, ...(await database.settings.get('app')) };
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id' | 'updatedAt'>>,
  database = db,
): Promise<AppSettings> {
  return database.transaction('rw', database.settings, async () => {
    const current = await getSettings(database);
    const next: AppSettings = { ...current, ...patch, id: 'app', updatedAt: Date.now() };
    next.syncIntervalMinutes = clampSyncInterval(next.syncIntervalMinutes);
    next.ollamaUrl = next.ollamaUrl.trim().replace(/\/+$/, '');
    next.ollamaModel = next.ollamaModel.trim();
    await database.settings.put(next);
    return next;
  });
}

/** Configurações atuais (com valores padrão enquanto o IndexedDB carrega). */
export function useSettings(): AppSettings {
  return useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
}

/** Configurações já lidas do IndexedDB, ou undefined enquanto carregam. */
export function useLoadedSettings(): AppSettings | undefined {
  return useLiveQuery(() => getSettings(), []);
}
