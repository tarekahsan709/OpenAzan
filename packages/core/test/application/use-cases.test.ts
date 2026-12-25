import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRAYERS } from '@openazan/times';
import {
  nextSetupStep,
  UnknownAccountError,
  type City,
  type ListenerId,
  type TimingPolicy,
} from '../../src/index.ts';
import { runEveryMinute } from '../support/every-minute.ts';
import {
  aPlay,
  DUE,
  linkFor,
  LISTENER,
  listenerNamed,
  LONDON,
  secondsAfter,
  TIMING,
} from '../support/fixtures.ts';
import { createHousehold, type Household } from '../support/household.ts';

const MORNING = new Date('2026-12-25T09:00:00Z');
const CAIRO: City = {
  name: 'Cairo',
  country: 'EG',
  latitude: 30.06,
  longitude: 31.25,
  timeZone: 'Africa/Cairo',
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
});

const slots = ({ db }: Household) => [...db.plays.values()].map(({ id }) => id.slot);
const dueAt = ({ db }: Household, slot: string) =>
  [...db.plays.values()].find(({ id }) => id.slot === slot)?.dueAt;

describe('PlanAzans', () => {
  it('plans the rest of today and the days after', async () => {
    const house = createHousehold();

    await house.planAzans.renew();

    expect(slots(house).slice(0, 5)).toEqual([
      '2026-12-25/dhuhr',
      '2026-12-25/asr',
      '2026-12-25/maghrib',
      '2026-12-25/isha',
      '2026-12-26/fajr',
    ]);
    expect(slots(house).at(-1)).toBe('2026-12-28/isha');
  });

  it('leaves a listener alone while their plan is fresh', async () => {
    const house = createHousehold();
    await house.planAzans.renew();
    const schedule = vi.spyOn(house.ports.plays, 'schedule');

    await house.planAzans.renew();
    expect(schedule).not.toHaveBeenCalled();

    vi.setSystemTime(secondsAfter(MORNING, 25 * 60 * 60));
    await house.planAzans.renew();
    expect(schedule).toHaveBeenCalledOnce();
  });

  it("applies the admin's change from the next Fajr, not in the middle of a day", async () => {
    const house = createHousehold();
    await house.planAzans.renew();
    const today = dueAt(house, '2026-12-25/asr')!;
    const tomorrow = dueAt(house, '2026-12-26/asr')!;

    await house.ports.policies.publish(
      { standard: { ...TIMING, offsets: { asr: 10 } }, countries: {} },
      MORNING,
    );
    await house.planAzans.renew();

    expect(dueAt(house, '2026-12-25/asr')).toEqual(today);
    expect(dueAt(house, '2026-12-26/asr')).toEqual(secondsAfter(tomorrow, 600));
  });

  it("uses the rule of the listener's country", async () => {
    const policy: TimingPolicy = {
      standard: TIMING,
      countries: { EG: { ...TIMING, offsets: { asr: 10 } } },
    };
    const egyptian = listenerNamed('egyptian', { city: CAIRO });
    const house = createHousehold({ listeners: [egyptian] });
    await house.planAzans.renew();
    const before = dueAt(house, '2026-12-27/asr')!;

    await house.ports.policies.publish(policy, MORNING);
    await house.planAzans.renew();

    expect(dueAt(house, '2026-12-27/asr')).toEqual(secondsAfter(before, 600));
  });

  it('plans nothing for someone who has not linked Alexa', async () => {
    const house = createHousehold();
    house.db.links.clear();

    await house.planAzans.renew();
    await house.planAzans.startAfresh(LISTENER.id);

    expect(slots(house)).toEqual([]);
  });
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
});

