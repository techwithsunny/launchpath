import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import { z } from 'zod';

import * as schema from './schema';

const databaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => ['postgres:', 'postgresql:'].includes(new URL(value).protocol),
    'DATABASE_URL must use the postgres or postgresql protocol.',
  );

export type LaunchPathDatabase = PostgresJsDatabase<typeof schema>;

export type DatabaseClient = Readonly<{
  db: LaunchPathDatabase;
  sql: Sql;
  close: () => Promise<void>;
}>;

export function parseDatabaseUrl(input: unknown): string {
  return databaseUrlSchema.parse(input);
}

export function readDatabaseUrl(
  environment: NodeJS.ProcessEnv = process.env,
): string {
  return parseDatabaseUrl(environment.DATABASE_URL);
}

export function createDatabaseClient(databaseUrl: string): DatabaseClient {
  const validatedUrl = parseDatabaseUrl(databaseUrl);
  const sql = postgres(validatedUrl, {
    max: 5,
    // The driver would look up array types, which no table uses. If the
    // connection dropped meanwhile, that query would fail where nothing can
    // catch it.
    fetch_types: false,
  });
  const db = drizzle(sql, { schema });

  return {
    db,
    sql,
    close: async () => {
      // Idle connections close at once. A stuck one is cut after five seconds.
      await sql.end({ timeout: 5 });
    },
  };
}
