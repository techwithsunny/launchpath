import { z } from 'zod';

const configurationSchema = z.object({
  baseUrl: z.url(),
  databaseUrl: z
    .url()
    .refine((value) =>
      ['postgres:', 'postgresql:'].includes(new URL(value).protocol),
    ),
  secret: z.string().min(32),
});

export type AuthConfiguration = Readonly<{
  baseUrl: string;
  databaseUrl: string;
  secret: string;
}>;

export function readAuthConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
): AuthConfiguration | null {
  const baseUrl = (
    environment.BETTER_AUTH_URL ?? environment.NEXT_PUBLIC_SITE_URL
  )?.trim();
  const databaseUrl = environment.DATABASE_URL?.trim();
  const secret = environment.BETTER_AUTH_SECRET?.trim();

  if (environment.BETTER_AUTH_SECRET === undefined) return null;

  const parsed = configurationSchema.safeParse({
    baseUrl,
    databaseUrl,
    secret,
  });

  if (!parsed.success) {
    throw new TypeError(
      'Better Auth requires DATABASE_URL, a valid BETTER_AUTH_URL or NEXT_PUBLIC_SITE_URL, and a BETTER_AUTH_SECRET of at least 32 characters.',
    );
  }

  return parsed.data;
}
