import { getConfiguredAuth } from '@/adapters/auth/better-auth';
import { toNextJsHandler } from 'better-auth/next-js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function unavailable(): Response {
  return Response.json(
    { error: 'Authentication is unavailable for this environment.' },
    { status: 503 },
  );
}

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = getConfiguredAuth();
    return auth === null ? unavailable() : toNextJsHandler(auth).GET(request);
  } catch {
    return unavailable();
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = getConfiguredAuth();
    return auth === null ? unavailable() : toNextJsHandler(auth).POST(request);
  } catch {
    return unavailable();
  }
}
