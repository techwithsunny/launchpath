import { NextRequest, NextResponse } from 'next/server';

import {
  attachCorrelationId,
  requestCorrelationId,
} from '../../../../modules/observability/request-context';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const correlationId = requestCorrelationId(request.headers);
  return attachCorrelationId(
    NextResponse.json(
      { status: 'alive', component: 'application', correlationId },
      { headers: { 'cache-control': 'no-store' } },
    ),
    correlationId,
  );
}
