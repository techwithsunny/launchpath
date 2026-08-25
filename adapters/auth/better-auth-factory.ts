import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import type { LaunchPathDatabase } from '../../db/client';
import {
  authAccounts,
  authRateLimits,
  authSessions,
  authUsers,
  authVerifications,
} from '../../db/schema';

export type BetterAuthRuntimeConfiguration = Readonly<{
  baseUrl: string;
  secret: string;
}>;

export function createLaunchPathAuth(
  database: LaunchPathDatabase,
  configuration: BetterAuthRuntimeConfiguration,
) {
  return betterAuth({
    appName: 'LaunchPath',
    baseURL: configuration.baseUrl,
    secret: configuration.secret,
    database: drizzleAdapter(database, {
      provider: 'pg',
      schema: {
        user: authUsers,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
        rateLimit: authRateLimits,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 * 5 },
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
    },
    trustedOrigins: [configuration.baseUrl],
    advanced: {
      useSecureCookies: configuration.baseUrl.startsWith('https://'),
    },
  });
}
