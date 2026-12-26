import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { MIGRATION_SETTINGS } from '../../src/postgres/migration-settings.ts';
import * as schema from '../../src/postgres/schema.ts';

/** A real Postgres engine inside the test process, with every migration applied. */
export async function startPostgres() {
  const engine = new PGlite();
  const database = drizzle(engine, { schema });
  await migrate(database, MIGRATION_SETTINGS);
  return { engine, database, stop: () => engine.close() };
}

/** The same, for code that connects to an address by itself. */
export async function startPostgresServer() {
  const { engine, database, stop } = await startPostgres();
  const server = new PGLiteSocketServer({ db: engine, port: 0, maxConnections: 20 });
  await server.start();
  return {
    database,
    url: `postgresql://postgres@${server.getServerConn()}/postgres`,
    async stop() {
      await server.stop();
      await stop();
    },
  };
}
