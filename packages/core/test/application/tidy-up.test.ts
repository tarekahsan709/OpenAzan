import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aPlay, MORNING, secondsAfter } from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('TidyUp', () => {
  it('forgets plays after a month', async () => {
    const house = createHousehold();
    await house.ports.plays.add(
      aPlay({ dueAt: secondsAfter(MORNING, -31 * 24 * 60 * 60) }),
    );

    await house.tidyUp.run();

    expect(house.db.plays.size).toBe(0);
  });

  it('has expired tokens removed as well', async () => {
    const house = createHousehold();

    await house.tidyUp.run();

    expect(house.db.tokensTidiedTimes).toBe(1);
  });
});
