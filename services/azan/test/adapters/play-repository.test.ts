import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DynamoPlayRepository } from '../../src/adapters/dynamodb/dynamo-play-repository.ts';
import type { PlayRepository } from '../../src/application/ports.ts';
import { startDynamo } from '../support/dynamo.ts';
import { aPlay, DUE, homeNamed, secondsAfter } from '../support/fixtures.ts';
import { InMemoryPlayRepository } from '../support/in-memory-repositories.ts';

const at = (seconds: number) => secondsAfter(DUE, seconds);

let dynamo: Awaited<ReturnType<typeof startDynamo>>;
beforeAll(async () => {
  dynamo = await startDynamo();
});
afterAll(() => {
  dynamo.stop();
});

/** Every other test relies on the in-memory version, so it must behave like the real one. */
describe.each<[string, () => PlayRepository]>([
  ['InMemoryPlayRepository', () => new InMemoryPlayRepository()],
  ['DynamoPlayRepository', () => new DynamoPlayRepository(dynamo.client, 'plays')],
])('%s', (_, create) => {
  let plays: PlayRepository;
  let play: ReturnType<typeof aPlay>;

  beforeEach(() => {
    plays = create();
    play = aPlay();
    play = { ...play, id: { ...play.id, homeId: homeNamed(randomUUID()).id } };
  });

  const inThisHome = async (instant: Date) =>
    (await plays.findOpenDueBefore(instant)).filter(
      ({ homeId }) => homeId === play.id.homeId,
    );

  it('returns a planned play as it was', async () => {
    await plays.plan(play);

    expect(await plays.find(play.id)).toEqual(play);
  });

  it('moves a play that is planned again at another time', async () => {
    await plays.plan(play);
    await plays.plan({ ...play, dueAt: at(120) });

    expect(await plays.find(play.id)).toMatchObject({ dueAt: at(120) });
  });

  it('leaves a play alone once its sensor has tripped or it is closed', async () => {
    await plays.plan(play);
    await plays.claimTrip(play, at(0));
    await plays.plan({ ...play, dueAt: at(120) });
    expect(await plays.find(play.id)).toMatchObject({ dueAt: DUE, trippedAt: [at(0)] });

    await plays.close(play.id, 'missed');
    await plays.plan({ ...play, dueAt: at(120) });
    expect(await plays.find(play.id)).toMatchObject({ dueAt: DUE, outcome: 'missed' });
  });

  it('finds open plays that are due, and no closed ones', async () => {
    await plays.plan(play);

    expect(await inThisHome(DUE)).toEqual([]);
    expect(await inThisHome(at(1))).toEqual([play.id]);

    await plays.close(play.id, 'played');
    expect(await inThisHome(at(1))).toEqual([]);
  });

  it('lets only one of several runs claim a trip', async () => {
    await plays.plan(play);

    const claims = await Promise.all([
      plays.claimTrip(play, at(0)),
      plays.claimTrip(play, at(0)),
      plays.claimTrip(play, at(0)),
    ]);

    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await plays.find(play.id)).toMatchObject({ trippedAt: [at(0)] });
  });

  it('records one clear for each trip', async () => {
    await plays.plan(play);
    await plays.claimTrip(play, at(0));
    await plays.markCleared(play, at(30));
    await plays.markCleared(play, at(31));

    expect(await plays.find(play.id)).toMatchObject({ clearedAt: [at(30)] });
  });

  it('keeps the first time each speaker reports', async () => {
    const speaker = 'amzn1.ask.device.ABC.def-1';
    await plays.plan(play);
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
    await plays.close(play.id, 'played');

    expect(await plays.find(play.id)).toBeUndefined();
  });

  it("lists a home's plays from a day onwards and removes them all", async () => {
    const tomorrow = { ...play, id: { ...play.id, slot: '2026-12-26/fajr' } };
    await plays.plan(play);
    await plays.plan(tomorrow);

    expect(await plays.listFrom(play.id.homeId, '2026-12-25')).toEqual([play, tomorrow]);
    expect(await plays.listFrom(play.id.homeId, '2026-12-26')).toEqual([tomorrow]);

    await plays.removeAll(play.id.homeId);
    expect(await plays.listFrom(play.id.homeId, '2026-01-01')).toEqual([]);
  });
});
