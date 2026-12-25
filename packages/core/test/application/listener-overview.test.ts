import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ListenerId } from '../../src/index.ts';
import { runEveryMinute } from '../support/every-minute.ts';
import {
  aPlay,
  DUE,
  LISTENER,
  MORNING,
  secondsAfter,
  TIMING,
} from '../support/fixtures.ts';
import { createHousehold, dueAt } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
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
      schedule: { next: { prayer: 'asr' } },
    });
    expect(overview!.schedule!.today).toHaveLength(5);
    expect(overview!.history.map(({ speakers }) => speakers)).toMatchObject([
      [{ state: 'played' }, { state: 'missed' }],
    ]);
  });

  it('knows nobody by an unknown ID', async () => {
    expect(await createHousehold().getOverview.run('x' as ListenerId)).toBeUndefined();
  });

  it('shows the time an azan is planned for, also after the admin changes the rules', async () => {
    const house = createHousehold();
    await house.planAzans.renew();
    const planned = dueAt(house, '2026-12-25/asr')!;
    await house.ports.policies.publish(
      { standard: { ...TIMING, offsets: { asr: 20 } }, countries: {} },
      MORNING,
    );
    await house.planAzans.renew();
    vi.setSystemTime(secondsAfter(DUE, 60));

    const overview = await house.getOverview.run(LISTENER.id);

    expect(overview?.schedule?.next).toMatchObject({ prayer: 'asr', at: planned });
  });

  it('counts down to an azan the listener will hear', async () => {
    const onlyFajr = { ...LISTENER, prayers: ['fajr'] as const };
    const house = createHousehold({ listeners: [onlyFajr] });

    const overview = await house.getOverview.run(LISTENER.id);

    expect(overview?.schedule?.next).toMatchObject({ prayer: 'fajr' });
    expect(overview?.schedule?.today).toHaveLength(5);
  });
});
