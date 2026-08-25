import type {
  EntityId,
  IsoTimestamp,
  PrincipalId,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  MembershipStatus,
  WorkspaceRole,
} from '../../domain/workspace-permissions';

export type ApplicationUser = Readonly<{
  id: EntityId<'user'>;
  principalId: PrincipalId;
  authSubject: string;
  displayName: string;
}>;

export type WorkspaceSummary = Readonly<{
  id: WorkspaceId;
  slug: string;
  name: string;
  role: WorkspaceRole;
  status: MembershipStatus;
}>;

export type EnsureApplicationUserInput = Readonly<{
  principalId: PrincipalId;
  authSubject: string;
  displayName: string;
  occurredAt: IsoTimestamp;
}>;

export type CreateOwnedWorkspaceInput = Readonly<{
  id: WorkspaceId;
  eventId: EntityId<'workspace-access-event'>;
  membershipId: EntityId<'workspace-membership'>;
  ownerUserId: EntityId<'user'>;
  name: string;
  slug: string;
  occurredAt: IsoTimestamp;
}>;

export type CreateWorkspaceResult =
  | Readonly<{ created: true; workspace: WorkspaceSummary }>
  | Readonly<{ created: false; reason: 'slug-taken' }>;

export interface WorkspaceAccessRepository {
  ensureApplicationUser(
    input: EnsureApplicationUserInput,
  ): Promise<ApplicationUser>;
  listForUser(userId: EntityId<'user'>): Promise<readonly WorkspaceSummary[]>;
  findForUserBySlug(
    userId: EntityId<'user'>,
    slug: string,
  ): Promise<WorkspaceSummary | null>;
  createOwnedWorkspace(
    input: CreateOwnedWorkspaceInput,
  ): Promise<CreateWorkspaceResult>;
}
