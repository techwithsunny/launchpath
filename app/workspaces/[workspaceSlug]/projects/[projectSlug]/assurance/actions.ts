'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { readFields } from '@/app/form-fields';
import { reportServerError } from '@/adapters/observability/telemetry';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import type { FormState } from '@/components/workflow-form';
import { findCommand, runAssuranceCommand } from '@/db/assurance';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { writeOperationalLog } from '@/modules/observability/logger';

export async function assuranceAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { workspaceSlug, projectSlug, intent, ...input } = readFields(formData);
  const command = findCommand(String(intent));
  const unavailable = {
    status: 'error',
    message: 'This change is not available to you.',
  } as const;
  if (command === null) return unavailable;
  let close = async () => {};
  try {
    const runtime = await openAuthorizedWorkspace(
      String(workspaceSlug),
      command.permission,
    );
    if (runtime.state !== 'authenticated') return unavailable;
    close = runtime.close;
    const project = await new PostgresPrivateProjectRepository(
      runtime.database,
    ).findBySlug(runtime.workspace.id, String(projectSlug));
    if (project === null) return unavailable;
    const result = await runAssuranceCommand(
      runtime.database,
      {
        workspaceId: runtime.workspace.id,
        projectId: project.id,
        actorUserId: runtime.user.id,
      },
      String(intent),
      input,
    );
    if (result.ok)
      revalidatePath(
        '/workspaces/[workspaceSlug]/projects/[projectSlug]',
        'layout',
      );
    return {
      status: result.ok ? 'success' : 'error',
      message: result.message,
    };
  } catch (error) {
    // The person keeps what they typed. Nothing was saved, because the change
    // and its audit event share one transaction.
    writeOperationalLog({
      level: 'error',
      event: 'private-assurance.command.failed',
      occurredAt: new Date().toISOString(),
      correlationId: randomUUID(),
      component: 'application',
      outcome: 'failure',
      errorCode: String(intent),
    });
    reportServerError('action:private-assurance.command.failed', error);
    return {
      status: 'error',
      message: 'This could not be saved just now. Try again in a moment.',
    };
  } finally {
    await close();
  }
}
