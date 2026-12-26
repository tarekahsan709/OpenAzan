import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnknownAccountError } from '../../src/index.ts';
import { LISTENER, MORNING } from '../support/fixtures.ts';
import { createHousehold, slots } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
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

  it('withdraws the token of an Alexa that was connected before', async () => {
    const house = createHousehold();
    house.db.tokens.set('newer', LISTENER.id);

    await house.linkAlexa.run('newer', 'code', 'EU');

    expect([...house.db.tokens.keys()]).toEqual(['newer']);
  });

  it('forgets the speakers of an earlier link, but not when Alexa repeats itself', async () => {
    const house = createHousehold();
    await house.ports.speakers.remember(LISTENER.id, 'kitchen', MORNING);

    await house.linkAlexa.run(LISTENER.id, 'code', 'EU');
    expect(house.db.speakers.size).toBe(1);

    house.db.tokens.set('newer', LISTENER.id);
    await house.linkAlexa.run('newer', 'code', 'EU');
    expect(house.db.speakers.size).toBe(0);
  });
});

describe('UnlinkAlexa', () => {
  it('forgets everything that let us reach Alexa, and Alexa reach us', async () => {
    const house = createHousehold();
    await house.planAzans.renew();

    await house.unlinkAlexa.afterRefusal(LISTENER.id);

    const { links, tokens, plays, listeners } = house.db;
    expect([links, tokens, plays, listeners].map(({ size }) => size)).toEqual([
      0, 0, 0, 1,
    ]);
  });

  it('tells the listener once that the azan has stopped', async () => {
    const house = createHousehold();

    await house.unlinkAlexa.afterRefusal(LISTENER.id);
    await house.unlinkAlexa.afterRefusal(LISTENER.id);

    expect(house.farewells).toEqual([LISTENER]);
  });

  it('tries again later if the email could not be sent', async () => {
    const house = createHousehold();
    house.mailServer.isDown = true;
    await expect(house.unlinkAlexa.afterRefusal(LISTENER.id)).rejects.toThrow();

    house.mailServer.isDown = false;
    await house.unlinkAlexa.afterRefusal(LISTENER.id);

    expect(house.farewells).toEqual([LISTENER]);
    expect(house.db.links.size).toBe(0);
  });
});
