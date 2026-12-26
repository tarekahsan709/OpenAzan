import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.ts';

/** Any Postgres driver Drizzle supports: `pg` in production, and PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Enough for a city's Maghrib. The website and the azan service each open their own. */
const MAX_CONNECTIONS = 10;
const CLOSE_IDLE_AFTER_MS = 5000;
/** A database that doesn't answer must not hold up a whole run of the sender. */
const GIVE_UP_CONNECTING_AFTER_MS = 5000;
const GIVE_UP_WAITING_AFTER_MS = 15_000;

export interface DatabaseConnection {
  readonly database: Database;
  readonly close: () => Promise<void>;
}

export function connect(url: string): DatabaseConnection {
  const pool = new pg.Pool({
    connectionString: url,
    max: MAX_CONNECTIONS,
    idleTimeoutMillis: CLOSE_IDLE_AFTER_MS,
    connectionTimeoutMillis: GIVE_UP_CONNECTING_AFTER_MS,
    query_timeout: GIVE_UP_WAITING_AFTER_MS,
  });
  // The server may close a connection we aren't using. The pool opens a new one when needed.
  pool.on('error', () => undefined);
  return { database: drizzle(pool, { schema }), close: () => pool.end() };
}
