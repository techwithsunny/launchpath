'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { findCommand, runAssuranceCommand } from '@/db/assurance';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { writeOperationalLog } from '@/modules/observability/logger';

export type AssuranceActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

/** Fields named with a trailing [] hold every ticked value; the rest hold one. */
function readFields(formData: FormData): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith('$')) continue;
    fields[key.replace(/\[\]$/, '')] = key.endsWith('[]')
      ? formData.getAll(key).map(String).filter(Boolean)
      : String(formData.get(key));
  }
  return fields;
}

export async function assuranceAction(
  _previous: AssuranceActionState,
  formData: FormData,
): Promise<AssuranceActionState> {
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
  } catch {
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
    return {
      status: 'error',
      message: 'This could not be saved just now. Try again in a moment.',
    };
  } finally {
    await close();
  }
}
