import { NextRequest, NextResponse } from 'next/server';

import { reportServerError } from '../../../../adapters/observability/telemetry';
import { deleteExpiredRecords } from '../../../../adapters/observability/retention';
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
  // Started first and awaited last, so neither clean-up can stop or hide the other.
  const expiring = deleteExpiredRecords(new Date()).then(
    () => 'complete',
    (error: unknown) => {
      reportServerError('/api/jobs/sandbox-cleanup', error);
      return 'failed';
    },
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
    const expiredRecords = await expiring;
    return attachCorrelationId(
      NextResponse.json(
        {
          status:
            expiredRecords === 'failed' ? 'attention-required' : 'complete',
          deleted,
          expiredRecords,
        },
        {
          status: expiredRecords === 'failed' ? 503 : 200,
          headers: { 'cache-control': 'no-store' },
        },
      ),
      correlationId,
    );
  } catch (error) {
    reportServerError('/api/jobs/sandbox-cleanup', error);
    return attachCorrelationId(
      NextResponse.json(
        {
          error: 'Scheduled sandbox cleanup is temporarily unavailable.',
          expiredRecords: await expiring,
        },
        { status: 503 },
      ),
      correlationId,
    );
  } finally {
    await runtime.close();
  }
}
