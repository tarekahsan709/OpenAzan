import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Service } from '@openazan/composition';
import { startClock } from '../src/clock.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('keeps sending every minute, even after a run that failed or is still busy', async () => {
  const send = vi
    .fn<() => Promise<void>>()
    .mockRejectedValueOnce(new Error('The database is away'))
    .mockReturnValueOnce(new Promise(() => undefined))
    .mockResolvedValue();
  const nothing = () => Promise.resolve();
  const logger = { info: vi.fn(), error: vi.fn() };
  const clock = startClock({
    planAzans: { renew: nothing },
    tidyUp: { run: nothing },
    runDueAzans: { run: send },
    ports: { logger },
  } as unknown as Service);

  await vi.advanceTimersByTimeAsync(3 * 60_000);
  clock.stop();

  expect(send).toHaveBeenCalledTimes(4);
  expect(logger.error).toHaveBeenCalledTimes(1);
});
