import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ListenerId, Play, PlayRepository } from '@openazan/core';
import {
  aPlay,
  DUE,
  InMemoryDatabase,
  InMemoryPlayRepository,
  secondsAfter,
} from '@openazan/core/testing';
import { PostgresListenerRepository } from '../../src/postgres/postgres-listener-repository.ts';
import { PostgresPlayRepository } from '../../src/postgres/postgres-play-repository.ts';
import { startPostgres } from '../support/postgres.ts';

const at = (seconds: number) => secondsAfter(DUE, seconds);

let postgres: Awaited<ReturnType<typeof startPostgres>>;
beforeAll(async () => {
  postgres = await startPostgres();
});
afterAll(async () => {
  await postgres.stop();
});

async function newListener(): Promise<ListenerId> {
  const listener = await new PostgresListenerRepository(postgres.database).create({
    accountHash: crypto.randomUUID(),
    email: 'a@example.com',
    locale: 'en',
    consentedAt: DUE,
  });
  return listener.id;
}

/** Every use case is tested with the in-memory version, so it must behave like the real one. */
describe.each<[string, () => PlayRepository]>([
  ['InMemoryPlayRepository', () => new InMemoryPlayRepository(new InMemoryDatabase())],
  ['PostgresPlayRepository', () => new PostgresPlayRepository(postgres.database)],
])('%s', (_, create) => {
  let plays: PlayRepository;
  let play: Play;
  let listenerId: ListenerId;
  const inSlot = (slot: string, dueAt: Date): Play => ({
    ...play,
    id: { listenerId, slot },
    dueAt,
  });

  beforeEach(async () => {
    plays = create();
    listenerId = await newListener();
    play = aPlay({ id: { listenerId, slot: '2026-12-25/dhuhr' } });
  });

  const openForThisListener = async (instant: Date) =>
    (await plays.findOpenDueBefore(instant)).filter((id) => id.listenerId === listenerId);
  const all = () => plays.listBetween(listenerId, at(-1e6), at(1e6));

  it('returns a play as it was added, and never overwrites it', async () => {
    await plays.add(play);
    await plays.add({ ...play, dueAt: at(60) });

    expect(await plays.find(play.id)).toEqual(play);
  });

  it('keeps a test apart from an azan', async () => {
    const { prayer: _prayer, ...rest } = play;
    const test: Play = { ...rest, kind: 'test' };
    await plays.add(test);

    expect(await plays.find(test.id)).toEqual(test);
  });

  it('replaces the azans still ahead from a day onwards', async () => {
    const today = inSlot('2026-12-25/asr', at(100));
    const tomorrow = inSlot('2026-12-26/asr', at(200));
    await plays.schedule(listenerId, [today, tomorrow], {
      now: DUE,
      fromDate: '2026-12-25',
    });

    const later = { ...tomorrow, dueAt: at(260) };
    await plays.schedule(listenerId, [{ ...today, dueAt: at(160) }, later], {
      now: DUE,
      fromDate: '2026-12-26',
    });

    expect(await all()).toEqual([today, later]);
  });

  it('never moves an azan that has tripped, or whose time has come', async () => {
    const past = inSlot('2026-12-25/fajr', at(-100));
    const underWay = inSlot('2026-12-25/dhuhr', at(100));
    await plays.add(past);
    await plays.add(underWay);
    await plays.claimTrip(underWay, at(0));

    await plays.schedule(listenerId, [], { now: DUE, fromDate: '2026-12-25' });

    expect((await all()).map(({ id }) => id.slot)).toEqual([
      past.id.slot,
      underWay.id.slot,
    ]);
  });

  it('finds open plays that are due, and no closed ones', async () => {
    await plays.add(play);

    expect(await openForThisListener(DUE)).toEqual([]);
    expect(await openForThisListener(at(1))).toEqual([play.id]);

    await plays.close(play.id, 'played');
    expect(await openForThisListener(at(1))).toEqual([]);
  });

  it('lets only one of several runs claim a trip', async () => {
    await plays.add(play);

    const claims = await Promise.all([1, 2, 3].map(() => plays.claimTrip(play, at(0))));

    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await plays.find(play.id)).toMatchObject({ trippedAt: [at(0)] });
  });

  it('lets only one of several runs close a play', async () => {
    await plays.add(play);

    const closes = await Promise.all([1, 2, 3].map(() => plays.close(play.id, 'missed')));

    expect(closes.filter(Boolean)).toHaveLength(1);
    expect(await plays.claimTrip(play, at(0))).toBe(false);
  });

  it('records one clear for each trip', async () => {
    await plays.add(play);
    await plays.claimTrip(play, at(0));
    await plays.markCleared(play, at(30));
    await plays.markCleared(play, at(31));

    expect(await plays.find(play.id)).toMatchObject({ clearedAt: [at(30)] });
  });

  it('keeps the first time each speaker reports', async () => {
    const speaker = 'amzn1.ask.device.ABC.def-1';
    await plays.add(play);
    await plays.markOpened(play.id, speaker, at(2));
    await plays.markStarted(play.id, speaker, at(3));
    await plays.markStarted(play.id, speaker, at(90));
    await plays.markStarted(play.id, 'other', at(4));

    expect(await plays.find(play.id)).toMatchObject({
      openedAt: { [speaker]: at(2) },
      startedAt: { [speaker]: at(3), other: at(4) },
    });
  });

  it('ignores a report about a play it does not know', async () => {
    await plays.markStarted(play.id, 'kitchen', at(3));

    expect(await plays.close(play.id, 'played')).toBe(false);
    expect(await plays.find(play.id)).toBeUndefined();
  });

  it('removes what is still open, or what is long past', async () => {
    const past = inSlot('2026-12-25/fajr', at(-100));
    await plays.add(past);
    await plays.close(past.id, 'played');
    await plays.add(inSlot('2026-12-25/asr', at(-10)));
    await plays.add(inSlot('2026-12-25/isha', at(100)));

    await plays.removeOpen(listenerId);
    expect(await all()).toEqual([{ ...past, outcome: 'played' }]);

    await plays.removeDueBefore(at(-50));
    expect(await all()).toEqual([]);
  });

  it('brings a finished azan back only after a move, and only much later', async () => {
    const heard = inSlot('2026-12-25/asr', at(0));
    await plays.add(heard);
    await plays.markStarted(heard.id, 'kitchen', at(3));
    await plays.close(heard.id, 'played');
    const now = at(60);
    const fromDate = '2026-12-25';
    const muchLater = { ...heard, dueAt: at(5 * 3600) };

    await plays.schedule(listenerId, [muchLater], { now, fromDate });
    expect(await all()).toMatchObject([{ dueAt: at(0), outcome: 'played' }]);

    const soonAfter = { ...heard, dueAt: at(20 * 60) };
    await plays.schedule(listenerId, [soonAfter], { now, fromDate, hasMoved: true });
    expect(await all()).toMatchObject([{ dueAt: at(0), outcome: 'played' }]);

    await plays.schedule(listenerId, [muchLater], { now, fromDate, hasMoved: true });
    expect(await all()).toEqual([muchLater]);
  });

  it('notes the first time Alexa accepted a trip', async () => {
    await plays.add(play);
    await plays.markAccepted(play.id, at(1));
    await plays.markAccepted(play.id, at(61));

    expect(await plays.find(play.id)).toMatchObject({ acceptedAt: at(1) });
  });
});
