import { randomUUID } from 'node:crypto';

import { and, eq, max } from 'drizzle-orm';
import type { z } from 'zod';

import {
  containsCredential,
  redactAuditSummary,
} from '../../domain/audit-redaction';
import type { EntityId, WorkspaceId } from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import type { DomainResult } from '../../domain/errors';
import {
  evaluateWorkspacePermission,
  type WorkspaceAction,
  type WorkspaceRole,
} from '../../domain/workspace-permissions';
import type { NoticeKind } from '../../domain/workspace-access';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  implementationProjects,
  users,
  workspaceMemberships,
} from '../schema';
import { addNotices } from '../workspaces/notices';
import { loadAssuranceRecords, type AssuranceRecords } from './records';

export type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];

export type CommandScope = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
}>;

export type CommandContext = Readonly<{
  tx: Transaction;
  scope: Readonly<{ workspaceId: string; projectId: string }>;
  actor: Readonly<{ userId: string; name: string; role: WorkspaceRole }>;
  records: AssuranceRecords;
  now: Date;
  today: string;
  /** Known before the change runs, so a record can point at its audit event. */
  auditEventId: string;
  require: (permission: WorkspaceAction) => void;
}>;

/** What the audit event says about a change. */
export type CommandOutcome = Readonly<{
  message: string;
  entityType: string;
  entityId: string;
  summary?: Readonly<Record<string, unknown>>;
  reason?: string;
  /** Who to tell. 'members' means every other active member. */
  notice?: Readonly<{
    kind: NoticeKind;
    detail?: string;
    to: readonly string[] | 'members';
  }>;
}>;

/** Thrown inside a command to undo everything and explain why. */
export class AssuranceRefusal extends Error {}

export function refuse(message: string): never {
  throw new AssuranceRefusal(message);
}

export function accept<Value>(result: DomainResult<Value>): Value {
  return result.ok ? result.value : refuse(result.error.message);
}

export function newId(kind: string): string {
  return deterministicId(kind, randomUUID());
}

/** Finds a record in this project, or refuses. */
export function find<Row extends Readonly<{ id: string }>>(
  rows: readonly Row[],
  id: string,
  label: string,
): Row {
  return (
    rows.find((row) => row.id === id) ??
    refuse(`That ${label} is not in this project. Refresh and try again.`)
  );
}

export function checkVersion(
  row: Readonly<{ version: number }>,
  expectedVersion: number,
): void {
  if (row.version !== expectedVersion)
    refuse('Someone changed this record. Refresh before trying again.');
}

export type AssuranceCommand = Readonly<{
  permission: WorkspaceAction;
  schema: z.ZodType;
  run: (context: CommandContext, input: never) => Promise<CommandOutcome>;
}>;

export function command<Schema extends z.ZodType>(
  permission: WorkspaceAction,
  schema: Schema,
  run: (
    context: CommandContext,
    input: z.output<Schema>,
  ) => Promise<CommandOutcome>,
): AssuranceCommand {
  return { permission, schema, run };
}

export type CommandResult = Readonly<{ ok: boolean; message: string }>;

/**
 * Runs one change. The membership is locked first and the project second, so a
 * member suspended a moment earlier cannot finish a write and no two changes to
 * one project overlap. The change and its audit event commit together.
 */
export async function runCommand(
  database: LaunchPathDatabase,
  scope: CommandScope,
  action: string,
  definition: AssuranceCommand,
  raw: unknown,
  clock: () => Date = () => new Date(),
): Promise<CommandResult> {
  const parsed = definition.schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue
        ? `Check ${issue.path.join(' ') || 'the form'}: ${issue.message}`
        : 'Check the form and try again.',
    };
  }
  // Statements are kept for good in append-only records, so stop them here.
  if (containsCredential(parsed.data))
    return {
      ok: false,
      message: 'Remove the password, token, or key from the text first.',
    };
  try {
    return await database.transaction(async (tx) => {
      const [member] = await tx
        .select({
          role: workspaceMemberships.role,
          status: workspaceMemberships.status,
          name: users.displayName,
        })
        .from(workspaceMemberships)
        .innerJoin(users, eq(users.id, workspaceMemberships.userId))
        .where(
          and(
            eq(workspaceMemberships.workspaceId, scope.workspaceId),
            eq(workspaceMemberships.userId, scope.actorUserId),
          ),
        )
        .for('share', { of: workspaceMemberships });
      const require = (permission: WorkspaceAction) => {
        const decision = evaluateWorkspacePermission({
          action: permission,
          requestedWorkspaceId: scope.workspaceId,
          membership: member
            ? { ...member, workspaceId: scope.workspaceId }
            : null,
        });
        if (!decision.allowed) refuse('Your role does not allow this change.');
      };
      require(definition.permission);

      // FOR UPDATE also holds back other writers, whose audit events reference
      // the project row, so evidence cannot change while it is being read.
      const [locked] = await tx
        .select({ id: implementationProjects.id })
        .from(implementationProjects)
        .where(
          and(
            eq(implementationProjects.workspaceId, scope.workspaceId),
            eq(implementationProjects.id, scope.projectId),
            eq(implementationProjects.isCanonicalSeed, false),
          ),
        )
        .for('update');
      const records = locked ? await loadAssuranceRecords(tx, scope) : null;
      if (records === null) return refuse('This project cannot be edited.');

      // Every change writes an audit event, so this keeps one project's records
      // in strict order even if two share a millisecond or the clock steps back.
      const [previous] = await tx
        .select({ at: max(auditEvents.occurredAt) })
        .from(auditEvents)
        .where(
          and(
            eq(auditEvents.workspaceId, scope.workspaceId),
            eq(auditEvents.projectId, scope.projectId),
          ),
        );
      const wallClock = clock();
      const now = new Date(
        Math.max(wallClock.getTime(), (previous?.at?.getTime() ?? 0) + 1),
      );
      const auditEventId = newId('audit-event');
      const outcome = await definition.run(
        {
          tx,
          scope: {
            workspaceId: scope.workspaceId,
            projectId: scope.projectId,
          },
          actor: {
            userId: scope.actorUserId,
            name: member!.name,
            role: member!.role,
          },
          records,
          now,
          // Dates people type are checked against the real day, not the ordering.
          today: wallClock.toISOString().slice(0, 10),
          auditEventId,
          require,
        },
        parsed.data as never,
      );
      await tx.insert(auditEvents).values({
        id: auditEventId,
        workspaceId: scope.workspaceId,
        projectId: scope.projectId,
        actorId: scope.actorUserId,
        actorKind: 'authenticated-member',
        occurredAt: now,
        action,
        entityType: outcome.entityType,
        entityId: outcome.entityId,
        reason: outcome.reason ?? null,
        correlationId: `${action}:${auditEventId}`,
        source: 'application',
        afterSummary: redactAuditSummary(outcome.summary) ?? null,
      });
      if (outcome.notice) {
        const { to, ...notice } = outcome.notice;
        await addNotices(
          tx,
          { ...scope, at: now },
          {
            ...notice,
            userIds: (to === 'members'
              ? records.members
                  .filter(({ status }) => status === 'active')
                  .map(({ userId }) => userId)
              : to
            ).filter((userId) => userId !== scope.actorUserId),
          },
        );
      }
      return { ok: true, message: outcome.message };
    });
  } catch (error) {
    if (error instanceof AssuranceRefusal)
      return { ok: false, message: error.message };
    throw error;
  }
}
