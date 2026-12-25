/** Where the migrations are, and where Postgres notes which of them have run. */
export const MIGRATION_SETTINGS = {
  migrationsFolder: new URL('./migrations', import.meta.url).pathname,
  // Not `azan` itself, because the first migration is what creates that schema.
  migrationsSchema: 'azan_migrations',
};
