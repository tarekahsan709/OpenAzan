import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRAYERS } from '@openazan/times';
import { linkFor, LISTENER, CAIRO, MORNING } from '../support/fixtures.ts';
import { createHousehold, dueAt, slots } from '../support/household.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
});
afterEach(() => {
  vi.useRealTimers();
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
