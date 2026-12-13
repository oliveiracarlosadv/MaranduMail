import { describe, expect, it, vi } from 'vitest';
import { createSyncScheduler } from './sync-scheduler';

const MIN = 60_000;

describe('createSyncScheduler', () => {
  it('verifica ao iniciar e depois a cada 3 minutos por padrão', async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValue(undefined);
    const s = createSyncScheduler({ run });
    expect(s.intervalMs).toBe(3 * MIN);

    s.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenLastCalledWith('start');

    await vi.advanceTimersByTimeAsync(3 * MIN - 1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenLastCalledWith('interval');

    await vi.advanceTimersByTimeAsync(3 * MIN);
    expect(run).toHaveBeenCalledTimes(3);
    s.stop();
    await vi.advanceTimersByTimeAsync(10 * MIN);
    expect(run).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('não sobrepõe rodadas simultâneas', async () => {
    let release!: () => void;
    const run = vi.fn(() => new Promise<void>((r) => (release = r)));
    const s = createSyncScheduler({ run });
    const a = s.trigger('manual');
    const b = s.trigger('manual');
    expect(run).toHaveBeenCalledTimes(1);
    expect(s.running).toBe(true);
    release();
    await Promise.all([a, b]);
    expect(s.running).toBe(false);
  });

  it('depois de enviar, faz outra rodada se já havia uma em andamento', async () => {
    const releases: (() => void)[] = [];
    const run = vi.fn(() => new Promise<void>((r) => releases.push(r)));
    const s = createSyncScheduler({ run });
    const a = s.trigger('interval');
    const b = s.trigger('send');
    const c = s.trigger('send');
    expect(run).toHaveBeenCalledTimes(1);
    releases[0]!();
    await a;
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    releases[1]!();
    await Promise.all([b, c]);
    expect(run).toHaveBeenCalledTimes(2);
    s.stop();
  });

  it('pula a rodada quando está sem conexão', async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    const s = createSyncScheduler({ run, isOnline: () => false });
    await s.trigger('manual');
    expect(run).not.toHaveBeenCalled();
  });

  it('aplica backoff exponencial após falhas e volta ao normal após sucesso', async () => {
    vi.useFakeTimers();
    let fail = true;
    const run = vi.fn(async () => {
      if (fail) throw new Error('falhou');
    });
    const onError = vi.fn();
    const s = createSyncScheduler({ run, onError });
    s.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onError).toHaveBeenCalledTimes(1);
    // 1 falha → espera 6 min
    await vi.advanceTimersByTimeAsync(3 * MIN);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3 * MIN);
    expect(run).toHaveBeenCalledTimes(2);
    fail = false;
    // 2 falhas → espera 12 min
    await vi.advanceTimersByTimeAsync(12 * MIN);
    expect(run).toHaveBeenCalledTimes(3);
    // sucesso → volta a 3 min
    await vi.advanceTimersByTimeAsync(3 * MIN);
    expect(run).toHaveBeenCalledTimes(4);
    s.stop();
    vi.useRealTimers();
  });

  it('respeita limites do intervalo configurado', () => {
    const s = createSyncScheduler({ run: async () => {}, intervalMinutes: 0 });
    expect(s.intervalMs).toBe(1 * MIN);
    s.setInterval(500);
    expect(s.intervalMs).toBe(60 * MIN);
  });

  it('informa o horário da próxima verificação e reinicia a contagem após "sincronizar agora"', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const run = vi.fn().mockResolvedValue(undefined);
    const onSchedule = vi.fn();
    const s = createSyncScheduler({ run, onSchedule });
    s.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.nextRunAt).toBe(3 * MIN);
    await vi.advanceTimersByTimeAsync(2 * MIN);
    await s.trigger('manual');
    expect(run).toHaveBeenCalledTimes(2);
    expect(s.nextRunAt).toBe(5 * MIN);
    expect(onSchedule).toHaveBeenCalledWith(null);
    s.stop();
    expect(s.nextRunAt).toBeNull();
    vi.useRealTimers();
  });
});
