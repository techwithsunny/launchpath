import { publicExportRateLimiter } from '@/adapters/security/process-rate-limiter';
import { buildSafeHandoverCsv } from '@/domain/go-live-handover';

import { handoverLimits, readHandover } from '../read-handover';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  {
    params,
  }: Readonly<{
    params: Promise<{
      workspaceSlug: string;
      projectSlug: string;
      version: string;
    }>;
  }>,
): Promise<Response> {
  const address = await params;
  const { value: handover, userId } = await readHandover(address);
  const limit = publicExportRateLimiter.consume({
    key: `private-handover:${userId}`,
    now: Date.now(),
    limit: 30,
    windowMilliseconds: 60_000,
  });
  if (!limit.allowed)
    return new Response('Too many downloads. Try again in a minute.', {
      status: 429,
      headers: {
        'Cache-Control': 'private, no-store',
        'Retry-After': String(Math.ceil((limit.resetAt - Date.now()) / 1000)),
      },
    });
  if (!handover.verified)
    return new Response('This handover failed its integrity check.', {
      status: 409,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  const about = (item: string, value: string) => ({
    section: 'About this file',
    item,
    value,
    version: `v${handover.versionNumber}`,
  });
  const csv = buildSafeHandoverCsv(
    [
      about('Issued', handover.issuedAt.toISOString()),
      about('Downloaded', new Date().toISOString()),
      ...handover.rows,
    ],
    handoverLimits,
  );
  return new Response(csv, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="handover-v${handover.versionNumber}.csv"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
