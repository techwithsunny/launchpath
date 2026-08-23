import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { createRuntimeSandboxService } from '../../../../adapters/sandbox/runtime';
import { SandboxNotFoundError } from '../../../../modules/sandbox/service';
import {
  isTrustedMutationRequest,
  sandboxCookieName,
} from '../../../../modules/security/request-guard';

const mutationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('mapping'), outcome: z.enum(['pass', 'fail']) }),
  z.object({ kind: z.literal('uat'), outcome: z.enum(['pass', 'fail']) }),
  z.object({
    kind: z.literal('risk'),
    outcome: z.enum(['accepted', 'open']),
  }),
]);

function missing() {
  return NextResponse.json(
    { error: 'Sandbox session is missing or expired.' },
    { status: 404 },
  );
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(
    sandboxCookieName(process.env.NODE_ENV === 'production'),
  )?.value;
  if (!token) return missing();
  const runtime = createRuntimeSandboxService();
  try {
    return NextResponse.json({
      session: await runtime.service.read(token, new Date()),
    });
  } catch (error) {
    if (error instanceof SandboxNotFoundError) return missing();
    return NextResponse.json(
      { error: 'Sandbox unavailable.' },
      { status: 503 },
    );
  } finally {
    await runtime.close();
  }
}

export async function PATCH(request: NextRequest) {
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
  const parsed = mutationSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!token || !parsed.success) return missing();
  const runtime = createRuntimeSandboxService();
  try {
    const session = await runtime.service.mutate(
      token,
      parsed.data,
      new Date(),
    );
    return NextResponse.json({ session });
  } catch (error) {
    if (error instanceof SandboxNotFoundError) return missing();
    return NextResponse.json(
      { error: 'Sandbox unavailable.' },
      { status: 503 },
    );
  } finally {
    await runtime.close();
  }
}

export async function DELETE(request: NextRequest) {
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
  const cookieName = sandboxCookieName(process.env.NODE_ENV === 'production');
  const token = request.cookies.get(cookieName)?.value;
  if (token) {
    const runtime = createRuntimeSandboxService();
    try {
      await runtime.service.delete(token);
    } finally {
      await runtime.close();
    }
  }
  const response = NextResponse.json({ deleted: true });
  response.cookies.delete(cookieName);
  return response;
}
