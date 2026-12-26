import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runEveryMinute } from '../support/every-minute.ts';
import { aPlay, LISTENER, MORNING, secondsAfter } from '../support/fixtures.ts';
import { createHousehold, type Household } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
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
    ['still-busy', (house: Household) => house.startTest.run(LISTENER.id)],
    ['not-linked', (house: Household) => house.accounts.disconnectAlexa(LISTENER.id)],
    ['no-recording', (house: Household) => house.ports.recordings.withdraw('standard')],
  ])('refuses with "%s"', async (reason, prepare) => {
    const house = createHousehold();
    await prepare(house);
    vi.setSystemTime(secondsAfter(MORNING, 5));

    expect(await house.startTest.run(LISTENER.id)).toEqual({ kind: 'refused', reason });
  });

  it('waits until a missed azan has been given up, because they share the sensor', async () => {
    const house = createHousehold();
    house.alexa.unplugged.add('kitchen');
    await house.ports.plays.add(aPlay({ dueAt: MORNING }));
    await runEveryMinute(house, secondsAfter(MORNING, -20), 0);
    vi.setSystemTime(secondsAfter(MORNING, 100));

    expect(await house.startTest.run(LISTENER.id)).toEqual({
      kind: 'refused',
      reason: 'still-busy',
    });

    await house.ports.plays.close(aPlay().id, 'missed');
    vi.setSystemTime(secondsAfter(MORNING, 200));
    expect(await house.startTest.run(LISTENER.id)).toMatchObject({ kind: 'started' });
  });

  it('does not keep anyone waiting when the sender has stopped', async () => {
    const house = createHousehold();
    house.alexa.unplugged.add('kitchen');
    const result = await house.startTest.run(LISTENER.id);
    if (result.kind !== 'started') throw new Error(result.reason);

    vi.setSystemTime(secondsAfter(MORNING, 95));

    expect(await house.startTest.progress(result.id)).toMatchObject({ state: 'silent' });
  });

  it('says so when Alexa turns out to have disconnected', async () => {
    const house = createHousehold();
    house.alexa.unlinked.add(LISTENER.id);

    const result = await house.startTest.run(LISTENER.id);

    expect(result).toEqual({ kind: 'refused', reason: 'not-linked' });
  });
});
