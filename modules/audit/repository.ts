import type {
  AuditActor,
  AuditEventInput,
  AuditSource,
  CorrelationId,
  EntityId,
  IsoTimestamp,
  RedactedAuditSummary,
  WorkspaceScope,
} from '../../domain/contracts';

export type AuditedMutationEvent<Entity extends string> = Omit<
  AuditEventInput<Entity>,
  'workspaceId'
> &
  Readonly<{
    id: EntityId<'audit-event'>;
  }>;

export interface AuditRepository {
  append<Entity extends string>(
    event: AuditEventInput<Entity> & Readonly<{ id: EntityId<'audit-event'> }>,
  ): Promise<void>;
}

export type StoredProjectAuditEvent = Readonly<{
  id: EntityId<'audit-event'>;
  projectId: EntityId<'implementation-project'>;
  actor: AuditActor;
  occurredAt: IsoTimestamp;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  correlationId: CorrelationId;
  source: AuditSource;
  before?: RedactedAuditSummary;
  after?: RedactedAuditSummary;
}>;

export interface ProjectAuditReader {
  listForProject(
    scope: WorkspaceScope,
    projectId: EntityId<'implementation-project'>,
  ): Promise<readonly StoredProjectAuditEvent[]>;
}
