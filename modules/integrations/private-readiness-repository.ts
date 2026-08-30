import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  PrivateIntegrationCheckType,
  PrivateIntegrationEvidenceRun,
  PrivateIntegrationPlanFields,
  PrivateIntegrationReadinessItem,
  PrivateIntegrationRunPins,
} from '../../domain/integration-readiness';

export type PrivateIntegrationPlan = PrivateIntegrationPlanFields &
  Readonly<{
    id: EntityId<'private-integration-plan'>;
    version: number;
    createdAt: string;
    updatedAt: string;
  }>;

export type PrivateIntegrationPlanVersion = Readonly<{
  id: EntityId<'private-integration-plan-version'>;
  integrationId: EntityId<'private-integration-plan'>;
  versionNumber: number;
  snapshot: PrivateIntegrationPlanFields;
  snapshotDigest: string;
  createdByUserId: EntityId<'user'>;
  createdAt: string;
}>;

export type PrivateIntegrationRun = PrivateIntegrationEvidenceRun &
  Readonly<{
    integrationId: EntityId<'private-integration-plan'>;
    actorUserId: EntityId<'user'>;
    attempts: number;
    evidenceCode: string;
    evidenceDigest: string;
    completedAt: string;
  }>;

export type PrivateIntegrationPlanView = PrivateIntegrationPlan &
  Readonly<{
    currentVersion: PrivateIntegrationPlanVersion;
    readiness: Readonly<{
      status: 'ready' | 'blocked';
      items: readonly PrivateIntegrationReadinessItem[];
      missing: readonly PrivateIntegrationReadinessItem[];
      failing: readonly PrivateIntegrationReadinessItem[];
      stale: readonly PrivateIntegrationReadinessItem[];
    }>;
    readinessEvidence: readonly PrivateIntegrationRun[];
    runs: readonly PrivateIntegrationRun[];
  }>;

export type PrivateIntegrationWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  historyLimit: number;
  historyCursor: string | null;
  nextHistoryCursor: string | null;
  integrations: readonly PrivateIntegrationPlanView[];
}>;

export type PrivateIntegrationHistoryCursor = Readonly<{
  executedAt: Date;
  id: string;
}>;

export function encodePrivateIntegrationHistoryCursor(
  cursor: PrivateIntegrationHistoryCursor,
): string {
  return `${cursor.executedAt.getTime().toString(36)}.${cursor.id}`;
}

export function decodePrivateIntegrationHistoryCursor(
  value: string | undefined,
): PrivateIntegrationHistoryCursor | null {
  if (value === undefined || value.length > 240) return null;
  const match = /^([0-9a-z]+)\.([A-Za-z0-9:_-]{1,200})$/u.exec(value);
  if (!match) return null;
  const milliseconds = Number.parseInt(match[1] ?? '', 36);
  const id = match[2] ?? '';
  if (!Number.isSafeInteger(milliseconds)) return null;
  const executedAt = new Date(milliseconds);
  return Number.isNaN(executedAt.valueOf()) ? null : { executedAt, id };
}

export const PRIVATE_INTEGRATION_HISTORY_LIMIT = 25;
export const PRIVATE_INTEGRATION_PLAN_LIMIT = 50;

export type PrivateIntegrationRepositoryErrorCode =
  'corrupt-plan-head' | 'corrupt-plan-version' | 'corrupt-run';

export class PrivateIntegrationRepositoryError extends Error {
  constructor(readonly code: PrivateIntegrationRepositoryErrorCode) {
    super(`Private integration repository rejected ${code}.`);
    this.name = 'PrivateIntegrationRepositoryError';
  }
}

export type PrivateIntegrationMutationContext = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  occurredAt: IsoTimestamp;
}>;

export type PrivateIntegrationMutationResult =
  | Readonly<{ ok: true }>
  | Readonly<{
      ok: false;
      reason:
        | 'canonical-project'
        | 'credential-like-value'
        | 'invalid-plan'
        | 'not-found'
        | 'plan-limit'
        | 'version-conflict';
    }>;

export type PrivateIntegrationRunSource = Readonly<{
  integrationId: EntityId<'private-integration-plan'>;
  plan: PrivateIntegrationPlanFields;
  planSnapshotDigest: string;
  pins: PrivateIntegrationRunPins;
}>;

export type PrivateIntegrationRunRecord = Readonly<{
  id: EntityId<'private-integration-run'>;
  checkType: PrivateIntegrationCheckType;
  outcome: 'passed' | 'failed';
  attempts: number;
  evidenceCode: string;
  evidenceDigest: string;
}>;

export interface PrivateIntegrationReadinessRepository {
  load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    before?: PrivateIntegrationHistoryCursor | null,
  ): Promise<PrivateIntegrationWorkspace | null>;

  createPlan(
    input: PrivateIntegrationMutationContext &
      Readonly<{
        integrationId: EntityId<'private-integration-plan'>;
        expectedProjectVersion: number;
        plan: PrivateIntegrationPlanFields;
      }>,
  ): Promise<PrivateIntegrationMutationResult>;

  updatePlan(
    input: PrivateIntegrationMutationContext &
      Readonly<{
        integrationId: EntityId<'private-integration-plan'>;
        expectedVersion: number;
        plan: PrivateIntegrationPlanFields;
      }>,
  ): Promise<PrivateIntegrationMutationResult>;

  loadRunSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    integrationId: EntityId<'private-integration-plan'>,
    expectedVersion: number,
  ): Promise<PrivateIntegrationRunSource | null>;

  commitRuns(
    input: PrivateIntegrationMutationContext &
      Readonly<{
        source: PrivateIntegrationRunSource;
        expectedVersion: number;
        completedAt: IsoTimestamp;
        runs: readonly PrivateIntegrationRunRecord[];
      }>,
  ): Promise<PrivateIntegrationMutationResult>;
}
