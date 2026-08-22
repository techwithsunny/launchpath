import { defineConfig } from 'drizzle-kit';

const localDatabaseUrl =
  'postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath';

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema.ts',
  out: './db/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? localDatabaseUrl,
  },
  strict: true,
  verbose: true,
});
