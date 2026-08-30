import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  PrivateValidationEvidence,
  ValidationEvidencePins,
} from '../../domain/private-validation';
import type {
  PrivateMappingSet,
  PrivateTargetSchema,
} from './private-mapping-repository';

export type PrivateValidationRunSummary = Readonly<{
  id: EntityId<'validation-run'>;
  previewId: EntityId<'migration-preview'>;
  evidenceDigest: string;
  pins: ValidationEvidencePins;
  ruleCount: number;
  issues: PrivateValidationEvidence['issues'];
  issueCounts: PrivateValidationEvidence['issueCounts'];
  reconciliation: PrivateValidationEvidence['reconciliation'];
  skipped: PrivateValidationEvidence['skipped'];
  startedAt: string;
  completedAt: string;
  durationMs: number;
  actorUserId: EntityId<'user'>;
  decision: null | Readonly<{
    id: EntityId<'migration-preview-decision'>;
    outcome: 'approved' | 'rejected';
    statement: string;
    decidedAt: string;
    actorUserId: EntityId<'user'>;
    actorRole: string;
    eligibleForSimulatedImport: boolean;
  }>;
}>;

export type PrivateValidationWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  publishedMappings: readonly PrivateMappingSet[];
  historyLimit: number;
  historyCursor: string | null;
  nextHistoryCursor: string | null;
  runs: readonly PrivateValidationRunSummary[];
}>;

export type PrivateValidationHistoryCursor = Readonly<{
  executedAt: Date;
  id: string;
}>;

export function encodePrivateValidationHistoryCursor(
  cursor: PrivateValidationHistoryCursor,
): string {
  return `${cursor.executedAt.getTime().toString(36)}.${cursor.id}`;
}

export function decodePrivateValidationHistoryCursor(
  value: string | undefined,
): PrivateValidationHistoryCursor | null {
  if (value === undefined || value.length > 240) return null;
  const match = /^([0-9a-z]+)\.([A-Za-z0-9:_-]{1,200})$/u.exec(value);
  if (!match) return null;
  const milliseconds = Number.parseInt(match[1] ?? '', 36);
  const id = match[2] ?? '';
  if (!Number.isSafeInteger(milliseconds)) return null;
  const executedAt = new Date(milliseconds);
  return Number.isNaN(executedAt.valueOf()) ? null : { executedAt, id };
}

export const PRIVATE_VALIDATION_ISSUE_INSERT_CHUNK_SIZE = 250;

export function chunkPrivateValidationIssues<T>(
  values: readonly T[],
): readonly (readonly T[])[] {
  const chunks: T[][] = [];
  for (
    let index = 0;
    index < values.length;
    index += PRIVATE_VALIDATION_ISSUE_INSERT_CHUNK_SIZE
  )
    chunks.push(
      values.slice(index, index + PRIVATE_VALIDATION_ISSUE_INSERT_CHUNK_SIZE),
    );
  return chunks;
}

export type PrivateValidationRunSource = Readonly<{
  storageKey: string;
  expectedInputRows: number;
  mapping: PrivateMappingSet;
  schema: PrivateTargetSchema;
  pins: ValidationEvidencePins;
}>;

type MutationContext = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  occurredAt: IsoTimestamp;
}>;

export type PrivateValidationMutationResult =
  | Readonly<{ ok: true }>
  | Readonly<{
      ok: false;
      reason:
        | 'already-decided'
        | 'blocking-issues'
        | 'canonical-project'
        | 'invalid-evidence'
        | 'not-found'
        | 'preview-stale'
        | 'source-unavailable';
    }>;

export interface PrivateValidationRepository {
  load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    before?: PrivateValidationHistoryCursor | null,
  ): Promise<PrivateValidationWorkspace | null>;

  loadRunSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    mappingSetId: EntityId<'mapping-set'>,
    expectedMappingRecordVersion: number,
    limits: ValidationEvidencePins['limits'],
  ): Promise<PrivateValidationRunSource | null>;

  persistRun(
    input: MutationContext &
      Readonly<{
        validationRunId: EntityId<'validation-run'>;
        migrationPreviewId: EntityId<'migration-preview'>;
        evidence: PrivateValidationEvidence;
        evidenceDigest: string;
        startedAt: IsoTimestamp;
        completedAt: IsoTimestamp;
        durationMs: number;
      }>,
  ): Promise<PrivateValidationMutationResult>;

  decidePreview(
    input: MutationContext &
      Readonly<{
        decisionId: EntityId<'migration-preview-decision'>;
        previewId: EntityId<'migration-preview'>;
        outcome: 'approved' | 'rejected';
        statement: string;
        actorRole: string;
      }>,
  ): Promise<PrivateValidationMutationResult>;
}
