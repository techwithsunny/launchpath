import type { AuditEventInput, EntityId } from '../../domain/contracts';
import { redactAuditSummary } from '../../domain/audit-redaction';
import type { AuditRepository } from '../../modules/audit/repository';
import type { LaunchPathDatabase } from '../client';
import { auditEvents } from '../schema';

type AuditDatabaseExecutor = Pick<LaunchPathDatabase, 'insert'>;

export class PostgresAuditRepository implements AuditRepository {
  constructor(private readonly database: AuditDatabaseExecutor) {}

  async append<Entity extends string>(
    event: AuditEventInput<Entity> & Readonly<{ id: EntityId<'audit-event'> }>,
  ): Promise<void> {
    await this.database.insert(auditEvents).values({
      id: event.id,
      workspaceId: event.workspaceId,
      projectId: event.projectId,
      actorId: event.actor.principalId,
      actorKind: event.actor.kind,
      occurredAt: new Date(event.occurredAt),
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      reason: event.reason,
      correlationId: event.correlationId,
      source: event.source,
      beforeSummary: redactAuditSummary(event.before),
      afterSummary: redactAuditSummary(event.after),
    });
  }
}
