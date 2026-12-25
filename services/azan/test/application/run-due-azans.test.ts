import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startDelays, type Play } from '../../src/domain/play.ts';
import { aPlay, DUE, HOME, homeNamed, secondsAfter } from '../support/fixtures.ts';
import { createHousehold } from '../support/household.ts';

type Household = ReturnType<typeof createHousehold>;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Starts a run every minute, as the scheduler does, whether or not the last has finished. */
async function runEveryMinute(house: Household, from: Date, minutes: number) {
  vi.setSystemTime(from);
  const failures: unknown[] = [];
  for (let minute = 0; minute < minutes; minute += 1) {
    house.runDueAzans.run().catch((error: unknown) => failures.push(error));
    await vi.advanceTimersByTimeAsync(60_000);
  }
  await vi.advanceTimersByTimeAsync(120_000);
  return failures;
}

async function planned(house: Household, ...plays: Play[]) {
  for (const play of plays) await house.plays.plan(play);
}

const motionTimes = ({ alexa }: Household) =>
  alexa.events.filter(({ state }) => state === 'motion').map(({ at }) => at);

describe('RunDueAzans', () => {
  it.each([0, 1, 5, 21, 39, 59])(
    'trips the sensor on the second when runs start %i seconds past the minute',
    async (offset) => {
      const house = createHousehold();
      await planned(house, aPlay());

      await runEveryMinute(house, secondsAfter(DUE, offset - 180), 8);

      expect(motionTimes(house)).toEqual([DUE]);
      expect(house.plays.all()).toMatchObject([{ outcome: 'played' }]);
    },
  );

  it('leaves the sensor at rest, ready for the next prayer', async () => {
    const house = createHousehold();
    await planned(house, aPlay());

    await runEveryMinute(house, secondsAfter(DUE, -20), 5);

    expect(house.alexa.events).toEqual([
      { homeId: HOME.id, state: 'motion', at: DUE },
      { homeId: HOME.id, state: 'no-motion', at: secondsAfter(DUE, 30) },
    ]);
  });

  it('plays once on every speaker', async () => {
    const house = createHousehold({ speakers: ['kitchen', 'bedroom'] });
    await planned(house, aPlay());

    await runEveryMinute(house, secondsAfter(DUE, -20), 5);

    expect(house.alexa.heard.map(({ speaker }) => speaker)).toEqual([
      'kitchen',
      'bedroom',
    ]);
  });

  it('retries once when the first event is lost, and the azan still plays', async () => {
    const house = createHousehold();
    await planned(house, aPlay());
    house.alexa.losses.push('motion');

    const failures = await runEveryMinute(house, secondsAfter(DUE, -20), 6);

    expect(failures).toHaveLength(1);
    expect(motionTimes(house)).toEqual([secondsAfter(DUE, 60)]);
    expect(house.plays.all()).toMatchObject([{ outcome: 'played' }]);
  });

  it('plays the next azan on time after a "no motion" report is lost', async () => {
    const house = createHousehold();
    const nextDue = secondsAfter(DUE, 20 * 60);
    await planned(house, aPlay(), { ...aPlay({}, 'asr'), dueAt: nextDue });
    house.alexa.losses.push('no-motion');

    await runEveryMinute(house, secondsAfter(DUE, -20), 25);

    const [, next] = house.plays.all();
    expect(startDelays(next!)).toEqual({ kitchen: 3000 });
  });

  it('does not replay on a working speaker because another is unplugged', async () => {
    const house = createHousehold({ speakers: ['kitchen', 'bedroom'] });
    await planned(house, aPlay());
    house.alexa.unplugged.add('bedroom');

    await runEveryMinute(house, secondsAfter(DUE, -20), 6);

    expect(motionTimes(house)).toHaveLength(1);
    expect(house.alexa.heard).toHaveLength(1);
  });

  it('marks the azan missed when no speaker answers', async () => {
    const house = createHousehold();
    await planned(house, aPlay());
    house.alexa.unplugged.add('kitchen');

    await runEveryMinute(house, secondsAfter(DUE, -20), 6);

    expect(motionTimes(house)).toHaveLength(2);
    expect(house.plays.all()).toMatchObject([{ outcome: 'missed' }]);
  });

  it('stays silent after an outage instead of playing late', async () => {
    const house = createHousehold();
    await planned(house, aPlay());

    await runEveryMinute(house, secondsAfter(DUE, 20 * 60), 3);

    expect(house.alexa.events).toEqual([]);
    expect(house.plays.all()).toMatchObject([{ outcome: 'missed' }]);
  });

  it('forgets a home that has turned the skill off', async () => {
    const house = createHousehold();
    await planned(house, aPlay());
    house.alexa.unlinked.add(HOME.id);

    const failures = await runEveryMinute(house, secondsAfter(DUE, -20), 3);

    expect(failures).toEqual([]);
    expect(await house.homes.list()).toEqual([]);
    expect(house.plays.all()).toEqual([]);
  });

  it("does not let one home's failure stop another's azan", async () => {
    const other = homeNamed('home-2');
    const house = createHousehold({ homes: [HOME, other] });
    const play = aPlay();
    await planned(house, play, { ...play, id: { ...play.id, homeId: other.id } });
    house.alexa.losses.push('motion');

    const failures = await runEveryMinute(house, secondsAfter(DUE, -20), 6);

    expect(failures).toHaveLength(1);
    expect(motionTimes(house)).toEqual([DUE, secondsAfter(DUE, 60)]);
    expect(house.plays.all().every(({ outcome }) => outcome === 'played')).toBe(true);
  });
});
