import {
  and,
  between,
  count,
  eq,
  exists,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import type {
  PrayerSummary,
  ServiceJob,
  ServiceMonitor,
  ServiceSummary,
} from '@openazan/core';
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

export class PostgresServiceMonitor implements ServiceMonitor {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async beat(job: ServiceJob, at: Date): Promise<void> {
    await this.#db
      .insert(heartbeat)
      .values({ job, at })
      .onConflictDoUpdate({ target: heartbeat.job, set: { at } });
  }

  async lastBeats(): Promise<Partial<Record<ServiceJob, Date>>> {
    const rows = await this.#db.select().from(heartbeat);
    return Object.fromEntries(rows.map(({ job, at }) => [job, at]));
  }

  async summary(from: Date, to: Date): Promise<ServiceSummary> {
    const [listenerCount, linkedListeners, silentSpeakers, withoutPlan, prayers] =
      await Promise.all([
        this.#db.$count(listeners),
        this.#db.$count(alexaLinks),
        this.#db.$count(speakers, isNotNull(speakers.silentSince)),
        this.#countWithoutPlan(to),
        this.#prayers(from, to),
      ]);
    return {
      listeners: listenerCount,
      linkedListeners,
      silentSpeakers,
      withoutPlan,
      prayers,
    };
  }

  #countWithoutPlan(now: Date): Promise<number> {
    const isLinked = exists(
      this.#db.select().from(alexaLinks).where(eq(alexaLinks.listenerId, listeners.id)),
    );
    const hasNoPlan = or(isNull(listeners.plannedUntil), lt(listeners.plannedUntil, now));
    return this.#db.$count(
      listeners,
      and(isLinked, isNotNull(listeners.cityName), hasNoPlan),
    );
  }

  async #prayers(from: Date, to: Date): Promise<PrayerSummary[]> {
    const sinceDue = sql`extract(epoch from ${playSpeakers.startedAt} - ${plays.dueAt}) * 1000`;
    // Without a routine nothing can play, and that says nothing about how well we work.
    const hasSpeakers = exists(
      this.#db.select().from(speakers).where(eq(speakers.listenerId, plays.listenerId)),
    );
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
      .where(and(eq(plays.kind, 'azan'), between(plays.dueAt, from, to), hasSpeakers))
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
