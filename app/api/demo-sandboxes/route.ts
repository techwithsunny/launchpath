import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { createRuntimeSandboxService } from '../../../adapters/sandbox/runtime';
import { SandboxLimitError } from '../../../modules/sandbox/service';
import {
  attachCorrelationId,
  requestCorrelationId,
} from '../../../modules/observability/request-context';
import { traceOperation } from '../../../modules/observability/trace';
import {
  isTrustedMutationRequest,
  sandboxCookieName,
} from '../../../modules/security/request-guard';

const requestSchema = z.object({
  source: z.enum(['juniper-metrics', 'northstar-freight']),
});

export async function POST(request: NextRequest) {
  const correlationId = requestCorrelationId(request.headers);
  if (
    !isTrustedMutationRequest({
      method: request.method,
      requestOrigin: request.nextUrl.origin,
      origin: request.headers.get('origin'),
      secFetchSite: request.headers.get('sec-fetch-site'),
    })
  )
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Untrusted state-changing request.' },
        { status: 403 },
      ),
      correlationId,
    );
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return attachCorrelationId(
      NextResponse.json({ error: 'Invalid sandbox source.' }, { status: 400 }),
      correlationId,
    );
  const runtime = createRuntimeSandboxService();
  try {
    const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0];
    const clientKey = forwarded?.trim() || 'local-anonymous-demo';
    const { token, session } = await traceOperation({
      name: 'sandbox.create',
      correlationId,
      component: 'database',
      metric: 'query_latency_ms',
      run: () =>
        runtime.service.create({
          source: parsed.data.source,
          clientKey,
          now: new Date(),
        }),
    });
    const response = NextResponse.json({ session });
    response.cookies.set(
      sandboxCookieName(process.env.NODE_ENV === 'production'),
      token,
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        expires: session.expiresAt,
      },
    );
    return attachCorrelationId(response, correlationId);
  } catch (error) {
    if (error instanceof SandboxLimitError)
      return attachCorrelationId(
        NextResponse.json(
          { error: 'Sandbox creation limit reached. Try again later.' },
          { status: 429 },
        ),
        correlationId,
      );
    return attachCorrelationId(
      NextResponse.json(
        { error: 'The disposable sandbox is temporarily unavailable.' },
        { status: 503 },
      ),
      correlationId,
    );
  } finally {
    await runtime.close();
  }
}
