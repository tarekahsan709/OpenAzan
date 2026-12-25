import { and, between, count, eq, isNotNull, sql } from 'drizzle-orm';
import type { PrayerSummary, ServiceMonitor, ServiceSummary } from '@openazan/core';
import { PRAYERS } from '@openazan/times';
import type { Database } from './database.ts';
import {
  alexaLinks,
  heartbeat,
  listeners,
  plays,
  playSpeakers,
  speakers,
} from './schema.ts';

const ONLY_ROW = 1;

export class PostgresServiceMonitor implements ServiceMonitor {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async beat(at: Date): Promise<void> {
    await this.#db
      .insert(heartbeat)
      .values({ id: ONLY_ROW, at })
      .onConflictDoUpdate({ target: heartbeat.id, set: { at } });
  }

  async lastBeat(): Promise<Date | undefined> {
    const [row] = await this.#db.select().from(heartbeat);
    return row?.at;
  }

  async summary(from: Date, to: Date): Promise<ServiceSummary> {
    const [listenerCount, linkedListeners, silentSpeakers, prayers] = await Promise.all([
      this.#db.$count(listeners),
      this.#db.$count(alexaLinks),
      this.#db.$count(speakers, isNotNull(speakers.silentSince)),
      this.#prayers(from, to),
    ]);
    return { listeners: listenerCount, linkedListeners, silentSpeakers, prayers };
  }

  async #prayers(from: Date, to: Date): Promise<PrayerSummary[]> {
    const sinceDue = sql`extract(epoch from ${playSpeakers.startedAt} - ${plays.dueAt}) * 1000`;
    const rows = await this.#db
      .select({
        prayer: plays.prayer,
        planned: count(sql`distinct (${plays.listenerId}, ${plays.slot})`),
        played: countPlays('played'),
        missed: countPlays('missed'),
        slowestStartMs: sql<number | null>`max(${sinceDue})::float8`,
      })
      .from(plays)
      .leftJoin(
        playSpeakers,
        and(
          eq(playSpeakers.listenerId, plays.listenerId),
          eq(playSpeakers.slot, plays.slot),
        ),
      )
      .where(and(eq(plays.kind, 'azan'), between(plays.dueAt, from, to)))
      .groupBy(plays.prayer);

    return PRAYERS.flatMap((prayer) => {
      const row = rows.find((candidate) => candidate.prayer === prayer);
      if (!row) return [];
      const { slowestStartMs, planned, played, missed } = row;
      return [
        {
          prayer,
          planned,
          played,
          missed,
          ...(slowestStartMs !== null && { slowestStartMs: Math.round(slowestStartMs) }),
        },
      ];
    });
  }
}

function countPlays(outcome: 'played' | 'missed') {
  return count(
    sql`distinct case when ${plays.outcome} = ${outcome} then (${plays.listenerId}, ${plays.slot}) end`,
  );
}
