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
  const sql = postgres(validatedUrl, { max: 5 });
  const db = drizzle(sql, { schema });

  return {
    db,
    sql,
    close: async () => {
      await sql.end();
    },
  };
}
