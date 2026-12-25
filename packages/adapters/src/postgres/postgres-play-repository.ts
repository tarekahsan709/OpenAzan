import {
  and,
  asc,
  between,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import {
  ANOTHER_AZAN_AFTER_MS,
  type ListenerId,
  type Outcome,
  type Play,
  type PlayId,
  type PlayRepository,
  type ReplaceFrom,
} from '@openazan/core';
import type { Database } from './database.ts';
import { plays, playSpeakers } from './schema.ts';

type PlayRow = typeof plays.$inferSelect;
type SpeakerRow = typeof playSpeakers.$inferSelect;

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

function matches({ listenerId, slot }: PlayId): SQL | undefined {
  return and(eq(plays.listenerId, listenerId), eq(plays.slot, slot));
}

/** Matches a play that is over, and so much earlier that the new azan is another one. */
function isEarlierAzanInSlotOf({ id, dueAt }: Play): SQL | undefined {
  const latest = new Date(dueAt.getTime() - ANOTHER_AZAN_AFTER_MS);
  return and(matches(id), isNotNull(plays.outcome), lte(plays.dueAt, latest));
}

function hasTimes(column: PgColumn, count: number): SQL {
  return sql`cardinality(${column}) = ${count}`;
}

function append(column: PgColumn, at: Date): SQL {
  return sql`array_append(${column}, ${at.toISOString()}::timestamptz)`;
}

function toRow({
  id,
  kind,
  prayer,
  dueAt,
  trippedAt,
  acceptedAt,
  clearedAt,
  outcome,
}: Play) {
  return {
    ...id,
    kind,
    dueAt,
    prayer: prayer ?? null,
    trippedAt: [...trippedAt],
    acceptedAt: acceptedAt ?? null,
    clearedAt: [...clearedAt],
    outcome: outcome ?? null,
  };
}

function toPlay(row: PlayRow, speakers: readonly SpeakerRow[]): Play {
  return {
    id: { listenerId: row.listenerId, slot: row.slot },
    kind: row.kind,
    dueAt: row.dueAt,
    trippedAt: row.trippedAt,
    clearedAt: row.clearedAt,
    openedAt: timesByDevice(speakers, 'openedAt'),
    startedAt: timesByDevice(speakers, 'startedAt'),
    ...(row.prayer && { prayer: row.prayer }),
    ...(row.acceptedAt && { acceptedAt: row.acceptedAt }),
    ...(row.outcome && { outcome: row.outcome }),
  };
}

function timesByDevice(
  speakers: readonly SpeakerRow[],
  field: 'openedAt' | 'startedAt',
): Record<string, Date> {
  return Object.fromEntries(
    speakers.flatMap((speaker) => {
      const at = speaker[field];
      return at ? [[speaker.deviceId, at]] : [];
    }),
  );
}
