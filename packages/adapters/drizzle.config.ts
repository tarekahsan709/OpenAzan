import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/postgres/schema.ts',
  out: './src/postgres/migrations',
  schemaFilter: ['azan'],
});
