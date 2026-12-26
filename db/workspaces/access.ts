import { createHash, randomBytes } from 'node:crypto';

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  notLike,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { z } from 'zod';

import type { WorkspaceId } from '../../domain/contracts';
import {
  hasOtherOwner,
  INVITATION_LIFETIME_MS,
  invitableRoles,
  invitationState,
  MEMBER_LIMIT,
  OPEN_INVITATION_LIMIT,
} from '../../domain/workspace-access';
import {
  evaluateWorkspacePermission,
  workspaceRoleLabel,
  workspaceRoles,
  type WorkspaceRole,
} from '../../domain/workspace-permissions';
import {
  AssuranceRefusal as Refusal,
  checkVersion,
  newId,
  refuse,
  type Transaction,
} from '../assurance/command';
import { id, version } from '../assurance/fields';
import type { LaunchPathDatabase } from '../client';
import {
  authUsers,
  dataUploads,
  implementationProjects,
  notifications,
  users,
  workspaceAccessEvents,
  workspaceInvitations,
  workspaceMemberships,
  workspaces,
} from '../schema';
import { addNotices } from './notices';

export type AccessResult = Readonly<{
  ok: boolean;
  message: string;
  /** Returned once, when an invitation is made. Only its hash is stored. */
  token?: string;
  /** The person who made the change can no longer open the settings. */
  left?: true;
}>;

const tokenDigest = (token: string) =>
  `sha256:${createHash('sha256').update(token).digest('hex')}`;

/** Every membership change takes this lock first, so they run one at a time. */
async function lockWorkspace(tx: Transaction, workspaceId: string) {
  const [workspace] = await tx
    .select()
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.closedAt)))
    .for('no key update');
  return workspace ?? null;
}

const lockMembers = (tx: Transaction, workspaceId: string) =>
  tx
    .select({
      id: workspaceMemberships.id,
      userId: workspaceMemberships.userId,
      role: workspaceMemberships.role,
      status: workspaceMemberships.status,
      version: workspaceMemberships.version,
      name: users.displayName,
    })
    .from(workspaceMemberships)
    .innerJoin(users, eq(users.id, workspaceMemberships.userId))
    .where(eq(workspaceMemberships.workspaceId, workspaceId))
    .orderBy(asc(workspaceMemberships.id))
    .for('update', { of: workspaceMemberships });

type Members = Awaited<ReturnType<typeof lockMembers>>;

type Context = Readonly<{
  tx: Transaction;
  workspace: typeof workspaces.$inferSelect;
  members: Members;
  actorUserId: string;
  now: Date;
}>;

type Outcome = Readonly<{
  message: string;
  subjectUserId?: string;
  summary?: Readonly<Record<string, string>>;
  token?: string;
}>;

function command<Schema extends z.ZodType>(
  schema: Schema,
  run: (context: Context, input: z.output<Schema>) => Promise<Outcome>,
) {
  return {
    schema,
    run: run as (context: Context, input: never) => Promise<Outcome>,
  };
}

const withdrawInvitations = (
  tx: Transaction,
  workspaceId: string,
  now: Date,
  createdByUserId?: string,
) =>
  tx
    .update(workspaceInvitations)
    .set({ revokedAt: now })
    .where(
      and(
        eq(workspaceInvitations.workspaceId, workspaceId),
        isNull(workspaceInvitations.acceptedAt),
        isNull(workspaceInvitations.revokedAt),
        createdByUserId
          ? eq(workspaceInvitations.createdByUserId, createdByUserId)
          : undefined,
      ),
    );

const memberInput = { memberId: id, expectedVersion: version };

function findMember(
  { members }: Context,
  input: Readonly<{ memberId: string; expectedVersion: number }>,
) {
  const member =
    members.find((row) => row.id === input.memberId) ??
    refuse('That member is not in this workspace. Refresh and try again.');
  checkVersion(member, input.expectedVersion);
  return member;
}

/** Losing the owner role also ends the links that person handed out. */
async function stopOwning(context: Context, member: Members[number]) {
  if (member.role !== 'owner' || member.status !== 'active') return;
  if (!hasOtherOwner(context.members, member.userId))
    refuse('A workspace needs an active owner. Make someone else owner first.');
  await withdrawInvitations(
    context.tx,
    context.workspace.id,
    context.now,
    member.userId,
  );
}

