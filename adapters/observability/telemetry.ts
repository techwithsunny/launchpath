import { randomUUID } from 'node:crypto';

import { lt, sql } from 'drizzle-orm';
import { after } from 'next/server';

import { createDatabaseClient, type LaunchPathDatabase } from '../../db/client';
import type { Transaction } from '../../db/assurance/command';
import { operationalEvents } from '../../db/schema';
import { ProcessFixedWindowRateLimiter } from '../security/process-rate-limiter';

export const SLOW_OPERATION_MS = 2_000;
export const EVENT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const SAVE_TIMEOUT_MS = 3_000;
const EVENTS_PER_MINUTE = 60;

const throttle = new ProcessFixedWindowRateLimiter();

export type OperationalEvent = Readonly<{
  kind: 'server-error' | 'slow-operation';
  /** A route pattern or a name from the code, never the real address. */
  route: string;
  error?: unknown;
  /** Only the one Next.js made. An error caught by our code could hold anything. */
  digest?: unknown;
  durationMs?: number;
}>;

/** A name outside this list could be anything, so it is saved as "Other". */
const knownErrors = new Set([
  'AbortError',
  'AggregateError',
  'Error',
  'PostgresError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TimeoutError',
  'TypeError',
  'URIError',
  'ZodError',
]);
/** Next.js makes its digest from a hash, sometimes with its own error code. */
const nextDigest = /^\d{1,10}(@E\d{1,6})?$/;
const routePattern = /^[\w/[\].:()-]{1,200}$/;

/** The message and stack are never read, because they can hold a person's words. */
export function describeEvent({
  kind,
  route,
  error,
  digest,
  durationMs,
}: OperationalEvent) {
  const { name } = (
    typeof error === 'object' && error !== null ? error : {}
  ) as Readonly<{ name?: unknown }>;
  return {
    kind,
    route: routePattern.test(route) ? route : 'unknown',
    errorClass:
      kind === 'slow-operation'
        ? null
        : typeof name === 'string' && knownErrors.has(name)
          ? name
          : 'Other',
    digest:
      typeof digest === 'string' && nextDigest.test(digest) ? digest : null,
    durationMs: durationMs === undefined ? null : Math.round(durationMs),
  };
}

/** PostgreSQL itself stops the work, so nothing keeps running unseen. */
export function withDeadline(
  database: LaunchPathDatabase,
  milliseconds: number,
  work: (transaction: Transaction) => Promise<unknown>,
): Promise<void> {
  return database.transaction(async (transaction) => {
    await transaction.execute(
      sql`select set_config('statement_timeout', ${String(milliseconds)}, true)`,
    );
    await work(transaction);
  });
}

export async function insertEvent(
  database: LaunchPathDatabase,
  event: OperationalEvent,
  now: Date,
): Promise<void> {
  await withDeadline(database, SAVE_TIMEOUT_MS, (transaction) =>
    transaction.insert(operationalEvents).values({
      id: `operational-event_${randomUUID()}`,
      ...describeEvent(event),
      occurredAt: now,
    }),
  );
}

/**
 * Saves one event on its own short-lived connection. It never throws, and gives
 * up after a few seconds. The host's own log still has the original error.
 */
export async function saveEvent(event: OperationalEvent): Promise<void> {
  const now = new Date();
  const { allowed } = throttle.consume({
    key: event.kind,
    now: now.getTime(),
    limit: EVENTS_PER_MINUTE,
    windowMilliseconds: 60_000,
  });
  if (!allowed || !process.env.DATABASE_URL) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const client = createDatabaseClient(process.env.DATABASE_URL);
    try {
      await Promise.race([
        insertEvent(client.db, event, now),
        new Promise((resolve) => {
          // Also covers a database that cannot be reached at all.
          timer = setTimeout(resolve, SAVE_TIMEOUT_MS + 500);
        }),
      ]);
    } finally {
      clearTimeout(timer);
      await client.sql.end({ timeout: 1 });
    }
  } catch {
    // Reporting an error must not cause another one.
  }
}

/**
 * Saves after the response has gone, so nobody waits for it. Next.js allows
 * that only while it handles a request; the result says whether it did.
 */
export function reportEvent(event: OperationalEvent): boolean {
  try {
    after(() => saveEvent(event));
    return true;
  } catch {
    return false;
  }
}

export const reportServerError = (route: string, error: unknown) =>
  reportEvent({ kind: 'server-error', route, error });

export async function deleteOldEvents(
  database: Pick<LaunchPathDatabase, 'delete'>,
  now: Date,
): Promise<void> {
  await database
    .delete(operationalEvents)
    .where(
      lt(
        operationalEvents.occurredAt,
        new Date(now.getTime() - EVENT_RETENTION_MS),
      ),
    );
}
