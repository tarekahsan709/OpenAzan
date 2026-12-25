import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runEveryMinute } from '../support/every-minute.ts';
import { aPlay, DUE, LISTENER, MORNING, secondsAfter } from '../support/fixtures.ts';
import { createHousehold, type Household } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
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

  it('blames no speaker when we never got through to Alexa', async () => {
    const house = createHousehold();
    await azanOnDay(house, 0);
    const slot = '2026-12-26/dhuhr';
    await house.ports.plays.add({
      ...aPlay({ dueAt: nextDay(1) }),
      id: { listenerId: LISTENER.id, slot },
    });

    // The sender was down at the prayer time, and only comes back later.
    await runEveryMinute(house, secondsAfter(nextDay(1), 20 * 60), 3);

    expect(house.db.plays.get(`${LISTENER.id}/${slot}`)).toMatchObject({
      outcome: 'missed',
    });
    expect(house.emails).toEqual([]);
    expect([...house.db.speakers.values()][0]).not.toHaveProperty('silentSince');
  });

  it('tries the email again at the next missed azan if it could not be sent', async () => {
    const house = createHousehold();
    await azanOnDay(house, 0);
    house.alexa.unplugged.add('kitchen');
    house.mailServer.isDown = true;
    await azanOnDay(house, 1);

    house.mailServer.isDown = false;
    await azanOnDay(house, 2);

    expect(house.emails).toHaveLength(1);
  });

  it('blames no speaker for an outage of Alexa, also when it ends just after the azan', async () => {
    const house = createHousehold();
    await azanOnDay(house, 0);
    const slot = '2026-12-26/dhuhr';
    await house.ports.plays.add({
      ...aPlay({ dueAt: nextDay(1) }),
      id: { listenerId: LISTENER.id, slot },
    });
    house.alexa.losses.push('motion', 'motion');

    await runEveryMinute(house, secondsAfter(nextDay(1), -20), 5);

    expect(house.db.plays.get(`${LISTENER.id}/${slot}`)).toMatchObject({
      outcome: 'missed',
      clearedAt: [expect.any(Date), expect.any(Date)],
    });
    expect(house.emails).toEqual([]);
  });
});
