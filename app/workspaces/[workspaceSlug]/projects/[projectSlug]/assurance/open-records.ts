import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import {
  loadAssuranceRecords,
  type ProjectScope,
  type Reader,
} from '@/db/assurance/records';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

type Address = Readonly<{ workspaceSlug: string; projectSlug: string }>;

/** Checks access, runs one read, and always closes the connection. */
export async function readProject<Value>(
  { workspaceSlug, projectSlug }: Address,
  path: string,
  read: (database: Reader, scope: ProjectScope) => Promise<Value | null>,
) {
  const runtime = await openAuthorizedWorkspace(
    workspaceSlug,
    'assurance:view',
  );
  if (runtime.state === 'anonymous')
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/${path}`,
    );
  if (runtime.state !== 'authenticated') notFound();
  try {
    const project = await new PostgresPrivateProjectRepository(
      runtime.database,
    ).findBySlug(runtime.workspace.id, projectSlug);
    const value =
      project === null
        ? null
        : await read(runtime.database, {
            workspaceId: runtime.workspace.id,
            projectId: project.id,
          });
    if (project === null || value === null) return notFound();
    const permissions = workspacePermissionsForRole(runtime.workspace.role);
    return {
      value,
      project,
      userId: runtime.user.id,
      canEdit: permissions.includes('assurance:edit'),
      canApprove: permissions.includes('assurance:approve'),
    } as const;
  } finally {
    await runtime.close();
  }
}

export const readRecords = (address: Address, path: string) =>
  readProject(address, path, loadAssuranceRecords);
