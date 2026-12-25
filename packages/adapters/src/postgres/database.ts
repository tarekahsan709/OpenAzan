import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.ts';

/** Any Postgres driver Drizzle supports: `pg` in production, and PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DatabaseConnection {
  readonly database: Database;
  readonly close: () => Promise<void>;
}

/** Each process gets a small pool, because many short-lived functions share one database. */
export function connect(url: string, maxConnections = 5): DatabaseConnection {
  const pool = new pg.Pool({ connectionString: url, max: maxConnections });
  // The server may close a connection we aren't using. The pool opens a new one when needed.
  pool.on('error', () => undefined);
  return { database: drizzle(pool, { schema }), close: () => pool.end() };
}
