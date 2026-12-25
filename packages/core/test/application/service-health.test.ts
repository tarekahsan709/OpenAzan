import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ListenerId } from '../../src/index.ts';
import { aPlay, MORNING, secondsAfter } from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('CheckHealth', () => {
  it('is well while the sender runs and everything is published', async () => {
    const house = createHousehold();
    await house.runDueAzans.run();
    await house.planAzans.renew();

    expect(await house.checkHealth.run()).toEqual({
      problems: [],
      senderLastRan: MORNING,
    });
  });

  it('names every problem', async () => {
    const house = createHousehold();
    await house.runDueAzans.run();
    house.db.policy = undefined;
    house.db.recordings.clear();
    vi.setSystemTime(secondsAfter(MORNING, 61 * 60));

    expect((await house.checkHealth.run()).problems).toEqual([
      'sender-stopped',
      'planner-stopped',
      'no-timing',
      'no-recording',
    ]);
  });

  it('notices when azans go out but nobody hears one', async () => {
    const house = createHousehold();
    await house.runDueAzans.run();
    await house.planAzans.renew();
    for (let index = 0; index < 20; index += 1) {
      await house.ports.plays.add({
        ...aPlay({ dueAt: secondsAfter(MORNING, -3600), outcome: 'missed' }),
        id: { listenerId: `listener-${index}` as ListenerId, slot: '2026-12-25/fajr' },
      });
    }

    expect((await house.checkHealth.run()).problems).toEqual(['nothing-plays']);
  });
});
