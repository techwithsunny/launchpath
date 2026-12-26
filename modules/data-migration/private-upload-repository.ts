import type {
  CsvUploadLimits,
  ValidatedCsvUpload,
} from '../../domain/csv-upload';
import type {
  PrivateUploadAbuseLimits,
  PrivateUploadCleanupOutcome,
  UploadLifecycleStatus,
} from '../../domain/private-csv-upload';
import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';

export type PrivateUploadSummary = Readonly<{
  id: EntityId<'data-upload'>;
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  safeFilename: string | null;
  byteSize: number;
  rowCount: number | null;
  columnCount: number | null;
  checksum: string | null;
  expiresAt: Date;
  grantExpiresAt: Date | null;
  validationLeaseExpiresAt: Date | null;
  status: UploadLifecycleStatus;
  lifecycleOutcome: string;
  cleanupOutcome: PrivateUploadCleanupOutcome | null;
  cleanupNotBefore: Date | null;
  lastCleanupAttemptAt: Date | null;
  createdAt: Date;
  deletedAt: Date | null;
  cleanupAttempts: number;
  version: number;
}>;

export type UploadReservation = Readonly<{
  upload: PrivateUploadSummary;
  storageKey: string;
  mimeType: string;
  actorUserId: EntityId<'user'>;
}>;

export type ReservePrivateUploadResult =
  | Readonly<{ ok: true; reservation: UploadReservation }>
  | Readonly<{
      ok: false;
      reason:
        | 'not-found'
        | 'canonical-project'
        | 'project-version-conflict'
        | 'synthetic-declaration-required'
        | 'processing-authority-required'
        | 'invalid-byte-size'
        | 'identity-rate-limit'
        | 'workspace-rate-limit'
        | 'global-daily-rate-limit'
        | 'workspace-storage-quota'
        | 'duplicate-upload';
    }>;

export interface PrivateUploadRepository {
  list(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<readonly PrivateUploadSummary[]>;

  reserve(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      dataSourceId: EntityId<'data-source'>;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      actorUserId: EntityId<'user'>;
      expectedProjectVersion: number;
      storageKey: string;
      safeFilename: string;
      mimeType: string;
      declaredBytes: number;
      syntheticDataDeclared: boolean;
      processingAuthorityDeclared: boolean;
      expiresAt: IsoTimestamp;
      grantExpiresAt: IsoTimestamp;
      occurredAt: IsoTimestamp;
      csvLimits: CsvUploadLimits;
      abuseLimits: PrivateUploadAbuseLimits;
    }>,
  ): Promise<ReservePrivateUploadResult>;

  claimValidation(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      storageKey: string;
      claimId: EntityId<'validation-claim'>;
      occurredAt: IsoTimestamp;
      leaseExpiresAt: IsoTimestamp;
    }>,
  ): Promise<
    | Readonly<{
        state: 'claimed';
        reservation: UploadReservation;
        claimId: EntityId<'validation-claim'>;
      }>
    | Readonly<{ state: 'busy' }>
    | Readonly<{ state: 'unavailable' }>
    | Readonly<{ state: 'validated' }>
    | Readonly<{
        state: 'expired' | 'cleanup-required';
        reservation: UploadReservation;
      }>
  >;

  releaseValidationClaim(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      storageKey: string;
      claimId: EntityId<'validation-claim'>;
    }>,
  ): Promise<void>;

  finalize(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      storageKey: string;
      claimId: EntityId<'validation-claim'>;
      checksum: string;
      validated: ValidatedCsvUpload;
      occurredAt: IsoTimestamp;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
      actorId: EntityId<'user'> | EntityId<'system-actor'>;
      actorKind: 'authenticated-member' | 'system';
      auditSource: 'application' | 'scheduled-job';
    }>,
  ): Promise<'finalized' | 'already-finalized' | 'claim-lost' | 'unavailable'>;

  beginCleanup(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      validationClaimId?: EntityId<'validation-claim'>;
      expectedVersion?: number;
      occurredAt: IsoTimestamp;
      outcome: PrivateUploadCleanupOutcome;
      /** The member who asked for this deletion. Clean-up after a failure has none. */
      requestedByUserId?: string;
      checksum?: string;
    }>,
  ): Promise<
    | Readonly<{
        state: 'ready';
        storageKey: string;
        version: number;
        outcome: PrivateUploadCleanupOutcome;
        cleanupNotBefore: Date;
      }>
    | Readonly<{ state: 'complete' }>
    | Readonly<{ state: 'claim-lost' }>
    | Readonly<{ state: 'not-found' }>
    | Readonly<{ state: 'version-conflict' }>
  >;

  completeCleanup(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      occurredAt: IsoTimestamp;
      outcome: PrivateUploadCleanupOutcome;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
      actorId: EntityId<'user'> | EntityId<'system-actor'>;
      actorKind: 'authenticated-member' | 'system';
      auditSource: 'application' | 'scheduled-job';
    }>,
  ): Promise<void>;

  recordCleanupDeferred(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      occurredAt: IsoTimestamp;
      outcome: PrivateUploadCleanupOutcome;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
      actorId: EntityId<'user'> | EntityId<'system-actor'>;
      actorKind: 'authenticated-member' | 'system';
      auditSource: 'application' | 'scheduled-job';
    }>,
  ): Promise<void>;

  recordCleanupFailure(
    input: Readonly<{
      uploadId: EntityId<'data-upload'>;
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      occurredAt: IsoTimestamp;
      outcome: PrivateUploadCleanupOutcome;
      auditEventId: EntityId<'audit-event'>;
      correlationId: CorrelationId;
      actorId: EntityId<'user'> | EntityId<'system-actor'>;
      actorKind: 'authenticated-member' | 'system';
      auditSource: 'application' | 'scheduled-job';
    }>,
  ): Promise<void>;

  listCleanupCandidates(
    now: Date,
    limit: number,
  ): Promise<
    Readonly<{
      uploads: readonly PrivateUploadSummary[];
      hasMore: boolean;
    }>
  >;
}
