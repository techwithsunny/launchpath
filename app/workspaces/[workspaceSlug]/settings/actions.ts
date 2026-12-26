'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { readFields } from '@/app/form-fields';
import { reportServerError } from '@/adapters/observability/telemetry';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import type { FormState } from '@/components/workflow-form';
import { runAccessCommand } from '@/db/workspaces/access';
import { markNoticesRead, NOTICE_LIMIT } from '@/db/workspaces/notices';
import { writeOperationalLog } from '@/modules/observability/logger';

export type SettingsState = FormState & Readonly<{ token?: string }>;

const unavailable = {
  status: 'error',
  message: 'This change is not available to you.',
} as const;

function failed(event: string, error: unknown): SettingsState {
  writeOperationalLog({
    level: 'error',
    event,
    occurredAt: new Date().toISOString(),
    correlationId: randomUUID(),
    component: 'application',
    outcome: 'failure',
  });
  reportServerError(`action:${event}`, error);
  return {
    status: 'error',
    message: 'This could not be saved just now. Try again in a moment.',
  };
}

export async function settingsAction(
  _previous: FormState,
  formData: FormData,
): Promise<SettingsState> {
  const { workspaceSlug, intent, ...input } = readFields(formData);
  let close = async () => {};
  let result;
  try {
    const runtime = await openAuthorizedWorkspace(
      String(workspaceSlug),
      'workspace:manage-members',
    );
    if (runtime.state !== 'authenticated') return unavailable;
    close = runtime.close;
    result = await runAccessCommand(
      runtime.database,
      { workspaceId: runtime.workspace.id, actorUserId: runtime.user.id },
      String(intent),
      input,
    );
  } catch (error) {
    return failed('workspace.access.failed', error);
  } finally {
    await close();
  }
  const { ok, left, ...answer } = result;
  if (ok) revalidatePath('/workspaces', 'layout');
  if (left) redirect('/workspaces');
  return { status: ok ? 'success' : 'error', ...answer };
}

export async function readNoticesAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  let close = async () => {};
  try {
    const runtime = await openAuthorizedWorkspace(
      String(formData.get('workspaceSlug')),
      'workspace:view',
    );
    if (runtime.state !== 'authenticated') return unavailable;
    close = runtime.close;
    await markNoticesRead(
      runtime.database,
      { workspaceId: runtime.workspace.id, userId: runtime.user.id },
      String(formData.get('shown') ?? '')
        .split(' ')
        .slice(0, NOTICE_LIMIT),
      new Date(),
    );
    revalidatePath('/workspaces/[workspaceSlug]', 'page');
    return { status: 'success', message: 'Marked as read.' };
  } catch (error) {
    return failed('workspace.notices.failed', error);
  } finally {
    await close();
  }
}
