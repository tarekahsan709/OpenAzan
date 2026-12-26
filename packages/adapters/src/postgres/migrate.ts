import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { MIGRATION_SETTINGS } from './migration-settings.ts';

/** Brings the azan service's tables up to date. Safe to run on every deployment. */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the database to migrate');

const pool = new pg.Pool({ connectionString: url, max: 1 });
await migrate(drizzle(pool), MIGRATION_SETTINGS);
await pool.end();
