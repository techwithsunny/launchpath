import type { WorkspaceId } from './contracts';
import type { PermissionDecision } from './permissions';

export const workspaceRoles = [
  'owner',
  'implementation-lead',
  'contributor',
  'viewer',
] as const;

export type WorkspaceRole = (typeof workspaceRoles)[number];

export const workspaceActions = [
  'workspace:view',
  'workspace:manage-members',
  'template:view',
  'template:create',
  'template:edit',
  'template:publish',
  'project:view',
  'project:create',
  'discovery:view',
  'discovery:edit',
  'scope:view',
  'scope:edit',
  'scope:publish',
  'data:view',
  'data:upload',
  'data:delete',
  'data:edit',
  'data:publish',
  'integration:view',
  'integration:edit',
  'integration:run',
  'assurance:view',
  'assurance:edit',
  'assurance:approve',
] as const;

export type WorkspaceAction = (typeof workspaceActions)[number];
export type MembershipStatus = 'active' | 'suspended';

export type WorkspaceMembership = Readonly<{
  workspaceId: WorkspaceId;
  role: WorkspaceRole;
  status: MembershipStatus;
}>;

const viewActions: readonly WorkspaceAction[] = [
  'workspace:view',
  'template:view',
  'project:view',
  'discovery:view',
  'scope:view',
  'data:view',
  'integration:view',
  'assurance:view',
];

const roleActions: Readonly<Record<WorkspaceRole, readonly WorkspaceAction[]>> =
  {
    owner: workspaceActions,
    'implementation-lead': workspaceActions.filter(
      (action) => action !== 'workspace:manage-members',
    ),
    contributor: [
      ...viewActions,
      'discovery:edit',
      'scope:edit',
      'data:upload',
      'data:delete',
      'data:edit',
      'integration:edit',
      'integration:run',
      'assurance:edit',
    ],
    viewer: viewActions,
  };

export function workspacePermissionsForRole(
  role: WorkspaceRole,
): readonly WorkspaceAction[] {
  return roleActions[role];
}

export function evaluateWorkspacePermission(
  input: Readonly<{
    action: WorkspaceAction;
    requestedWorkspaceId: WorkspaceId;
    membership: WorkspaceMembership | null;
  }>,
): PermissionDecision {
  if (input.membership === null || input.membership.status !== 'active') {
    return { allowed: false, reason: 'authentication-required' };
  }

  if (input.membership.workspaceId !== input.requestedWorkspaceId) {
    return { allowed: false, reason: 'workspace-mismatch' };
  }

  return roleActions[input.membership.role].includes(input.action)
    ? { allowed: true }
    : { allowed: false, reason: 'insufficient-role' };
}

export function workspaceRoleLabel(role: WorkspaceRole): string {
  switch (role) {
    case 'owner':
      return 'Owner';
    case 'implementation-lead':
      return 'Implementation lead';
    case 'contributor':
      return 'Contributor';
    case 'viewer':
      return 'Viewer';
  }
}

export function normalizeWorkspaceSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
