import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type TimingPolicy } from '../../src/index.ts';
import {
  aPlay,
  DUE,
  LISTENER,
  listenerNamed,
  LONDON,
  CAIRO,
  NEW_YORK,
  MORNING,
  secondsAfter,
  TIMING,
} from '../support/fixtures.ts';
import { createHousehold, dueAt, slots } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
});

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

  it("does not let one listener's failure stop everyone else's plan", async () => {
    const other = listenerNamed('listener-2');
    const house = createHousehold({ listeners: [LISTENER, other] });
    const { plays } = house.ports;
    const schedule = plays.schedule.bind(plays);
    vi.spyOn(plays, 'schedule').mockImplementation((id, ...rest) =>
      id === LISTENER.id ? Promise.reject(new Error('no')) : schedule(id, ...rest),
    );

    await house.planAzans.renew();

    expect(house.db.listeners.get(other.id)?.plannedUntil).toBeDefined();
    expect(house.db.listeners.get(LISTENER.id)?.plannedUntil).toBeUndefined();
  });

  it('starts the next run with whoever has waited longest', async () => {
    const house = createHousehold({ listeners: [LISTENER, listenerNamed('listener-2')] });
    await house.ports.listeners.beginPlan(LISTENER.id, MORNING);

    const due = await house.ports.listeners.listNeedingPlan(DUE, 1, 1);

    expect(due).toEqual(['listener-2']);
  });

  it('plans for the city a listener has just moved to, not the one they had', async () => {
    const house = createHousehold();
    const { listeners } = house.ports;
    const list = listeners.listNeedingPlan.bind(listeners);
    vi.spyOn(listeners, 'listNeedingPlan').mockImplementation(async (...request) => {
      const due = await list(...request);
      await listeners.update(LISTENER.id, { city: CAIRO, prayers: ['maghrib'] });
      return due;
    });

    await house.planAzans.renew();

    expect(slots(house).every((slot) => slot.endsWith('maghrib'))).toBe(true);
    // The sun sets in Cairo at about 17:00, which is 15:00 UTC.
    expect(dueAt(house, '2026-12-25/maghrib')?.getUTCHours()).toBe(15);
  });

  it('plans the far north too, where the sun may not rise at all', async () => {
    const tromso = {
      ...LONDON,
      latitude: 69.65,
      longitude: 18.96,
      timeZone: 'Europe/Oslo',
    };
    const house = createHousehold({
      listeners: [listenerNamed('north', { city: tromso })],
    });

    await house.planAzans.renew();

    expect(slots(house)).toContain('2026-12-26/maghrib');
  });

  it('plays the rest of the day for someone who travels west, but never the same azan twice', async () => {
    const house = createHousehold();
    // Asr was at 13:40 in London, and will be at 14:20 in New York, five and a half hours on.
    vi.setSystemTime(new Date('2026-12-25T17:30:00Z'));
    const { plays } = house.ports;
    await plays.add({
      ...aPlay({ outcome: 'played' }, 'asr'),
      dueAt: new Date('2026-12-25T13:40:00Z'),
    });
    await plays.add({
      ...aPlay({ outcome: 'played' }, 'maghrib'),
      dueAt: new Date('2026-12-25T15:56:00Z'),
    });

    await house.accounts.change(LISTENER.id, { city: NEW_YORK });

    expect(dueAt(house, '2026-12-25/asr')?.toISOString()).toMatch(/T19:\d\d/);
    expect(dueAt(house, '2026-12-25/maghrib')?.toISOString()).toMatch(/T21:\d\d/);
  });

  it('does not repeat an azan after a small correction of the city', async () => {
    const house = createHousehold();
    const heard = new Date('2026-12-25T13:40:00Z');
    await house.ports.plays.add({ ...aPlay({ outcome: 'played' }, 'asr'), dueAt: heard });
    vi.setSystemTime(secondsAfter(heard, 60));

    // Cardiff is a few degrees west, so its Asr comes about twelve minutes later.
    await house.accounts.change(LISTENER.id, {
      city: { ...LONDON, name: 'Cardiff', longitude: -3.18 },
    });

    expect(dueAt(house, '2026-12-25/asr')).toEqual(heard);
  });

  it('never repeats an azan because an admin has changed the rules', async () => {
    const house = createHousehold();
    const heard = new Date('2026-06-20T16:25:00Z');
    vi.setSystemTime(secondsAfter(heard, 600));
    const slot = '2026-06-20/asr';
    const asr = { ...aPlay({ outcome: 'played' }, 'asr'), dueAt: heard };
    await house.ports.plays.add({ ...asr, id: { ...asr.id, slot } });

    // Hanafi Asr comes more than an hour later than the standard one in summer.
    const hanafi = { standard: { ...TIMING, asr: 'hanafi' as const }, countries: {} };
    await house.ports.policies.publish(hanafi, new Date());
    await house.planAzans.renew();
    await house.accounts.change(LISTENER.id, { prayers: ['asr', 'isha'] });

    expect(dueAt(house, slot)).toEqual(heard);
  });
});
