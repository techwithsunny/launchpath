import { and, eq, gt, lte } from 'drizzle-orm';

import type {
  SandboxRateLimiter,
  SandboxRepository,
  SandboxSession,
} from '../../modules/sandbox/service';
import type { LaunchPathDatabase } from '../client';
import {
  demoSandboxRateLimits,
  demoSandboxSessions,
  demoSandboxUploads,
} from '../schema';

function mapSession(
  row: typeof demoSandboxSessions.$inferSelect,
): SandboxSession {
  return {
    id: row.id,
    tokenDigest: row.tokenDigest,
    source: row.sourceProjectSlug as SandboxSession['source'],
    snapshot: row.snapshot,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresDemoSandboxRepository implements SandboxRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async insert(session: SandboxSession): Promise<void> {
    await this.database.insert(demoSandboxSessions).values({
      id: session.id,
      tokenDigest: session.tokenDigest,
      sourceProjectSlug: session.source,
      snapshot: session.snapshot,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    });
  }

  async findByTokenDigest(tokenDigest: string): Promise<SandboxSession | null> {
    const [row] = await this.database
      .select()
      .from(demoSandboxSessions)
      .where(eq(demoSandboxSessions.tokenDigest, tokenDigest))
      .limit(1);
    return row === undefined ? null : mapSession(row);
  }

  async replaceSnapshot(
    id: string,
    snapshot: SandboxSession['snapshot'],
    updatedAt: Date,
  ): Promise<boolean> {
    const rows = await this.database
      .update(demoSandboxSessions)
      .set({ snapshot, updatedAt })
      .where(
        and(
          eq(demoSandboxSessions.id, id),
          gt(demoSandboxSessions.expiresAt, updatedAt),
        ),
      )
      .returning({ id: demoSandboxSessions.id });
    return rows.length === 1;
  }

  async listExpired(now: Date) {
    const rows = await this.database
      .select({
        id: demoSandboxSessions.id,
        storageKey: demoSandboxUploads.storageKey,
      })
      .from(demoSandboxSessions)
      .leftJoin(
        demoSandboxUploads,
        eq(demoSandboxUploads.sessionId, demoSandboxSessions.id),
      )
      .where(lte(demoSandboxSessions.expiresAt, now));
    const sessions = new Map<string, string[]>();
    for (const row of rows) {
      const keys = sessions.get(row.id) ?? [];
      if (row.storageKey !== null) keys.push(row.storageKey);
      sessions.set(row.id, keys);
    }
    return [...sessions].map(([id, uploadKeys]) => ({ id, uploadKeys }));
  }

  async listUploadKeys(id: string): Promise<readonly string[]> {
    const rows = await this.database
      .select({ storageKey: demoSandboxUploads.storageKey })
      .from(demoSandboxUploads)
      .where(eq(demoSandboxUploads.sessionId, id));
    return rows.map(({ storageKey }) => storageKey);
  }

  async deleteById(id: string): Promise<void> {
    await this.database
      .delete(demoSandboxSessions)
      .where(eq(demoSandboxSessions.id, id));
  }
}

export class PostgresDemoSandboxRateLimiter implements SandboxRateLimiter {
  constructor(private readonly database: LaunchPathDatabase) {}

  async consume(input: Parameters<SandboxRateLimiter['consume']>[0]) {
    return this.database.transaction(async (transaction) => {
      const [row] = await transaction
        .select()
        .from(demoSandboxRateLimits)
        .where(eq(demoSandboxRateLimits.keyDigest, input.keyDigest))
        .for('update')
        .limit(1);
      const windowMilliseconds = input.windowMinutes * 60 * 1000;
      if (
        row === undefined ||
        row.windowStartedAt.getTime() + windowMilliseconds <=
          input.now.getTime()
      ) {
        await transaction
          .insert(demoSandboxRateLimits)
          .values({
            keyDigest: input.keyDigest,
            windowStartedAt: input.now,
            attempts: 1,
            updatedAt: input.now,
          })
          .onConflictDoUpdate({
            target: demoSandboxRateLimits.keyDigest,
            set: {
              windowStartedAt: input.now,
              attempts: 1,
              updatedAt: input.now,
            },
          });
        return true;
      }
      if (row.attempts >= input.limit) return false;
      await transaction
        .update(demoSandboxRateLimits)
        .set({ attempts: row.attempts + 1, updatedAt: input.now })
        .where(eq(demoSandboxRateLimits.keyDigest, input.keyDigest));
      return true;
    });
  }
}
