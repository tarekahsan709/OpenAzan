import { existsSync } from 'node:fs';
import { chmod } from 'node:fs/promises';
import EmbeddedPostgres from 'embedded-postgres';

/** Runs a real Postgres server, without Docker, and keeps its files in `folder`. */
export async function startPostgres(databaseUrl: string, folder: string) {
  const { username, password, port, pathname } = new URL(databaseUrl);
  const databaseFolder = `${folder}/postgres`;
  const isNew = !existsSync(databaseFolder);

  // Postgres refuses to run as root, which is who you are in most containers. It then runs as
  // a user of its own, who has to be able to reach the folder.
  const isRoot = process.getuid?.() === 0;
  if (isRoot) await chmod(folder, 0o755);

  const server = new EmbeddedPostgres({
    databaseDir: databaseFolder,
    user: username,
    password,
    port: Number(port),
    persistent: true,
    createPostgresUser: isRoot,
    onLog: () => undefined,
  });
  if (isNew) await server.initialise();
  await server.start().catch(() => {
    throw new Error(`Postgres couldn't start. Is something else using port ${port}?`);
  });
  if (isNew) await server.createDatabase(pathname.slice(1));
  return { stop: () => server.stop() };
}
