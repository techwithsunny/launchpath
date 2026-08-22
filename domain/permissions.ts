import type { PrincipalId, WorkspaceId } from './contracts';

export type PrincipalKind =
  'public-visitor' | 'anonymous-demo' | 'workspace-member' | 'system';

export type PermissionPrincipal = Readonly<{
  id: PrincipalId;
  kind: PrincipalKind;
  workspaceIds: readonly WorkspaceId[];
}>;

export type PermissionDecision =
  | Readonly<{ allowed: true }>
  | Readonly<{
      allowed: false;
      reason:
        | 'authentication-required'
        | 'canonical-record-read-only'
        | 'insufficient-role'
        | 'workspace-mismatch';
    }>;

export type PermissionInput<Action extends string, Resource> = Readonly<{
  action: Action;
  principal: PermissionPrincipal;
  resource: Resource;
  workspaceId: WorkspaceId;
}>;

export interface PermissionPolicy<Action extends string, Resource> {
  evaluate(input: PermissionInput<Action, Resource>): PermissionDecision;
}
