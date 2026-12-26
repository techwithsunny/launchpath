import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';

import { entityId, type PrincipalId } from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import type {
  ApplicationUser,
  CreateWorkspaceResult,
  EnsureApplicationUserInput,
  WorkspaceAccessRepository,
  WorkspaceSummary,
} from '../../modules/workspaces/repository';
import type { LaunchPathDatabase } from '../client';
import {
  authUsers,
  users,
  workspaceAccessEvents,
  workspaceMemberships,
  workspaces,
} from '../schema';

function applicationUserId(authSubject: string) {
  return deterministicId<'user'>('user', authSubject);
}

function toApplicationUser(
  row: typeof users.$inferSelect,
  principalId: PrincipalId,
): ApplicationUser {
  if (row.authSubject === null) {
    throw new TypeError(
      'Authenticated application users require an auth subject.',
    );
  }
  return {
    id: entityId<'user'>(row.id),
    principalId,
    authSubject: row.authSubject,
    displayName: row.displayName,
  };
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

export class PostgresWorkspaceAccessRepository implements WorkspaceAccessRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async ensureApplicationUser(
    input: EnsureApplicationUserInput,
  ): Promise<ApplicationUser> {
    const [row] = await this.database
      .insert(users)
      .values({
        id: applicationUserId(input.authSubject),
        authSubject: input.authSubject,
        displayName: input.displayName,
        createdAt: new Date(input.occurredAt),
        updatedAt: new Date(input.occurredAt),
      })
      .onConflictDoUpdate({
        target: users.authSubject,
        set: {
          // A session can hold an old name for a few minutes, so read the account.
          displayName: sql`coalesce((select ${authUsers.name} from ${authUsers} where ${authUsers.id} = ${input.authSubject}), ${input.displayName})`,
          updatedAt: new Date(input.occurredAt),
        },
      })
      .returning();

    if (row === undefined) {
      throw new Error('Application user resolution returned no record.');
    }
    return toApplicationUser(row, input.principalId);
  }

  async listForUser(
    userId: Parameters<WorkspaceAccessRepository['listForUser']>[0],
  ): Promise<readonly WorkspaceSummary[]> {
    const rows = await this.database
      .select({
        id: workspaces.id,
        slug: workspaces.slug,
        name: workspaces.name,
        role: workspaceMemberships.role,
        status: workspaceMemberships.status,
      })
      .from(workspaceMemberships)
      .innerJoin(
        workspaces,
        eq(workspaces.id, workspaceMemberships.workspaceId),
      )
      .where(
        and(
          eq(workspaceMemberships.userId, userId),
          isNull(workspaces.closedAt),
        ),
      )
      .orderBy(asc(workspaces.name));

    return rows.map((row) => ({
      ...row,
      id: entityId<'workspace'>(row.id),
    }));
  }

  async findForUserBySlug(
    userId: Parameters<WorkspaceAccessRepository['findForUserBySlug']>[0],
    slug: string,
  ): Promise<WorkspaceSummary | null> {
    const [row] = await this.database
      .select({
        id: workspaces.id,
        slug: workspaces.slug,
        name: workspaces.name,
        role: workspaceMemberships.role,
        status: workspaceMemberships.status,
      })
      .from(workspaceMemberships)
      .innerJoin(
        workspaces,
        eq(workspaces.id, workspaceMemberships.workspaceId),
      )
      .where(
        and(
          eq(workspaceMemberships.userId, userId),
          eq(workspaces.slug, slug),
          isNull(workspaces.closedAt),
        ),
      )
      .limit(1);

    return row === undefined
      ? null
      : { ...row, id: entityId<'workspace'>(row.id) };
  }

  async createOwnedWorkspace(
    input: Parameters<WorkspaceAccessRepository['createOwnedWorkspace']>[0],
  ): Promise<CreateWorkspaceResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        // A deleted account can still hold a session for a few minutes.
        const [owner] = await transaction
          .select({ id: users.id })
          .from(users)
          .where(
            and(eq(users.id, input.ownerUserId), isNotNull(users.authSubject)),
          )
          .for('share');
        if (owner === undefined)
          throw new Error('The account no longer exists.');
        const [workspace] = await transaction
          .insert(workspaces)
          .values({
            id: input.id,
            name: input.name,
            slug: input.slug,
            createdAt: new Date(input.occurredAt),
            updatedAt: new Date(input.occurredAt),
          })
          .returning();
        if (workspace === undefined) {
          throw new Error('Workspace creation returned no record.');
        }

        await transaction.insert(workspaceMemberships).values({
          id: input.membershipId,
          workspaceId: input.id,
          userId: input.ownerUserId,
          role: 'owner',
          status: 'active',
          createdAt: new Date(input.occurredAt),
          updatedAt: new Date(input.occurredAt),
        });
        await transaction.insert(workspaceAccessEvents).values({
          id: input.eventId,
          workspaceId: input.id,
          actorUserId: input.ownerUserId,
          action: 'workspace.created',
          occurredAt: new Date(input.occurredAt),
          afterSummary: { role: 'owner', slug: input.slug },
        });

        return {
          created: true,
          workspace: {
            id: entityId<'workspace'>(workspace.id),
            name: workspace.name,
            slug: workspace.slug,
            role: 'owner',
            status: 'active',
          },
        } as const;
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { created: false, reason: 'slug-taken' };
      throw error;
    }
  }
}
