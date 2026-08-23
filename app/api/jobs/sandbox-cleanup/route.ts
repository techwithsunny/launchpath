import { NextRequest, NextResponse } from 'next/server';

import { createRuntimeSandboxService } from '../../../../adapters/sandbox/runtime';
import {
  attachCorrelationId,
  requestCorrelationId,
} from '../../../../modules/observability/request-context';
import { traceOperation } from '../../../../modules/observability/trace';
import { isAuthorizedCron } from '../../../../modules/security/cron-authorization';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const correlationId = requestCorrelationId(request.headers);
  if (
    !isAuthorizedCron(
      request.headers.get('authorization'),
      process.env.CRON_SECRET,
    )
  )
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Scheduled job authorization failed.' },
        { status: 401 },
      ),
      correlationId,
    );
  const runtime = createRuntimeSandboxService();
  try {
    const deleted = await traceOperation({
      name: 'sandbox.cleanup',
      correlationId,
      component: 'worker',
      metric: 'background_job_duration_ms',
      run: () => runtime.service.cleanup(new Date()),
    });
    return attachCorrelationId(
      NextResponse.json(
        { status: 'complete', deleted },
        { headers: { 'cache-control': 'no-store' } },
      ),
      correlationId,
    );
  } catch {
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Scheduled sandbox cleanup is temporarily unavailable.' },
        { status: 503 },
      ),
      correlationId,
    );
  } finally {
    await runtime.close();
  }
}
