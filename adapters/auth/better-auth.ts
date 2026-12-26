import { and, count, eq, gt, ne } from 'drizzle-orm';
import { headers } from 'next/headers';

import {
  applicationPrincipalId,
  type ApplicationSession,
  type SessionResolution,
} from '../../domain/authentication';
import { createDatabaseClient, type LaunchPathDatabase } from '../../db/client';
import { authSessions } from '../../db/schema';
import { createLaunchPathAuth } from './better-auth-factory';
import { readAuthConfiguration } from './configuration';

function createConfiguredAuth(configuration: {
  baseUrl: string;
  databaseUrl: string;
  secret: string;
}) {
  const database = createDatabaseClient(configuration.databaseUrl);
  return createLaunchPathAuth(database.db, configuration);
}

type ConfiguredAuth = ReturnType<typeof createConfiguredAuth>;

let authInstance: ConfiguredAuth | undefined;
let authInstanceKey: string | undefined;

export function getConfiguredAuth(
  environment: NodeJS.ProcessEnv = process.env,
): ConfiguredAuth | null {
  const configuration = readAuthConfiguration(environment);
  if (configuration === null) return null;

  const instanceKey = `${configuration.baseUrl}:${configuration.databaseUrl}:${configuration.secret}`;
  if (authInstance === undefined || authInstanceKey !== instanceKey) {
    authInstance = createConfiguredAuth(configuration);
    authInstanceKey = instanceKey;
  }

  return authInstance ?? null;
}

export async function countOtherSessions(
  database: LaunchPathDatabase,
  session: ApplicationSession,
  now: Date,
): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(authSessions)
    .where(
      and(
        eq(authSessions.userId, session.principal.providerSubject),
        ne(authSessions.id, session.sessionId),
        gt(authSessions.expiresAt, now),
      ),
    );
  return row!.total;
}

export async function resolveApplicationSession(): Promise<SessionResolution> {
  let auth: ConfiguredAuth | null;

  try {
    auth = getConfiguredAuth();
  } catch {
    return { state: 'unavailable' };
  }

  if (auth === null) return { state: 'unconfigured' };

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session === null) return { state: 'anonymous' };

    return {
      state: 'authenticated',
      session: {
        sessionId: session.session.id,
        principal: {
          principalId: applicationPrincipalId(session.user.id),
          providerSubject: session.user.id,
          displayName: session.user.name || 'LaunchPath member',
          email: session.user.email,
          method: 'password',
        },
      },
    };
  } catch {
    return { state: 'unavailable' };
  }
}