const updateMember = (
  { tx, now }: Context,
  member: Members[number],
  change: Partial<Pick<Members[number], 'role' | 'status'>>,
) =>
  tx
    .update(workspaceMemberships)
    .set({ ...change, updatedAt: now, version: member.version + 1 })
    .where(eq(workspaceMemberships.id, member.id));

const commands = {
  'invitation.create': command(
    z.object({ role: z.enum(invitableRoles) }),
    async ({ tx, workspace, actorUserId, now }, { role }) => {
      const [open] = await tx
        .select({ total: count() })
        .from(workspaceInvitations)
        .where(
          and(
            eq(workspaceInvitations.workspaceId, workspace.id),
            isNull(workspaceInvitations.acceptedAt),
            isNull(workspaceInvitations.revokedAt),
            gt(workspaceInvitations.expiresAt, now),
          ),
        );
      if (open!.total >= OPEN_INVITATION_LIMIT)
        refuse(
          `A workspace can have ${OPEN_INVITATION_LIMIT} open invitations. Withdraw one first.`,
        );
      const token = randomBytes(32).toString('base64url');
      await tx.insert(workspaceInvitations).values({
        id: newId('workspace-invitation'),
        workspaceId: workspace.id,
        role,
        tokenDigest: tokenDigest(token),
        createdByUserId: actorUserId,
        createdAt: now,
        expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS),
      });
      return {
        message:
          'Copy this link now. It is shown once, works for one person, and stops after seven days.',
        summary: { role },
        token,
      };
    },
  ),
  'invitation.withdraw': command(
    z.object({ invitationId: id }),
    async ({ tx, workspace, now }, { invitationId }) => {
      const [withdrawn] = await tx
        .update(workspaceInvitations)
        .set({ revokedAt: now })
        .where(
          and(
            eq(workspaceInvitations.workspaceId, workspace.id),
            eq(workspaceInvitations.id, invitationId),
            isNull(workspaceInvitations.acceptedAt),
            isNull(workspaceInvitations.revokedAt),
          ),
        )
        .returning({ role: workspaceInvitations.role });
      if (!withdrawn) return refuse('That invitation is already closed.');
      return {
        message: 'The link no longer works.',
        summary: { role: withdrawn.role },
      };
    },
  ),
  'member.role': command(
    z.object({ ...memberInput, role: z.enum(workspaceRoles) }),
    async (context, input) => {
      const member = findMember(context, input);
      if (member.role === input.role)
        refuse(`${member.name} already has that role.`);
      await stopOwning(context, member);
      await updateMember(context, member, { role: input.role });
      if (member.userId !== context.actorUserId)
        await addNotices(
          context.tx,
          { workspaceId: context.workspace.id, at: context.now },
          {
            kind: 'role-changed',
            detail: input.role,
            userIds: [member.userId],
          },
        );
      return {
        message: `${member.name} is now ${workspaceRoleLabel(input.role).toLowerCase()}.`,
        subjectUserId: member.userId,
        summary: { from: member.role, role: input.role },
      };
    },
  ),
  'member.suspend': command(z.object(memberInput), async (context, input) => {
    const member = findMember(context, input);
    if (member.status === 'suspended')
      refuse(`${member.name} is already suspended.`);
    await stopOwning(context, member);
    await updateMember(context, member, { status: 'suspended' });
    return {
      message: `${member.name} can no longer open this workspace.`,
      subjectUserId: member.userId,
      summary: { role: member.role, status: 'suspended' },
    };
  }),
  'member.reactivate': command(
    z.object(memberInput),
    async (context, input) => {
      const member = findMember(context, input);
      if (member.status === 'active')
        refuse(`${member.name} is not suspended.`);
      await updateMember(context, member, { status: 'active' });
      await addNotices(
        context.tx,
        { workspaceId: context.workspace.id, at: context.now },
        { kind: 'access-restored', userIds: [member.userId] },
      );
      return {
        message: `${member.name} can open this workspace again.`,
        subjectUserId: member.userId,
        summary: { role: member.role, status: 'active' },
      };
    },
  ),
  'member.remove': command(z.object(memberInput), async (context, input) => {
    const member = findMember(context, input);
    await stopOwning(context, member);
    await removeMember(context.tx, context.workspace.id, member.userId);
    return {
      message: `${member.name} is removed. Work they recorded stays.`,
      subjectUserId: member.userId,
      summary: { role: member.role, status: 'removed' },
    };
  }),
  'workspace.rename': command(
    z.object({
      name: z
        .string()
        .trim()
        .min(2, 'use at least two characters')
        .max(160, 'keep it under 160 characters'),
      expectedVersion: version,
    }),
    async ({ tx, workspace, now }, input) => {
      checkVersion(workspace, input.expectedVersion);
      await tx
        .update(workspaces)
        .set({
          name: input.name,
          updatedAt: now,
          version: workspace.version + 1,
        })
        .where(eq(workspaces.id, workspace.id));
      return { message: 'Renamed. The web address stays the same.' };
    },
  ),
  'workspace.close': command(
    z.object({ confirmName: z.string() }),
    async ({ tx, workspace, now }, { confirmName }) => {
      if (confirmName.trim() !== workspace.name)
        refuse('Type the workspace name exactly as it is shown.');
      await tx
        .update(workspaces)
        .set({ closedAt: now, updatedAt: now, version: workspace.version + 1 })
        .where(eq(workspaces.id, workspace.id));
      // Access is read from memberships on every request, so this ends it for
      // everyone at once, whichever page or link they come from.
      await tx
        .update(workspaceMemberships)
        .set({ status: 'suspended', updatedAt: now })
        .where(eq(workspaceMemberships.workspaceId, workspace.id));
      await withdrawInvitations(tx, workspace.id, now);
      // The daily cleanup removes files that have expired. Exports keep the short
      // expiry they were made with, which the database does not let anyone change.
      await tx
        .update(dataUploads)
        .set({ expiresAt: now })
        .where(
          and(
            eq(dataUploads.workspaceId, workspace.id),
            isNotNull(dataUploads.createdByUserId),
            inArray(dataUploads.status, ['pending', 'validated']),
            gt(dataUploads.expiresAt, now),
          ),
        );
      return { message: 'The workspace is closed.' };
    },
  ),
};

