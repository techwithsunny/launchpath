import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  InterimExportKind,
  InterimExportStatus,
} from '../../domain/import-export-lifecycle';

export type SimulatedImportSummary = Readonly<{
  id: EntityId<'simulated-import-run'>;
  previewId: EntityId<'migration-preview'>;
  decisionId: EntityId<'migration-preview-decision'>;
  validationRunId: EntityId<'validation-run'>;
  outcome: 'completed';
  inputRows: number;
  simulatedRows: number;
  skippedRows: number;
  policyVersion: number;
  resultVersion: number;
  evidenceDigest: string;
  actorUserId: EntityId<'user'>;
  startedAt: string;
  completedAt: string;
}>;

export type InterimExportSummary = Readonly<{
  id: EntityId<'interim-export'>;
  kind: InterimExportKind;
  status: InterimExportStatus;
  projectVersion: number;
  formatVersion: number;
  recordCount: number;
  byteCount: number;
  safeFilename: string;
  downloadReference: string | null;
  generatedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  deletedAt: string | null;
  version: number;
}>;

export type PrivateImportExportWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  projectSlug: string;
  projectVersion: number;
  eligiblePreviews: readonly Readonly<{
    previewId: EntityId<'migration-preview'>;
    decisionId: EntityId<'migration-preview-decision'>;
    inputRows: number;
    acceptedRows: number;
    skippedRows: number;
    decidedAt: string;
  }>[];
  imports: readonly SimulatedImportSummary[];
  exports: readonly InterimExportSummary[];
}>;

export type PrivateImportExportMutationResult =
  | Readonly<{ ok: true }>
  | Readonly<{
      ok: false;
      reason:
        | 'already-imported'
        | 'canonical-project'
        | 'cleanup-failed'
        | 'cross-workspace'
        | 'invalid-evidence'
        | 'not-found'
        | 'preview-rejected'
        | 'preview-stale'
        | 'preview-superseded'
        | 'rate-limit'
        | 'storage-failed'
        | 'version-conflict';
    }>;

type MutationContext = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  occurredAt: IsoTimestamp;
}>;

export type InterimExportSource = Readonly<{
  projectSlug: string;
  projectVersion: number;
  columns: readonly string[];
  rows: readonly Readonly<Record<string, string | number | boolean | null>>[];
  sourceSnapshot: Readonly<Record<string, unknown>>;
  sourceDigest: string;
}>;

export interface PrivateImportExportRepository {
  load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    now: Date,
  ): Promise<PrivateImportExportWorkspace | null>;

  simulateImport(
    input: MutationContext &
      Readonly<{
        importId: EntityId<'simulated-import-run'>;
        previewId: EntityId<'migration-preview'>;
        startedAt: IsoTimestamp;
        completedAt: IsoTimestamp;
      }>,
  ): Promise<PrivateImportExportMutationResult>;

  loadExportSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    kind: InterimExportKind,
  ): Promise<InterimExportSource | null>;

  reserveExport(
    input: MutationContext &
      Readonly<{
        exportId: EntityId<'interim-export'>;
        kind: InterimExportKind;
        expectedProjectVersion: number;
        storageKey: string;
        safeFilename: string;
        downloadReference: string;
        recordCount: number;
        byteCount: number;
        artifactChecksum: string;
        sourceSnapshot: Readonly<Record<string, unknown>>;
        sourceDigest: string;
        generatedAt: IsoTimestamp;
        expiresAt: IsoTimestamp;
      }>,
  ): Promise<PrivateImportExportMutationResult>;

  finalizeExport(
    input: MutationContext &
      Readonly<{
        exportId: EntityId<'interim-export'>;
        expectedVersion: number;
      }>,
  ): Promise<PrivateImportExportMutationResult>;

  resolveDownload(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    downloadReference: string,
    now: Date,
  ): Promise<Readonly<{
    exportId: EntityId<'interim-export'>;
    storageKey: string;
    safeFilename: string;
    byteCount: number;
    checksum: string;
  }> | null>;

  requestExportCleanup(
    input: MutationContext &
      Readonly<{
        exportId: EntityId<'interim-export'>;
        expectedVersion: number;
        outcome: 'revoked' | 'deleted';
      }>,
  ): Promise<
    | Readonly<{ ok: true; storageKey: string | null }>
    | PrivateImportExportMutationResult
  >;

  listCleanupCandidates(
    now: Date,
    limit: number,
  ): Promise<
    readonly Readonly<{
      id: EntityId<'interim-export'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      storageKey: string;
      status: InterimExportStatus;
      version: number;
    }>[]
  >;

  completeCleanup(
    input: Readonly<{
      exportId: EntityId<'interim-export'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      occurredAt: IsoTimestamp;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
    }>,
  ): Promise<void>;

  recordCleanupFailure(
    input: Readonly<{
      exportId: EntityId<'interim-export'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      occurredAt: IsoTimestamp;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
    }>,
  ): Promise<void>;
}
