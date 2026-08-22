declare const domainBrand: unique symbol;

type Brand<Value, Name extends string> = Value & {
  readonly [domainBrand]: Name;
};

export type EntityId<Entity extends string> = Brand<string, `id:${Entity}`>;
export type WorkspaceId = EntityId<'workspace'>;
export type PrincipalId = EntityId<'principal'>;
export type CorrelationId = Brand<string, 'correlation-id'>;
export type IsoTimestamp = Brand<string, 'iso-timestamp'>;
export type OptimisticVersion = Brand<number, 'optimistic-version'>;
export type PolicyVersion = Brand<string, 'policy-version'>;

function requireText(value: string, field: string): string {
  const normalized = value.trim();

  if (normalized.length === 0) {
    throw new TypeError(`${field} must not be empty.`);
  }

  return normalized;
}

export function entityId<Entity extends string>(
  value: string,
): EntityId<Entity> {
  return requireText(value, 'Entity ID') as EntityId<Entity>;
}

export function workspaceId(value: string): WorkspaceId {
  return entityId<'workspace'>(value);
}

export function principalId(value: string): PrincipalId {
  return entityId<'principal'>(value);
}

export function correlationId(value: string): CorrelationId {
  return requireText(value, 'Correlation ID') as CorrelationId;
}

export function isoTimestamp(value: string): IsoTimestamp {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString() !== value) {
    throw new TypeError('Timestamp must be a canonical ISO-8601 UTC value.');
  }

  return value as IsoTimestamp;
}

export function optimisticVersion(value: number): OptimisticVersion {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError('Optimistic version must be a positive safe integer.');
  }

  return value as OptimisticVersion;
}

export function policyVersion(value: string): PolicyVersion {
  const normalized = requireText(value, 'Policy version');

  if (!/^\d+\.\d+\.\d+$/.test(normalized)) {
    throw new TypeError('Policy version must use MAJOR.MINOR.PATCH notation.');
  }

  return normalized as PolicyVersion;
}

export type WorkspaceScope = Readonly<{
  workspaceId: WorkspaceId;
}>;

export type VersionedRecord<Entity extends string> = WorkspaceScope &
  Readonly<{
    id: EntityId<Entity>;
    createdAt: IsoTimestamp;
    updatedAt: IsoTimestamp;
    version: OptimisticVersion;
  }>;

export type AuditActor = Readonly<{
  kind: 'authenticated-member' | 'anonymous-demo' | 'system';
  principalId: PrincipalId;
}>;

export type AuditSource =
  'application' | 'migration' | 'seed' | 'scheduled-job';

export type AuditMetadata = WorkspaceScope &
  Readonly<{
    projectId: EntityId<'implementation-project'>;
    actor: AuditActor;
    occurredAt: IsoTimestamp;
    correlationId: CorrelationId;
    source: AuditSource;
    reason?: string;
  }>;

export type AuditScalar = boolean | number | string | null;
export type RedactedAuditSummary = Readonly<
  Record<string, AuditScalar | readonly AuditScalar[]>
>;

export type AuditEventInput<Entity extends string> = AuditMetadata &
  Readonly<{
    action: string;
    entityId: EntityId<Entity>;
    entityType: Entity;
    before?: RedactedAuditSummary;
    after?: RedactedAuditSummary;
  }>;
