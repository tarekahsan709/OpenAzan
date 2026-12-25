import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Play } from '../../src/index.ts';
import { runEveryMinute } from '../support/every-minute.ts';
import {
  aPlay,
  DUE,
  LISTENER,
  listenerNamed,
  secondsAfter,
  secondsLate,
} from '../support/fixtures.ts';
import { createHousehold, type Household } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

async function planned(house: Household, ...plays: Play[]) {
  for (const play of plays) await house.ports.plays.add(play);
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
      expect([...house.db.plays.values()]).toMatchObject([{ outcome: 'played' }]);
    },
  );

  it('leaves the sensor at rest, ready for the next prayer', async () => {
    const house = createHousehold();
    await planned(house, aPlay());

    await runEveryMinute(house, secondsAfter(DUE, -20), 5);

    expect(house.alexa.events).toEqual([
      { listenerId: LISTENER.id, state: 'motion', at: DUE },
      { listenerId: LISTENER.id, state: 'no-motion', at: secondsAfter(DUE, 30) },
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
    expect([...house.db.plays.values()]).toMatchObject([{ outcome: 'played' }]);
  });

  it('plays the next azan on time after a "no motion" report is lost', async () => {
    const house = createHousehold();
    const nextDue = secondsAfter(DUE, 20 * 60);
    await planned(house, aPlay(), { ...aPlay({}, 'asr'), dueAt: nextDue });
    house.alexa.losses.push('no-motion');

    await runEveryMinute(house, secondsAfter(DUE, -20), 25);

    const [, next] = [...house.db.plays.values()];
    expect(secondsLate(next!)).toEqual({ kitchen: 3 });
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
    expect([...house.db.plays.values()]).toMatchObject([{ outcome: 'missed' }]);
  });

  it('stays silent after an outage instead of playing late', async () => {
    const house = createHousehold();
    await planned(house, aPlay());

    await runEveryMinute(house, secondsAfter(DUE, 20 * 60), 3);

    expect(house.alexa.events).toEqual([]);
    expect([...house.db.plays.values()]).toMatchObject([{ outcome: 'missed' }]);
  });

  it('forgets the credentials of a listener who has turned the skill off', async () => {
    const house = createHousehold();
    await planned(house, aPlay());
    house.alexa.unlinked.add(LISTENER.id);

    const failures = await runEveryMinute(house, secondsAfter(DUE, -20), 70);

    expect(failures).toEqual([]);
    expect(house.db.links.size).toBe(0);
    expect(house.db.listeners.size).toBe(1);
    // They hear that Alexa has disconnected, and not that a speaker needs checking.
    expect(house.farewells).toHaveLength(1);
    expect(house.emails).toEqual([]);
  });

  it('reaches every home on the second, however many share a prayer time', async () => {
    const listeners = Array.from({ length: 600 }, (_, index) =>
      listenerNamed(`listener-${index}`),
    );
    const house = createHousehold({ listeners });
    const play = aPlay();
    await planned(
      house,
      ...listeners.map(({ id }) => ({
        ...play,
        id: { ...play.id, listenerId: id },
      })),
    );

    await runEveryMinute(house, secondsAfter(DUE, -30), 2);

    expect(motionTimes(house)).toHaveLength(600);
    expect(new Set(motionTimes(house).map(Number))).toEqual(new Set([DUE.getTime()]));
  });

  it("does not let one listener's failure stop another's azan", async () => {
    const other = listenerNamed('listener-2');
    const house = createHousehold({ listeners: [LISTENER, other] });
    const play = aPlay();
    await planned(house, play, { ...play, id: { ...play.id, listenerId: other.id } });
    house.alexa.losses.push('motion');

    const failures = await runEveryMinute(house, secondsAfter(DUE, -20), 6);

    expect(failures).toHaveLength(1);
    expect(motionTimes(house)).toEqual([DUE, secondsAfter(DUE, 60)]);
    expect(
      [...house.db.plays.values()].every(({ outcome }) => outcome === 'played'),
    ).toBe(true);
  });
});