export type AccessAction = keyof typeof commands;

async function removeMember(
  tx: Transaction,
  workspaceId: string,
  userId: string,
) {
  const mine = <
    Table extends typeof notifications | typeof workspaceMemberships,
  >(
    table: Table,
  ) => and(eq(table.workspaceId, workspaceId), eq(table.userId, userId));
  await tx.delete(notifications).where(mine(notifications));
  await tx.delete(workspaceMemberships).where(mine(workspaceMemberships));
}

async function answer(run: () => Promise<AccessResult>): Promise<AccessResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, message: error.message };
    throw error;
  }
}

/** Runs one owner change and its access-log entry in one transaction. */
export async function runAccessCommand(
  database: LaunchPathDatabase,
  scope: Readonly<{ workspaceId: WorkspaceId; actorUserId: string }>,
  action: string,
  raw: unknown,
  clock: () => Date = () => new Date(),
): Promise<AccessResult> {
  if (!Object.hasOwn(commands, action))
    return { ok: false, message: 'That action does not exist.' };
  const definition = commands[action as AccessAction];
  const parsed = definition.schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return {
      ok: false,
      message: `Check ${issue.path.join(' ') || 'the form'}: ${issue.message}`,
    };
  }
  return answer(() =>
    database.transaction(async (tx) => {
      const workspace = await lockWorkspace(tx, scope.workspaceId);
      if (workspace === null) return refuse('This change is not available.');
      const members = await lockMembers(tx, scope.workspaceId);
      const actor = members.find(({ userId }) => userId === scope.actorUserId);
      const allowed = evaluateWorkspacePermission({
        action: 'workspace:manage-members',
        requestedWorkspaceId: scope.workspaceId,
        membership: actor ? { ...actor, workspaceId: scope.workspaceId } : null,
      }).allowed;
      if (!allowed) refuse('This change is not available.');
      const now = clock();
      const outcome = await definition.run(
        { tx, workspace, members, actorUserId: scope.actorUserId, now },
        parsed.data as never,
      );
      await tx.insert(workspaceAccessEvents).values({
        id: newId('workspace-access-event'),
        workspaceId: scope.workspaceId,
        actorUserId: scope.actorUserId,
        subjectUserId: outcome.subjectUserId ?? null,
        action,
        occurredAt: now,
        afterSummary: outcome.summary ?? null,
      });
      return {
        ok: true,
        message: outcome.message,
        ...(outcome.token ? { token: outcome.token } : {}),
        // An owner changing themselves can only be giving ownership up.
        ...(action === 'workspace.close' ||
        outcome.subjectUserId === scope.actorUserId
          ? { left: true as const }
          : {}),
      };
    }),
  );
}

