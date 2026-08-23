import { createHash } from 'node:crypto';

import { publicExportRateLimiter } from '@/adapters/security/process-rate-limiter';
import { buildHandoverWorkspace } from '@/modules/go-live/handover-workspace';

export function GET(
  request: Request,
  context: { params: Promise<{ projectSlug: string }> },
) {
  return context.params.then(({ projectSlug }) => {
    const forwardedFor =
      request.headers.get('x-vercel-forwarded-for') ??
      request.headers.get('x-forwarded-for') ??
      'local-public-export';
    const clientDigest = createHash('sha256')
      .update(forwardedFor.split(',')[0]?.trim() ?? forwardedFor)
      .digest('hex');
    const limit = publicExportRateLimiter.consume({
      key: `handover:${clientDigest}`,
      now: Date.now(),
      limit: 30,
      windowMilliseconds: 60_000,
    });
    const limitHeaders = {
      'RateLimit-Limit': '30',
      'RateLimit-Remaining': String(limit.remaining),
      'RateLimit-Reset': String(Math.ceil(limit.resetAt / 1000)),
    };
    if (!limit.allowed)
      return new Response('Export rate limit reached.', {
        status: 429,
        headers: limitHeaders,
      });
    const workspace = buildHandoverWorkspace(projectSlug);
    if (!workspace) return new Response('Not found', { status: 404 });
    return new Response(workspace.csv, {
      headers: {
        'Content-Disposition':
          'attachment; filename="juniper-metrics-fictional-handover.csv"',
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        ...limitHeaders,
      },
    });
  });
}
