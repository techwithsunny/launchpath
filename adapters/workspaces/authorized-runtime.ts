import type { WorkspaceAction } from '../../domain/workspace-permissions';
import { evaluateWorkspacePermission } from '../../domain/workspace-permissions';
import type { WorkspaceSummary } from '../../modules/workspaces/repository';
import {
  openWorkspaceRuntime,
  type WorkspaceRuntimeResolution,
} from './runtime';

type AuthenticatedRuntime = Extract<
  WorkspaceRuntimeResolution,
  { state: 'authenticated' }
>;

export type AuthorizedWorkspaceResolution =
  | Exclude<WorkspaceRuntimeResolution, { state: 'authenticated' }>
  | Readonly<{ state: 'forbidden' }>
  | (AuthenticatedRuntime & Readonly<{ workspace: WorkspaceSummary }>);

export async function openAuthorizedWorkspace(
  workspaceSlug: string,
  action: WorkspaceAction,
): Promise<AuthorizedWorkspaceResolution> {
  const runtime = await openWorkspaceRuntime(action);
  if (runtime.state !== 'authenticated') return runtime;

  let membership;
  try {
    membership = await runtime.repository.findForUserBySlug(
      runtime.user.id,
      workspaceSlug,
    );
  } catch (error) {
    // The caller never receives this runtime, so nobody else can close it.
    await runtime.close();
    throw error;
  }
  if (membership === null) {
    await runtime.close();
    return { state: 'forbidden' };
  }

  const decision = evaluateWorkspacePermission({
    action,
    requestedWorkspaceId: membership.id,
    membership: {
      workspaceId: membership.id,
      role: membership.role,
      status: membership.status,
    },
  });
  if (!decision.allowed) {
    await runtime.close();
    return { state: 'forbidden' };
  }

  return { ...runtime, workspace: membership };
}
