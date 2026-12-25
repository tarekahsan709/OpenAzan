import { and, asc, eq, exists, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type {
  City,
  FinishedPlan,
  Listener,
  ListenerId,
  ListenerRepository,
  ListenerChange,
  NewListener,
} from '@openazan/core';
import { PRAYERS } from '@openazan/times';
import type { Database } from './database.ts';
import { alexaLinks, listeners } from './schema.ts';

type Row = typeof listeners.$inferSelect;

export class PostgresListenerRepository implements ListenerRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async create({
    accountHash,
    email,
    locale,
    consentedAt,
  }: NewListener): Promise<Listener> {
    await this.#db
      .insert(listeners)
      .values({
        accountHash,
        email,
        locale,
        consentedAt,
        prayers: [...PRAYERS],
        emailAlerts: true,
      })
      .onConflictDoNothing({ target: listeners.accountHash });
    const listener = await this.findByAccount(accountHash);
    if (!listener) throw new Error('A listener disappeared while signing up');
    return listener;
  }

  find(id: ListenerId): Promise<Listener | undefined> {
    return this.#findWhere(eq(listeners.id, id));
  }

  findByAccount(accountHash: string): Promise<Listener | undefined> {
    return this.#findWhere(eq(listeners.accountHash, accountHash));
  }

  findByEmail(email: string): Promise<Listener | undefined> {
    return this.#findWhere(eq(sql`lower(${listeners.email})`, email.toLowerCase()));
  }

  async update(id: ListenerId, change: ListenerChange): Promise<void> {
    const { city, prayers, ...rest } = change;
    const columns = {
      ...rest,
      ...(prayers && { prayers: [...prayers] }),
      ...(city && toCityColumns(city)),
      ...((city ?? prayers) && { plannedUntil: null }),
    };
    if (Object.keys(columns).length === 0) return;
    await this.#db.update(listeners).set(columns).where(eq(listeners.id, id));
  }

  async remove(id: ListenerId): Promise<void> {
    await this.#db.delete(listeners).where(eq(listeners.id, id));
  }

  async listNeedingPlan(
    until: Date,
    policyVersion: number,
    limit: number,
  ): Promise<ListenerId[]> {
    const isLinked = exists(
      this.#db.select().from(alexaLinks).where(eq(alexaLinks.listenerId, listeners.id)),
    );
    const isOutdated = or(
      isNull(listeners.plannedUntil),
      lt(listeners.plannedUntil, until),
      ne(listeners.plannedPolicy, policyVersion),
    );
    const rows = await this.#db
      .select({ id: listeners.id })
      .from(listeners)
      .where(and(isLinked, isNotNull(listeners.cityName), isOutdated))
      .orderBy(sql`${asc(listeners.planTriedAt)} nulls first`)
      .limit(limit);
    return rows.map(({ id }) => id);
  }

  async beginPlan(id: ListenerId, at: Date): Promise<Listener | undefined> {
    const [row] = await this.#db
      .update(listeners)
      .set({ planTriedAt: at })
      .where(eq(listeners.id, id))
      .returning();
    return row && toListener(row);
  }

  async finishPlan(
    id: ListenerId,
    { begunAt, until, policyVersion }: FinishedPlan,
  ): Promise<void> {
    const isLatest = eq(listeners.planTriedAt, begunAt);
    await this.#db
      .update(listeners)
      .set({
        plannedUntil: sql`case when ${isLatest} then ${until.toISOString()}::timestamptz end`,
        plannedPolicy: policyVersion,
      })
      .where(eq(listeners.id, id));
  }

  async #findWhere(condition: ReturnType<typeof eq>): Promise<Listener | undefined> {
    const [row] = await this.#db.select().from(listeners).where(condition).limit(1);
    return row && toListener(row);
  }
}

function toCityColumns({ name, country, latitude, longitude, timeZone }: City) {
  return { cityName: name, country, latitude, longitude, timeZone };
}

function toListener(row: Row): Listener {
  const city = toCity(row);
  return {
    id: row.id,
    email: row.email,
    locale: row.locale,
    prayers: row.prayers,
    emailAlerts: row.emailAlerts,
    consentedAt: row.consentedAt,
    ...(city && { city }),
  };
}

function toCity({
  cityName,
  country,
  latitude,
  longitude,
  timeZone,
}: Row): City | undefined {
  const isComplete =
    cityName !== null &&
    country !== null &&
    latitude !== null &&
    longitude !== null &&
    timeZone !== null;
  return isComplete
    ? { name: cityName, country, latitude, longitude, timeZone }
    : undefined;
}