describe('Accounts', () => {
  it('moves the azans at once when a listener changes city', async () => {
    const house = createHousehold();
    await house.planAzans.renew();
    const inLondon = dueAt(house, '2026-12-25/asr')!;

    await house.accounts.change(LISTENER.id, { city: CAIRO });

    expect(dueAt(house, '2026-12-25/asr')!.getTime()).toBeLessThan(inLondon.getTime());
  });

  it('drops the prayers a listener switches off', async () => {
    const house = createHousehold();
    await house.planAzans.renew();

    await house.accounts.change(LISTENER.id, {
      prayers: PRAYERS.filter((prayer) => prayer !== 'fajr'),
    });

    expect(slots(house).some((slot) => slot.endsWith('fajr'))).toBe(false);
    expect(slots(house)).toContain('2026-12-25/dhuhr');
  });

  it("follows a listener's email address, so that alerts reach them", async () => {
    const { accounts, ports } = createHousehold();
    const identity = { accountHash: LISTENER.id, email: 'new@example.com' };

    expect(await accounts.recognise(identity)).toEqual({
      ...LISTENER,
      email: 'new@example.com',
    });
    expect(await ports.listeners.find(LISTENER.id)).toMatchObject({
      email: 'new@example.com',
    });
    expect(
      await accounts.recognise({ ...identity, accountHash: 'stranger' }),
    ).toBeUndefined();
  });

  it('gives back the same account when someone signs up twice', async () => {
    const { accounts } = createHousehold({ listeners: [] });
    const details = {
      accountHash: 'hash',
      email: 'a@example.com',
      locale: 'ar',
    } as const;

    const first = await accounts.signUp(details);

    expect(first).toMatchObject({ locale: 'ar', consentedAt: MORNING });
    expect((await accounts.signUp(details)).id).toBe(first.id);
  });

  it('exports everything but credentials', async () => {
    const { accounts } = createHousehold();

    const text = JSON.stringify(await accounts.exportData(LISTENER.id));

    expect(text).toContain(LISTENER.email);
    expect(text).not.toContain(linkFor(LISTENER.id).credentials.accessToken);
  });

  it('leaves nothing behind when a listener deletes their account', async () => {
    const house = createHousehold();
    await house.planAzans.renew();
    await house.ports.speakers.remember(LISTENER.id, 'kitchen', MORNING);

    await house.accounts.delete(LISTENER.id);

    const { listeners, links, speakers, plays, tokens } = house.db;
    expect([listeners, links, speakers, plays, tokens].map(({ size }) => size)).toEqual([
      0, 0, 0, 0, 0,
    ]);
  });
});

