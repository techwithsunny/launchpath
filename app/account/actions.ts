'use server';

import { createHash } from 'node:crypto';

import { headers } from 'next/headers';

import { getConfiguredAuth } from '@/adapters/auth/better-auth';
import { reportServerError } from '@/adapters/observability/telemetry';
import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import type { FormState } from '@/components/workflow-form';
import { PostgresDemoSandboxRateLimiter } from '@/db/repositories/demo-sandbox-repository';
import { deleteAccount } from '@/db/workspaces/access';

const later = {
  status: 'error',
  message: 'Your account could not be reached just now. Nothing was deleted.',
} as const;

export async function deleteAccountAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  let close = async () => {};
  try {
    const auth = getConfiguredAuth();
    const runtime = await openWorkspaceRuntime('account.delete');
    if (auth === null || runtime.state !== 'authenticated') return later;
    close = runtime.close;
    // Calls made from the server skip the sign-in limits, so this has its own,
    // kept in the database so every server counts the same tries.
    const allowed = await new PostgresDemoSandboxRateLimiter(
      runtime.database,
    ).consume({
      keyDigest: createHash('sha256')
        .update(`delete-account:${runtime.user.id}`)
        .digest('hex'),
      now: new Date(),
      limit: 5,
      windowMinutes: 10,
    });
    if (!allowed)
      return {
        status: 'error',
        message: 'Too many tries. Wait ten minutes and try again.',
      };
    if (formData.get('understood') !== 'on')
      return { status: 'error', message: 'Tick the box to confirm first.' };
    try {
      await auth.api.verifyPassword({
        body: { password: String(formData.get('password') ?? '') },
        headers: await headers(),
      });
    } catch {
      return { status: 'error', message: 'That password is not right.' };
    }
    const result = await deleteAccount(runtime.database, runtime.user.id);
    return {
      status: result.ok ? 'success' : 'error',
      message: result.message,
    };
  } catch (error) {
    reportServerError('action:account.delete.failed', error);
    return later;
  } finally {
    await close();
  }
}
