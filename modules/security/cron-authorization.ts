import { timingSafeEqual } from 'node:crypto';

export function isAuthorizedCron(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || secret.length < 16 || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(authorization);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}