describe('LinkAlexa', () => {
  it('stores the credentials and plans straight away', async () => {
    const house = createHousehold();
    house.db.links.clear();

    await house.linkAlexa.run(LISTENER.id, 'code', 'FE');

    expect(house.db.links.get(LISTENER.id)).toMatchObject({ region: 'FE' });
    expect(slots(house)).not.toEqual([]);
  });

  it('refuses a token we did not give out', async () => {
    const { linkAlexa } = createHousehold();

    await expect(linkAlexa.run('stranger', 'code', 'EU')).rejects.toThrow(
      UnknownAccountError,
    );
  });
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

describe('StartTest', () => {
  it('plays on the speakers at once and reports back', async () => {
    const house = createHousehold();

    const result = await house.startTest.run(LISTENER.id);
    if (result.kind !== 'started') throw new Error(result.reason);
    expect(await house.startTest.progress(result.id)).toMatchObject({ state: 'waiting' });

    await vi.advanceTimersByTimeAsync(4000);
    expect(await house.startTest.progress(result.id)).toEqual({
      state: 'heard',
      deviceIds: ['kitchen'],
    });
  });

  it('says so within about a minute if no speaker answers', async () => {
    const house = createHousehold();
    house.alexa.unplugged.add('kitchen');

    const result = await house.startTest.run(LISTENER.id);
    if (result.kind !== 'started') throw new Error(result.reason);
    await runEveryMinute(house, secondsAfter(MORNING, 10), 1);

    expect(await house.startTest.progress(result.id)).toMatchObject({ state: 'silent' });
  });

  it('leaves the sensor ready for the next azan', async () => {
    const house = createHousehold();
    await house.startTest.run(LISTENER.id);

    await runEveryMinute(house, secondsAfter(MORNING, 20), 2);

    expect(house.alexa.events.map(({ state }) => state)).toEqual(['motion', 'no-motion']);
    expect(house.emails).toEqual([]);
  });

  it('stays out of the way of a real azan', async () => {
    const house = createHousehold();
    await house.ports.plays.add(aPlay({ dueAt: secondsAfter(MORNING, 90) }));

    expect(await house.startTest.run(LISTENER.id)).toEqual({
      kind: 'refused',
      reason: 'azan-is-near',
    });
  });

  it.each([
    ['just-played', (house: Household) => house.startTest.run(LISTENER.id)],
    ['not-linked', (house: Household) => house.unlinkAlexa.run(LISTENER.id)],
    ['no-recording', (house: Household) => house.ports.recordings.withdraw('standard')],
  ])('refuses with "%s"', async (reason, prepare) => {
    const house = createHousehold();
    await prepare(house);
    vi.setSystemTime(secondsAfter(MORNING, 5));

    expect(await house.startTest.run(LISTENER.id)).toEqual({ kind: 'refused', reason });
  });
});

describe('missed azans', () => {
  const nextDay = (days: number) => secondsAfter(DUE, days * 24 * 60 * 60);

  async function azanOnDay(house: Household, days: number) {
    const slot = `2026-12-${25 + days}/dhuhr`;
    await house.ports.plays.add({
      ...aPlay({ dueAt: nextDay(days) }),
      id: { listenerId: LISTENER.id, slot },
    });
    await runEveryMinute(house, secondsAfter(nextDay(days), -20), 5);
  }

  it('emails once per outage, naming the speaker, and again only after it recovers', async () => {
    const house = createHousehold({ speakers: ['kitchen', 'bedroom'] });
    await azanOnDay(house, 0);
    expect(house.emails).toEqual([]);

    house.alexa.unplugged.add('bedroom');
    await azanOnDay(house, 1);
    await azanOnDay(house, 2);
    expect(house.emails).toHaveLength(1);
    expect(house.emails[0]!.missed.speakers.map(({ deviceId }) => deviceId)).toEqual([
      'bedroom',
    ]);

    house.alexa.unplugged.clear();
    await azanOnDay(house, 3);
    house.alexa.unplugged.add('bedroom');
    await azanOnDay(house, 4);
    expect(house.emails).toHaveLength(2);
  });

  it('respects a listener who has turned emails off, but still notes the silence', async () => {
    const quiet = { ...LISTENER, emailAlerts: false };
    const house = createHousehold({ listeners: [quiet] });
    await azanOnDay(house, 0);
    house.alexa.unplugged.add('kitchen');

    await azanOnDay(house, 1);

    expect(house.emails).toEqual([]);
    expect([...house.db.speakers.values()]).toMatchObject([{ silentSince: nextDay(1) }]);
  });
});

describe('GetOverview', () => {
  it("shows today's times, the next prayer and how each speaker did", async () => {
    const house = createHousehold({ speakers: ['kitchen', 'bedroom'] });
    await house.ports.speakers.remember(LISTENER.id, 'kitchen', MORNING);
    await house.ports.speakers.remember(LISTENER.id, 'bedroom', MORNING);
    house.alexa.unplugged.add('bedroom');
    await house.ports.plays.add(aPlay());
    await runEveryMinute(house, secondsAfter(DUE, -20), 4);

    const overview = await house.getOverview.run(LISTENER.id);

    expect(overview).toMatchObject({
      isLinked: true,
      times: { next: { prayer: 'asr' } },
    });
    expect(overview!.times!.today).toHaveLength(5);
    expect(overview!.history.map(({ speakers }) => speakers)).toMatchObject([
      [{ state: 'played' }, { state: 'missed' }],
    ]);
  });

  it('knows nobody by an unknown ID', async () => {
    expect(await createHousehold().getOverview.run('x' as ListenerId)).toBeUndefined();
  });
});

describe('nextSetupStep', () => {
  const speaker = {
    id: 's',
    listenerId: LISTENER.id,
    deviceId: 'kitchen',
    firstSeenAt: MORNING,
  } as never;

  it('leads from the city to a named speaker', () => {
    const { city: _, ...newcomer } = LISTENER;
    const link = linkFor(LISTENER.id);

    expect(nextSetupStep(newcomer, undefined, [])).toBe('city');
    expect(nextSetupStep(LISTENER, undefined, [])).toBe('link');
    expect(nextSetupStep(LISTENER, link, [])).toBe('routine');
    expect(nextSetupStep(LISTENER, link, [speaker])).toBe('name');
    expect(
      nextSetupStep(LISTENER, link, [
        { ...(speaker as object), name: 'Kitchen' } as never,
      ]),
    ).toBeUndefined();
  });
});

describe('CheckHealth', () => {
  it('is well while the sender runs and everything is published', async () => {
    const house = createHousehold();
    await house.runDueAzans.run();

    expect(await house.checkHealth.run()).toEqual({ problems: [], lastBeat: MORNING });
  });

  it('names every problem', async () => {
    const house = createHousehold();
    await house.runDueAzans.run();
    house.db.policy = undefined;
    house.db.recordings.clear();
    vi.setSystemTime(secondsAfter(MORNING, 6 * 60));

    expect((await house.checkHealth.run()).problems).toEqual([
      'sender-stopped',
      'no-timing',
      'no-recording',
    ]);
  });
});
