import { and, asc, desc, eq } from 'drizzle-orm';

import {
  correlationId,
  entityId,
  isoTimestamp,
  principalId,
  type AuditActor,
  type AuditSource,
  type EntityId,
  type WorkspaceScope,
} from '../../domain/contracts';
import type {
  ProjectAuditReader,
  StoredProjectAuditEvent,
} from '../../modules/audit/repository';
import type { LaunchPathDatabase } from '../client';
import { auditEvents } from '../schema';

type AuditQueryExecutor = Pick<LaunchPathDatabase, 'select'>;

function parseActorKind(value: string): AuditActor['kind'] {
  if (
    value === 'authenticated-member' ||
    value === 'anonymous-demo' ||
    value === 'system'
  ) {
    return value;
  }
  throw new Error('Stored audit event contains an unsupported actor kind.');
}

function parseAuditSource(value: string): AuditSource {
  if (
    value === 'application' ||
    value === 'migration' ||
    value === 'seed' ||
    value === 'scheduled-job'
  ) {
    return value;
  }
  throw new Error('Stored audit event contains an unsupported source.');
}

export class PostgresProjectAuditRepository implements ProjectAuditReader {
  constructor(private readonly database: AuditQueryExecutor) {}

  async listForProject(
    scope: WorkspaceScope,
    projectId: EntityId<'implementation-project'>,
  ): Promise<readonly StoredProjectAuditEvent[]> {
    const rows = await this.database
      .select()
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.workspaceId, scope.workspaceId),
          eq(auditEvents.projectId, projectId),
        ),
      )
      .orderBy(desc(auditEvents.occurredAt), asc(auditEvents.id));

    return rows.map((row) => ({
      id: entityId<'audit-event'>(row.id),
      projectId: entityId<'implementation-project'>(row.projectId),
      actor: {
        kind: parseActorKind(row.actorKind),
        principalId: principalId(row.actorId),
      },
      occurredAt: isoTimestamp(row.occurredAt.toISOString()),
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      ...(row.reason === null ? {} : { reason: row.reason }),
      correlationId: correlationId(row.correlationId),
      source: parseAuditSource(row.source),
      ...(row.beforeSummary === null ? {} : { before: row.beforeSummary }),
      ...(row.afterSummary === null ? {} : { after: row.afterSummary }),
    }));
  }
}
