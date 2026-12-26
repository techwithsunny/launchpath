import { resolveApplicationSession } from '../auth/better-auth';
import { reportEvent, SLOW_OPERATION_MS } from '../observability/telemetry';
import { readAuthConfiguration } from '../auth/configuration';
import { isoTimestamp } from '../../domain/contracts';
import { createDatabaseClient, type DatabaseClient } from '../../db/client';
import { PostgresWorkspaceAccessRepository } from '../../db/repositories/workspace-access-repository';
import type { ApplicationSession } from '../../domain/authentication';
import type { ApplicationUser } from '../../modules/workspaces/repository';

export type WorkspaceRuntimeResolution =
  | Readonly<{ state: 'anonymous' | 'unavailable' | 'unconfigured' }>
  | Readonly<{
      state: 'authenticated';
      session: ApplicationSession;
      user: ApplicationUser;
      database: DatabaseClient['db'];
      repository: PostgresWorkspaceAccessRepository;
      close: DatabaseClient['close'];
    }>;

export async function openWorkspaceRuntime(
  purpose: string,
): Promise<WorkspaceRuntimeResolution> {
  const started = performance.now();
  const sessionResolution = await resolveApplicationSession();
  if (sessionResolution.state !== 'authenticated') return sessionResolution;

  try {
    const configuration = readAuthConfiguration();
    if (configuration === null) return { state: 'unconfigured' };

    const client = createDatabaseClient(configuration.databaseUrl);
    const repository = new PostgresWorkspaceAccessRepository(client.db);
    try {
      const user = await repository.ensureApplicationUser({
        authSubject: sessionResolution.session.principal.providerSubject,
        displayName: sessionResolution.session.principal.displayName,
        occurredAt: isoTimestamp(new Date().toISOString()),
        principalId: sessionResolution.session.principal.principalId,
      });
      return {
        state: 'authenticated',
        session: sessionResolution.session,
        user,
        database: client.db,
        repository,
        close: async () => {
          const durationMs = performance.now() - started;
          if (durationMs >= SLOW_OPERATION_MS)
            reportEvent({
              kind: 'slow-operation',
              route: `private:${purpose}`,
              durationMs,
            });
          await client.close();
        },
      };
    } catch (error) {
      await client.close();
      throw error;
    }
  } catch {
    return { state: 'unavailable' };
  }
}
