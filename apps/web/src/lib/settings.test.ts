import { beforeEach, describe, expect, it } from 'vitest';
import { MaranduDB } from './db';
import { getSettings, updateSettings } from './settings';

let database: MaranduDB;
beforeEach(async () => {
  database = new MaranduDB(`teste-${crypto.randomUUID()}`);
  await database.open();
});

describe('configurações', () => {
  it('usa padrões quando nada foi salvo (verificação a cada 3 minutos)', async () => {
    const s = await getSettings(database);
    expect(s.syncIntervalMinutes).toBe(3);
    expect(s.theme).toBe('system');
    expect(s.blockRemoteImages).toBe(true);
  });

  it('salva e normaliza valores', async () => {
    await updateSettings(
      { theme: 'dark', syncIntervalMinutes: 0, ollamaUrl: ' http://localhost:11434/ ' },
      database,
    );
    const s = await getSettings(database);
    expect(s.theme).toBe('dark');
    expect(s.syncIntervalMinutes).toBe(1);
    expect(s.ollamaUrl).toBe('http://localhost:11434');
    expect(s.updatedAt).toBeGreaterThan(0);
  });
});
