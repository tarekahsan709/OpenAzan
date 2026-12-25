import {
  and,
  asc,
  between,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type {
  ListenerId,
  Outcome,
  Play,
  PlayId,
  PlayRepository,
  ReplaceFrom,
} from '@openazan/core';
import type { Database } from './database.ts';
import { append, hasTimes, isEarlierAzanInSlotOf, matches } from './play-conditions.ts';
import { toPlay, toRow } from './play-rows.ts';
import { plays, playSpeakers } from './schema.ts';

export class PostgresPlayRepository implements PlayRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async schedule(
    listenerId: ListenerId,
    azans: readonly Play[],
    { now, fromDate, hasMoved }: ReplaceFrom,
  ): Promise<void> {
    await this.#db.transaction(async (transaction) => {
      await transaction
        .delete(plays)
        .where(
          and(
            eq(plays.listenerId, listenerId),
            eq(plays.kind, 'azan'),
            gte(plays.slot, fromDate),
            gt(plays.dueAt, now),
            hasTimes(plays.trippedAt, 0),
          ),
        );
      if (azans.length === 0) return;
      if (hasMoved) {
        await transaction
          .delete(plays)
          .where(or(...azans.map((azan) => isEarlierAzanInSlotOf(azan))));
      }
      await transaction.insert(plays).values(azans.map(toRow)).onConflictDoNothing();
    });
  }

  async add(play: Play): Promise<void> {
    await this.#db.insert(plays).values(toRow(play)).onConflictDoNothing();
  }

  async find(id: PlayId): Promise<Play | undefined> {
    const [play] = await this.#select(matches(id));
    return play;
  }

  async findOpenDueBefore(instant: Date): Promise<PlayId[]> {
    return this.#db
      .select({ listenerId: plays.listenerId, slot: plays.slot })
      .from(plays)
      .where(and(isNull(plays.outcome), lt(plays.dueAt, instant)));
  }

  listBetween(listenerId: ListenerId, from: Date, to: Date): Promise<Play[]> {
    return this.#select(
      and(eq(plays.listenerId, listenerId), between(plays.dueAt, from, to)),
    );
  }

  claimTrip({ id, trippedAt }: Play, at: Date): Promise<boolean> {
    return this.#updateIf(
      and(
        matches(id),
        isNull(plays.outcome),
        hasTimes(plays.trippedAt, trippedAt.length),
      ),
      { trippedAt: append(plays.trippedAt, at) },
    );
  }

  async markAccepted(id: PlayId, at: Date): Promise<void> {
    await this.#db
      .update(plays)
      .set({ acceptedAt: at })
      .where(and(matches(id), isNull(plays.acceptedAt)));
  }

  async markCleared({ id, clearedAt }: Play, at: Date): Promise<void> {
    await this.#updateIf(and(matches(id), hasTimes(plays.clearedAt, clearedAt.length)), {
      clearedAt: append(plays.clearedAt, at),
    });
  }

  markOpened(id: PlayId, deviceId: string, at: Date): Promise<void> {
    return this.#markSpeaker(id, deviceId, 'openedAt', at);
  }

  markStarted(id: PlayId, deviceId: string, at: Date): Promise<void> {
    return this.#markSpeaker(id, deviceId, 'startedAt', at);
  }

  close(id: PlayId, outcome: Outcome): Promise<boolean> {
    return this.#updateIf(and(matches(id), isNull(plays.outcome)), { outcome });
  }

  async removeOpen(listenerId: ListenerId): Promise<void> {
    await this.#db
      .delete(plays)
      .where(and(eq(plays.listenerId, listenerId), isNull(plays.outcome)));
  }

  async removeDueBefore(instant: Date): Promise<void> {
    await this.#db.delete(plays).where(lt(plays.dueAt, instant));
  }

  /** Keeps the first time a speaker reports, in case Alexa sends the same event again. */
  async #markSpeaker(
    { listenerId, slot }: PlayId,
    deviceId: string,
    field: 'openedAt' | 'startedAt',
    at: Date,
  ): Promise<void> {
    // Selecting the play first means a report about one we don't know changes nothing.
    const knownPlay = this.#db
      .select({
        listenerId: plays.listenerId,
        slot: plays.slot,
        deviceId: sql<string>`${deviceId}::text`.as('device_id'),
        openedAt: sql`${field === 'openedAt' ? at.toISOString() : null}::timestamptz`.as(
          'opened_at',
        ),
        startedAt:
          sql`${field === 'startedAt' ? at.toISOString() : null}::timestamptz`.as(
            'started_at',
          ),
      })
      .from(plays)
      .where(matches({ listenerId, slot }));
    const column = playSpeakers[field];
    await this.#db
      .insert(playSpeakers)
      .select(knownPlay)
      .onConflictDoUpdate({
        target: [playSpeakers.listenerId, playSpeakers.slot, playSpeakers.deviceId],
        set: {
          [field]: sql`coalesce(${column}, excluded.${sql.identifier(column.name)})`,
        },
      });
  }

  /** Returns false, and changes nothing, if the condition doesn't hold. */
  async #updateIf(
    condition: SQL | undefined,
    change: Partial<Record<'trippedAt' | 'clearedAt', SQL>> & { outcome?: Outcome },
  ): Promise<boolean> {
    const changed = await this.#db
      .update(plays)
      .set(change)
      .where(condition)
      .returning({ slot: plays.slot });
    return changed.length > 0;
  }

  async #select(condition: SQL | undefined): Promise<Play[]> {
    const rows = await this.#db
      .select()
      .from(plays)
      .where(condition)
      .orderBy(asc(plays.dueAt));
    const [first] = rows;
    if (!first) return [];

    // Every condition above is about one listener, so their plays are all we need.
    const speakerRows = await this.#db
      .select()
      .from(playSpeakers)
      .where(
        and(
          eq(playSpeakers.listenerId, first.listenerId),
          inArray(
            playSpeakers.slot,
            rows.map(({ slot }) => slot),
          ),
        ),
      );
    return rows.map((row) =>
      toPlay(
        row,
        speakerRows.filter(({ slot }) => slot === row.slot),
      ),
    );
  }
}
