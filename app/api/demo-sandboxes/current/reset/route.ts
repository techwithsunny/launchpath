import { NextRequest, NextResponse } from 'next/server';

import { createRuntimeSandboxService } from '../../../../../adapters/sandbox/runtime';
import { SandboxNotFoundError } from '../../../../../modules/sandbox/service';
import {
  isTrustedMutationRequest,
  sandboxCookieName,
} from '../../../../../modules/security/request-guard';

export async function POST(request: NextRequest) {
  if (
    !isTrustedMutationRequest({
      method: request.method,
      requestOrigin: request.nextUrl.origin,
      origin: request.headers.get('origin'),
      secFetchSite: request.headers.get('sec-fetch-site'),
    })
  )
    return NextResponse.json(
      { error: 'Untrusted state-changing request.' },
      { status: 403 },
    );
  const token = request.cookies.get(
    sandboxCookieName(process.env.NODE_ENV === 'production'),
  )?.value;
  if (!token)
    return NextResponse.json({ error: 'Sandbox missing.' }, { status: 404 });
  const runtime = createRuntimeSandboxService();
  try {
    return NextResponse.json({
      session: await runtime.service.reset(token, new Date()),
    });
  } catch (error) {
    if (error instanceof SandboxNotFoundError)
      return NextResponse.json({ error: 'Sandbox expired.' }, { status: 404 });
    return NextResponse.json(
      { error: 'Sandbox unavailable.' },
      { status: 503 },
    );
  } finally {
    await runtime.close();
  }
}
