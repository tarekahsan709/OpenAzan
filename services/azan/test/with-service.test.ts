import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Environment } from '../src/environment.ts';
import { withService } from '../src/entrypoints/with-service.ts';

const readEnvironment = vi.hoisted(() => vi.fn<() => Promise<Environment>>());
vi.mock('../src/environment.ts', () => ({ readEnvironment }));
vi.mock('@openazan/composition', () => ({
  composeService: () => ({ close: () => Promise.resolve() }),
}));

const SETTINGS = { alexaRegion: 'EU' } as Environment;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

it('goes on with the settings it has when they cannot be read again', async () => {
  const handler = withService((_service, _request, { alexaRegion }) =>
    Promise.resolve(alexaRegion),
  );
  readEnvironment.mockRejectedValueOnce(new Error('Too many requests'));
  await expect(handler(undefined)).rejects.toThrow('Too many requests');

  readEnvironment.mockResolvedValueOnce(SETTINGS);
  expect(await handler(undefined)).toBe('EU');

  vi.advanceTimersByTime(10 * 60_000);
  readEnvironment.mockRejectedValueOnce(new Error('Too many requests'));
  expect(await handler(undefined)).toBe('EU');
  expect(readEnvironment).toHaveBeenCalledTimes(3);
});
