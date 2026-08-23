import { NextRequest, NextResponse } from 'next/server';

import { createRuntimeHealthChecks } from '../../../../adapters/observability/runtime-health';
import { buildHealthReport } from '../../../../domain/observability';
import { writeOperationalLog } from '../../../../modules/observability/logger';
import {
  attachCorrelationId,
  requestCorrelationId,
} from '../../../../modules/observability/request-context';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const correlationId = requestCorrelationId(request.headers);
  const components = await Promise.all(
    createRuntimeHealthChecks().map((check) => check()),
  );
  const report = buildHealthReport({
    checkedAt: new Date().toISOString(),
    correlationId,
    components,
  });
  for (const component of report.components) {
    writeOperationalLog({
      level: component.state === 'failed' ? 'error' : 'info',
      event: 'health.component.checked',
      occurredAt: report.checkedAt,
      correlationId,
      component: component.component,
      outcome: component.state === 'failed' ? 'failure' : 'success',
      durationMs: component.latencyMs,
      ...(component.state === 'failed' ? { errorCode: component.code } : {}),
    });
  }
  return attachCorrelationId(
    NextResponse.json(report, {
      status: report.status === 'ready' ? 200 : 503,
      headers: { 'cache-control': 'no-store' },
    }),
    correlationId,
  );
}
