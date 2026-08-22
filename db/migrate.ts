import { fileURLToPath } from 'node:url';

import { migrate } from 'drizzle-orm/postgres-js/migrator';

import { createDatabaseClient, readDatabaseUrl } from './client';

const migrationsFolder = fileURLToPath(
  new URL('./migrations', import.meta.url),
);
const client = createDatabaseClient(readDatabaseUrl());

try {
  await migrate(client.db, { migrationsFolder });
} finally {
  await client.close();
}
