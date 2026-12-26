import { and, desc, eq, gte, inArray, isNull, lt } from 'drizzle-orm';

import {
  describeNotice,
  NOTICE_RETENTION_MS,
  type NoticeKind,
} from '../../domain/workspace-access';
import type { Transaction } from '../assurance/command';
import { newId } from '../assurance/command';
import type { LaunchPathDatabase } from '../client';
import {
  implementationProjects,
  notifications,
  workspaceMemberships,
  workspaces,
} from '../schema';

export type Notice = Readonly<{
  kind: NoticeKind;
  detail?: string;
  userIds: readonly string[];
}>;

/** Runs inside the change it reports, so neither can happen without the other. */
export async function addNotices(
  tx: Transaction,
  about: Readonly<{ workspaceId: string; projectId?: string; at: Date }>,
  { kind, detail, userIds }: Notice,
): Promise<void> {
  if (userIds.length === 0) return;
  await tx.insert(notifications).values(
    [...new Set(userIds)].map((userId) => ({
      id: newId('notification'),
      workspaceId: about.workspaceId,
      projectId: about.projectId ?? null,
      userId,
      kind,
      detail: detail ?? null,
      createdAt: about.at,
    })),
  );
}

export const NOTICE_LIMIT = 30;
const oldestKept = (now: Date) => new Date(now.getTime() - NOTICE_RETENTION_MS);

export async function loadNotices(
  database: LaunchPathDatabase,
  reader: Readonly<{ workspaceId: string; userId: string }>,
  now = new Date(),
) {
  const rows = await database
    .select({
      id: notifications.id,
      kind: notifications.kind,
      detail: notifications.detail,
      createdAt: notifications.createdAt,
      readAt: notifications.readAt,
      projectName: implementationProjects.name,
      projectSlug: implementationProjects.slug,
    })
    .from(notifications)
    .innerJoin(
      workspaceMemberships,
      and(
        eq(workspaceMemberships.workspaceId, notifications.workspaceId),
        eq(workspaceMemberships.userId, notifications.userId),
        eq(workspaceMemberships.status, 'active'),
      ),
    )
    .innerJoin(
      workspaces,
      and(
        eq(workspaces.id, notifications.workspaceId),
        isNull(workspaces.closedAt),
      ),
    )
    .leftJoin(
      implementationProjects,
      and(
        eq(implementationProjects.workspaceId, notifications.workspaceId),
        eq(implementationProjects.id, notifications.projectId),
      ),
    )
    .where(
      and(
        eq(notifications.workspaceId, reader.workspaceId),
        eq(notifications.userId, reader.userId),
        gte(notifications.createdAt, oldestKept(now)),
      ),
    )
    // Unread ones come first, so a long list never hides one.
    .orderBy(
      desc(isNull(notifications.readAt)),
      desc(notifications.createdAt),
      desc(notifications.id),
    )
    .limit(NOTICE_LIMIT);
  return rows.map((row) => {
    const { text, path } = describeNotice(row);
    return {
      id: row.id,
      text,
      path: path && row.projectSlug ? `${row.projectSlug}/${path}` : null,
      at: row.createdAt,
      unread: row.readAt === null,
    };
  });
}

/** Only the notices the person had in front of them, not newer or older ones. */
export async function markNoticesRead(
  database: LaunchPathDatabase,
  reader: Readonly<{ workspaceId: string; userId: string }>,
  shown: readonly string[],
  now: Date,
): Promise<void> {
  await database
    .update(notifications)
    .set({ readAt: now })
    .where(
      and(
        eq(notifications.workspaceId, reader.workspaceId),
        eq(notifications.userId, reader.userId),
        inArray(notifications.id, [...shown]),
        isNull(notifications.readAt),
      ),
    );
}

export async function deleteOldNotices(
  database: Pick<LaunchPathDatabase, 'delete'>,
  now: Date,
): Promise<void> {
  await database
    .delete(notifications)
    .where(lt(notifications.createdAt, oldestKept(now)));
}
