import { NextRequest, NextResponse } from 'next/server';

import { createRuntimeSandboxService } from '../../../../../adapters/sandbox/runtime';
import { SandboxNotFoundError } from '../../../../../modules/sandbox/service';

export async function POST(request: NextRequest) {
  const token = request.cookies.get('launchpath_demo_session')?.value;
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
