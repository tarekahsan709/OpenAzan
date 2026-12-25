import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aPlay,
  DUE,
  LISTENER,
  listenerNamed,
  LONDON,
  MORNING,
  secondsAfter,
} from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('OpenSkill', () => {
  it('names the next prayer when nothing is due', async () => {
    const { openSkill } = createHousehold();

    expect(await openSkill.run(LISTENER.id, 'kitchen')).toMatchObject({
      kind: 'next-prayer',
      next: { prayer: 'dhuhr' },
      city: LONDON,
    });
  });

  it('names the azan they will hear, not one they have switched off', async () => {
    const onlyFajr = { ...LISTENER, prayers: ['fajr'] as const };
    const { openSkill } = createHousehold({ listeners: [onlyFajr] });

    expect(await openSkill.nextPrayer(LISTENER.id)).toMatchObject({
      next: { prayer: 'fajr', date: { day: 26 } },
    });
  });

  it('falls back to the standard recording if there is none for Fajr', async () => {
    const house = createHousehold();
    house.db.recordings.delete('fajr');
    await house.ports.plays.add(aPlay({ trippedAt: [DUE] }, 'fajr'));
    vi.setSystemTime(secondsAfter(DUE, 2));

    expect(await house.openSkill.run(LISTENER.id, 'kitchen')).toMatchObject({
      kind: 'play',
      url: 'https://audio.example/standard.mp3',
    });
  });

  it('says what is missing before setup is finished', async () => {
    const { city: _, ...newcomer } = listenerNamed('newcomer');
    const { openSkill } = createHousehold({ listeners: [newcomer] });

    expect(await openSkill.run('newcomer', 'kitchen')).toEqual({ kind: 'not-set-up' });
    expect(await openSkill.run('stranger', 'kitchen')).toEqual({ kind: 'not-linked' });
  });
});