const UNUSABLE = 'This link cannot be used. Ask for a new one.';

async function findOpenInvitation(
  database: LaunchPathDatabase | Transaction,
  token: string,
  now: Date,
) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const [row] = await database
    .select({
      invitation: workspaceInvitations,
      name: workspaces.name,
      slug: workspaces.slug,
    })
    .from(workspaceInvitations)
    .innerJoin(workspaces, eq(workspaces.id, workspaceInvitations.workspaceId))
    .where(
      and(
        eq(workspaceInvitations.tokenDigest, tokenDigest(token)),
        isNull(workspaces.closedAt),
      ),
    );
  return row && invitationState(row.invitation, now) === 'open' ? row : null;
}

/** What a signed-in person holding a working link may see before joining. */
export async function readInvitation(
  database: LaunchPathDatabase,
  token: string,
  now = new Date(),
): Promise<Readonly<{ workspaceName: string; role: WorkspaceRole }> | null> {
  const found = await findOpenInvitation(database, token, now);
  return found
    ? { workspaceName: found.name, role: found.invitation.role }
    : null;
}

export async function acceptInvitation(
  database: LaunchPathDatabase,
  userId: string,
  token: string,
  clock: () => Date = () => new Date(),
): Promise<AccessResult & Readonly<{ workspaceSlug?: string }>> {
  let workspaceSlug: string | undefined;
  const result = await answer(() =>
    database.transaction(async (tx) => {
      const hinted = await findOpenInvitation(tx, token, clock());
      if (!hinted) return refuse(UNUSABLE);
      const { workspaceId } = hinted.invitation;
      if ((await lockWorkspace(tx, workspaceId)) === null) refuse(UNUSABLE);
      const members = await lockMembers(tx, workspaceId);
      const existing = members.find((member) => member.userId === userId);
      if (existing)
        refuse(
          existing.status === 'active'
            ? 'You are already in this workspace. The link is still unused.'
            : UNUSABLE,
        );
      if (members.length >= MEMBER_LIMIT)
        refuse('This workspace is full. Ask its owner to make room.');
      // A deleted account can still hold a session for a few minutes.
      const [person] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, userId), isNotNull(users.authSubject)))
        .for('share');
      if (!person) refuse(UNUSABLE);
      const now = clock();
      const [used] = await tx
        .update(workspaceInvitations)
        .set({ acceptedAt: now, acceptedByUserId: userId })
        .where(
          and(
            eq(workspaceInvitations.id, hinted.invitation.id),
            isNull(workspaceInvitations.acceptedAt),
            isNull(workspaceInvitations.revokedAt),
            gt(workspaceInvitations.expiresAt, now),
          ),
        )
        .returning({ role: workspaceInvitations.role });
      if (!used) return refuse(UNUSABLE);
      await tx.insert(workspaceMemberships).values({
        id: newId('workspace-membership'),
        workspaceId,
        userId,
        role: used.role,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(workspaceAccessEvents).values({
        id: newId('workspace-access-event'),
        workspaceId,
        actorUserId: userId,
        subjectUserId: userId,
        action: 'invitation.accepted',
        occurredAt: now,
        afterSummary: { role: used.role },
      });
      workspaceSlug = hinted.slug;
      return { ok: true, message: `You joined ${hinted.name}.` };
    }),
  );
  return result.ok && workspaceSlug ? { ...result, workspaceSlug } : result;
}

/**
 * Removes everything used to sign in and leaves a neutral name behind, because
 * project history still points at the person who made each change.
 */
