import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PRAYERS } from '@openazan/times';
import { startDelays } from '../../src/index.ts';
import { LISTENER } from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

const MINUTES_PER_DAY = 24 * 60;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Phase 1's goal, acted out: every azan of a week, on every speaker, within a minute. */
it.each([
  ['an ordinary week', '2026-12-26T00:00:39Z'],
  ['the week summer time starts', '2026-03-26T00:00:39Z'],
  ['the week summer time ends', '2026-10-22T00:00:39Z'],
  ['midsummer, when nights barely get dark', '2026-06-18T00:00:39Z'],
])('plays every azan on time in %s', { timeout: 60_000 }, async (_, start) => {
  vi.setSystemTime(new Date(start));
  const speakers = ['kitchen', 'bedroom'];
  const house = createHousehold({ speakers });
  await house.planAzans.startAfresh(LISTENER.id);

  for (let minute = 0; minute < 7 * MINUTES_PER_DAY; minute += 1) {
    if (minute % 10 === 0) await house.planAzans.renew();
    void house.runDueAzans.run();
    await vi.advanceTimersByTimeAsync(60_000);
  }

  const closed = [...house.db.plays.values()].filter(({ outcome }) => outcome);
  expect(closed).toHaveLength(7 * PRAYERS.length);
  expect(house.alexa.heard).toHaveLength(closed.length * speakers.length);

  for (const play of closed) {
    const delays = Object.values(startDelays(play));
    expect(delays).toHaveLength(speakers.length);
    expect(Math.max(...delays)).toBeLessThan(60_000);
    expect(Math.min(...delays)).toBeGreaterThanOrEqual(0);
  }
  for (const { prayer, url } of house.alexa.heard) {
    expect(url).toContain(prayer === 'fajr' ? 'fajr' : 'standard');
  }
});
