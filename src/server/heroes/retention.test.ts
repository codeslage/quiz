import { afterEach, expect, it, vi } from 'vitest';
import { log } from '../log.ts';
import { startHeroesRetention } from './retention.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each([
  ['mit eigenem Intervall', 1_000],
  ['im Tagesrhythmus', undefined],
] as const)('startHeroesRetention läuft sofort und %s trotz Fehler bis zum Stopp', async (_, intervalMs) => {
  vi.useFakeTimers();
  const interval = intervalMs ?? 86_400_000;
  const transaction = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ groups: 1, contacts: 2, savedGames: 3 });
  const error = vi.spyOn(log, 'error').mockImplementation(() => undefined);
  const info = vi.spyOn(log, 'info').mockImplementation(() => undefined);

  const stop = startHeroesRetention({ orm: { transaction } }, intervalMs);
  expect(transaction).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(interval - 1);
  expect(error).toHaveBeenCalledExactlyOnceWith('heroes retention failed', { error: 'offline' });
  expect(info).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(1);
  expect(info).toHaveBeenCalledExactlyOnceWith('heroes retention', { groups: 1, contacts: 2, savedGames: 3 });
  await vi.advanceTimersByTimeAsync(interval);
  expect(info).toHaveBeenCalledTimes(2);
  stop();
  await vi.advanceTimersByTimeAsync(interval);
  expect(transaction).toHaveBeenCalledTimes(3);
});