export async function deleteAccount(
  database: LaunchPathDatabase,
  userId: string,
  clock: () => Date = () => new Date(),
): Promise<AccessResult> {
  return answer(() =>
    database.transaction(async (tx) => {
      const memberships = () =>
        tx
          .select({ workspaceId: workspaceMemberships.workspaceId })
          .from(workspaceMemberships)
          .where(eq(workspaceMemberships.userId, userId))
          .orderBy(asc(workspaceMemberships.workspaceId));
      const now = clock();
      const joined = await memberships();
      for (const { workspaceId } of joined) {
        // A closed workspace needs no owner and gets no new log entry.
        const workspace = await lockWorkspace(tx, workspaceId);
        const members = await lockMembers(tx, workspaceId);
        const me = members.find((member) => member.userId === userId);
        if (workspace && me) {
          if (
            me.role === 'owner' &&
            me.status === 'active' &&
            !hasOtherOwner(members, userId)
          )
            refuse(
              `You are the only owner of ${workspace.name}. Make someone else owner or close it first.`,
            );
          await withdrawInvitations(tx, workspaceId, now, userId);
          await tx.insert(workspaceAccessEvents).values({
            id: newId('workspace-access-event'),
            workspaceId,
            actorUserId: userId,
            subjectUserId: userId,
            action: 'account.deleted',
            occurredAt: now,
            afterSummary: { role: me.role, status: 'removed' },
          });
        }
        await removeMember(tx, workspaceId, userId);
      }
      const [person] = await tx
        .select({ authSubject: users.authSubject })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');
      if (!person?.authSubject) return refuse('This account is already gone.');
      // Joining a workspace waits for the lock above, so nothing slips in after.
      if ((await memberships()).length > 0)
        refuse('You joined a workspace just now. Try again.');
      await tx
        .update(users)
        .set({
          authSubject: null,
          displayName: 'Former member',
          updatedAt: now,
        })
        .where(eq(users.id, userId));
      await tx.delete(authUsers).where(eq(authUsers.id, person.authSubject));
      return { ok: true, message: 'Your account is deleted.' };
    }),
  );
}

export async function loadWorkspaceSettings(
  database: LaunchPathDatabase,
  workspaceId: string,
  now: Date,
) {
  const subjects = alias(users, 'subjects');
  const [members, invitations, log, [projects], [files], [workspace]] =
    await Promise.all([
      database
        .select({
          id: workspaceMemberships.id,
          userId: workspaceMemberships.userId,
          role: workspaceMemberships.role,
          status: workspaceMemberships.status,
          version: workspaceMemberships.version,
          joinedAt: workspaceMemberships.createdAt,
          name: users.displayName,
        })
        .from(workspaceMemberships)
        .innerJoin(users, eq(users.id, workspaceMemberships.userId))
        .where(eq(workspaceMemberships.workspaceId, workspaceId))
        .orderBy(asc(users.displayName)),
      database
        .select({
          id: workspaceInvitations.id,
          role: workspaceInvitations.role,
          createdAt: workspaceInvitations.createdAt,
          expiresAt: workspaceInvitations.expiresAt,
        })
        .from(workspaceInvitations)
        .where(
          and(
            eq(workspaceInvitations.workspaceId, workspaceId),
            isNull(workspaceInvitations.acceptedAt),
            isNull(workspaceInvitations.revokedAt),
            gt(workspaceInvitations.expiresAt, now),
          ),
        )
        .orderBy(asc(workspaceInvitations.expiresAt)),
      database
        .select({
          id: workspaceAccessEvents.id,
          action: workspaceAccessEvents.action,
          at: workspaceAccessEvents.occurredAt,
          summary: workspaceAccessEvents.afterSummary,
          actor: users.displayName,
          subject: subjects.displayName,
        })
        .from(workspaceAccessEvents)
        .innerJoin(users, eq(users.id, workspaceAccessEvents.actorUserId))
        .leftJoin(
          subjects,
          eq(subjects.id, workspaceAccessEvents.subjectUserId),
        )
        .where(
          and(
            eq(workspaceAccessEvents.workspaceId, workspaceId),
            // Template edits share this table and would push access changes out.
            notLike(workspaceAccessEvents.action, 'template.%'),
          ),
        )
        .orderBy(
          desc(workspaceAccessEvents.occurredAt),
          desc(workspaceAccessEvents.id),
        )
        .limit(50),
      database
        .select({ total: count() })
        .from(implementationProjects)
        .where(eq(implementationProjects.workspaceId, workspaceId)),
      database
        .select({ total: count() })
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.workspaceId, workspaceId),
            inArray(dataUploads.status, ['delete-pending', 'cleanup-failed']),
          ),
        ),
      database
        .select({ name: workspaces.name, version: workspaces.version })
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId)),
    ]);
  return {
    workspace: workspace!,
    members,
    invitations,
    log,
    projectCount: projects!.total,
    filesAwaitingRemoval: files!.total,
  };
}

export type WorkspaceSettings = Awaited<
  ReturnType<typeof loadWorkspaceSettings>
>;
