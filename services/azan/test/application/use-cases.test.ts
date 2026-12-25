import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkHome } from '../../src/application/link-home.ts';
import { DUE, HOME, secondsAfter, silentLogger as logger } from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(DUE);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PlanAzans', () => {
  it('plans the rest of today and the next two days', async () => {
    const { planAzans, plays } = createHousehold();
    vi.setSystemTime(new Date('2026-12-25T09:00:00Z'));

    await planAzans.forEveryHome();

    expect(plays.all().map(({ id }) => id.slot)).toEqual([
      '2026-12-25/dhuhr',
      '2026-12-25/asr',
      '2026-12-25/maghrib',
      '2026-12-25/isha',
      ...['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((name) => `2026-12-26/${name}`),
      ...['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((name) => `2026-12-27/${name}`),
    ]);
  });

  it('changes nothing when it runs again', async () => {
    const { planAzans, plays } = createHousehold();
    await planAzans.forEveryHome();
    const before = plays.all();

    await planAzans.forEveryHome();

    expect(plays.all()).toEqual(before);
  });
});

describe('LinkHome', () => {
  it('saves the home and plans its azans straight away', async () => {
    const { homes, plays, planAzans } = createHousehold({ homes: [] });
    const linkHome = new LinkHome({
      identifier: { identify: () => Promise.resolve(HOME.id) },
      credentials: { exchange: () => Promise.resolve(HOME.credentials) },
      homes,
      planAzans,
      logger,
    });

    await linkHome.run('account-token', 'code');

    expect(await homes.list()).toEqual([HOME]);
    expect(plays.all().length).toBeGreaterThan(0);
  });
});

describe('OpenSkill', () => {
  it('names the next prayer when nothing is due', async () => {
    const { openSkill } = createHousehold();
    vi.setSystemTime(secondsAfter(DUE, 60 * 60));

    expect(await openSkill.run(HOME.id, 'kitchen')).toMatchObject({
      kind: 'next-prayer',
      next: { prayer: 'asr' },
    });
  });

  it('resumes only a play that is still stored', async () => {
    const { openSkill, planAzans, plays } = createHousehold();
    await planAzans.forEveryHome();
    const [play] = plays.all();

    expect(await openSkill.resume(play!.id)).toBe('https://audio.example/standard.mp3');

    await plays.removeAll(HOME.id);
    expect(await openSkill.resume(play!.id)).toBeUndefined();
  });
});
