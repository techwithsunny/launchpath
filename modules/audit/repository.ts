import type { AuditEventInput, EntityId } from '../../domain/contracts';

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
