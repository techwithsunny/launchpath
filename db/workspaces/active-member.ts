import { and, eq } from 'drizzle-orm';

import { workspaceId as asWorkspaceId } from '../../domain/contracts';
import {
  evaluateWorkspacePermission,
  type WorkspaceAction,
} from '../../domain/workspace-permissions';
import type { Transaction } from '../assurance/command';
import { workspaceMemberships } from '../schema';

/** What each recorded change needs. The first match wins. */
const permissions: readonly (readonly [string, WorkspaceAction])[] = [
  ['project.created', 'project:create'],
  ['discovery.', 'discovery:edit'],
  ['scope.baseline.published', 'scope:publish'],
  ['scope.', 'scope:edit'],
  ['data-upload.object-delete-requested', 'data:delete'],
  ['data-upload.', 'data:upload'],
  ['target-schema.published', 'data:publish'],
  ['target-schema.', 'data:edit'],
  ['mapping-set.published', 'data:publish'],
  ['mapping-set.', 'data:edit'],
  ['validation-run.', 'data:edit'],
  ['migration-preview.', 'data:publish'],
  ['simulated-import.', 'data:publish'],
  ['interim-export.revoked', 'data:delete'],
  ['interim-export.delete-requested', 'data:delete'],
  ['interim-export.', 'data:edit'],
  ['private-integration-mock-suite.', 'integration:run'],
  ['private-integration-plan.', 'integration:edit'],
  ['template.created', 'template:create'],
  ['template.cloned', 'template:create'],
  ['template.draft.', 'template:edit'],
  ['template.', 'template:publish'],
];

export function permissionForChange(change: string): WorkspaceAction {
  const found = permissions.find(([prefix]) => change.startsWith(prefix));
  if (!found) throw new Error('This change has no permission assigned.');
  return found[1];
}

/**
 * Private writes call this inside their transaction. Permission is checked when
 * a request starts, so without it someone suspended or given a smaller role a
 * moment later could still finish a change. The shared lock makes a change of
 * access wait its turn.
 */
export async function confirmMember(
  tx: Transaction,
  workspaceId: string,
  userId: string,
  change: string,
): Promise<void> {
  const [member] = await tx
    .select({
      role: workspaceMemberships.role,
      status: workspaceMemberships.status,
    })
    .from(workspaceMemberships)
    .where(
      and(
        eq(workspaceMemberships.workspaceId, workspaceId),
        eq(workspaceMemberships.userId, userId),
      ),
    )
    .for('share');
  const requestedWorkspaceId = asWorkspaceId(workspaceId);
  const { allowed } = evaluateWorkspacePermission({
    action: permissionForChange(change),
    requestedWorkspaceId,
    membership: member
      ? { ...member, workspaceId: requestedWorkspaceId }
      : null,
  });
  if (!allowed)
    throw new Error('The member lost access before this change was saved.');
}
