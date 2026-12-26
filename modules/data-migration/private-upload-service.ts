import { createHash, randomUUID } from 'node:crypto';

import type { CsvUploadLimits } from '../../domain/csv-upload';
import { validateCsvUpload } from '../../domain/csv-upload';
import {
  correlationId,
  entityId,
  isoTimestamp,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import {
  PRIVATE_UPLOAD_CLEANUP_DRAIN_CAPACITY,
  PRIVATE_UPLOAD_VALIDATION_LEASE_SECONDS,
  type PrivateUploadCleanupOutcome,
} from '../../domain/private-csv-upload';
import type { ExpiringObjectStorage } from './object-storage';
import type {
  PrivateUploadRepository,
  PrivateUploadSummary,
} from './private-upload-repository';

export type UploadCompletionContext = Readonly<{
  uploadId: EntityId<'data-upload'>;
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  storageKey: string;
}>;

type CleanupActor = Readonly<{
  id: EntityId<'user'> | EntityId<'system-actor'>;
  kind: 'authenticated-member' | 'system';
  source: 'application' | 'scheduled-job';
}>;

const systemCleanupActor: CleanupActor = {
  id: entityId<'system-actor'>('system:private-upload-cleanup'),
  kind: 'system',
  source: 'scheduled-job',
};

function checksum(bytes: Uint8Array): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

const DEFAULT_CLEANUP_BATCH_SIZE = 250;
const DEFAULT_CLEANUP_MAX_BATCHES =
  PRIVATE_UPLOAD_CLEANUP_DRAIN_CAPACITY / DEFAULT_CLEANUP_BATCH_SIZE;

export class PrivateUploadService {
  constructor(
    private readonly repository: PrivateUploadRepository,
    private readonly objectStorage: ExpiringObjectStorage,
    private readonly limits: CsvUploadLimits,
    private readonly currentTime: () => Date = () => new Date(),
  ) {}

  async completeDirectUpload(
    context: UploadCompletionContext,
    now: Date,
  ): Promise<'validated' | 'pending' | 'removed' | 'unavailable'> {
    const claimOccurredAt = isoTimestamp(now.toISOString());
    const claimId = deterministicId<'validation-claim'>(
      'validation-claim',
      randomUUID(),
    );
    const claim = await this.repository.claimValidation({
      ...context,
      claimId,
      occurredAt: claimOccurredAt,
      leaseExpiresAt: isoTimestamp(
        new Date(
          now.getTime() + PRIVATE_UPLOAD_VALIDATION_LEASE_SECONDS * 1_000,
        ).toISOString(),
      ),
    });
    if (claim.state === 'unavailable') return 'unavailable';
    if (claim.state === 'busy') return 'pending';
    if (claim.state === 'validated') return 'validated';
    if (claim.state === 'expired') {
      await this.cleanup(
        claim.reservation.upload,
        claim.reservation.upload.cleanupOutcome ?? 'expired',
        {
          id: claim.reservation.actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        now,
      );
      return 'removed';
    }
    if (claim.state === 'cleanup-required') {
      await this.cleanup(
        claim.reservation.upload,
        claim.reservation.upload.cleanupOutcome ?? 'compensated',
        {
          id: claim.reservation.actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        now,
      );
      return 'removed';
    }
    const reserved = claim.reservation;

    let object;
    try {
      object = await this.objectStorage.read(
        context.storageKey,
        this.limits.maxBytes,
      );
    } catch (error) {
      await this.cleanup(
        reserved.upload,
        'rejected',
        {
          id: reserved.actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        this.currentTime(),
        { validationClaimId: claimId },
      );
      throw error;
    }
    if (object === null) {
      const checkedAt = this.currentTime();
      if (
        reserved.upload.grantExpiresAt !== null &&
        reserved.upload.grantExpiresAt.getTime() <= checkedAt.getTime()
      ) {
        const result = await this.cleanup(
          reserved.upload,
          'compensated',
          {
            id: reserved.actorUserId,
            kind: 'authenticated-member',
            source: 'application',
          },
          checkedAt,
          { validationClaimId: claimId },
        );
        if (result === 'claim-lost') return 'pending';
        return 'removed';
      }
      await this.repository.releaseValidationClaim({
        ...context,
        claimId,
      });
      return 'pending';
    }
    const objectChecksum = checksum(object.bytes);
    const validated = validateCsvUpload(
      {
        filename: reserved.upload.safeFilename ?? 'synthetic-upload.csv',
        mimeType: object.contentType,
        bytes: object.bytes,
        syntheticDataDeclared: true,
        processingAuthorityDeclared: true,
      },
      this.limits,
    );
    if (!validated.ok || object.byteSize !== reserved.upload.byteSize) {
      const result = await this.cleanup(
        reserved.upload,
        'rejected',
        {
          id: reserved.actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        this.currentTime(),
        { objectChecksum, validationClaimId: claimId },
      );
      if (result === 'claim-lost') return 'pending';
      return 'removed';
    }

    const key = `${context.uploadId}:${objectChecksum}:validated`;
    try {
      const finalizedAt = isoTimestamp(this.currentTime().toISOString());
      const result = await this.repository.finalize({
        ...context,
        claimId,
        checksum: objectChecksum,
        validated: validated.value,
        occurredAt: finalizedAt,
        auditEventId: deterministicId('audit-event', key),
        correlationId: correlationId(`upload-finalize:${key}`),
        actorId: reserved.actorUserId,
        actorKind: 'authenticated-member',
        auditSource: 'application',
      });
      if (result === 'claim-lost') return 'pending';
      if (result === 'unavailable') {
        return 'removed';
      }
      return 'validated';
    } catch (error) {
      await this.cleanup(
        reserved.upload,
        'compensated',
        {
          id: reserved.actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        this.currentTime(),
        { objectChecksum, validationClaimId: claimId },
      );
      throw error;
    }
  }

  async deleteUpload(
    upload: PrivateUploadSummary,
    actorUserId: EntityId<'user'>,
    expectedVersion: number,
    now: Date,
  ): Promise<
    | 'deleted'
    | 'scheduled'
    | 'not-found'
    | 'version-conflict'
    | 'retry-required'
  > {
    try {
      const result = await this.cleanup(
        upload,
        'user-deleted',
        {
          id: actorUserId,
          kind: 'authenticated-member',
          source: 'application',
        },
        now,
        { expectedVersion },
      );
      if (result === 'claim-lost') return 'retry-required';
      return result;
    } catch {
      return 'retry-required';
    }
  }

  async compensateReservation(
    upload: PrivateUploadSummary,
    actorUserId: EntityId<'user'>,
    now: Date,
  ): Promise<void> {
    await this.cleanup(
      upload,
      'compensated',
      { id: actorUserId, kind: 'authenticated-member', source: 'application' },
      now,
    );
  }

  async cleanupExpired(
    now: Date,
    batchSize = DEFAULT_CLEANUP_BATCH_SIZE,
    maxBatches = DEFAULT_CLEANUP_MAX_BATCHES,
  ): Promise<
    Readonly<{
      processed: number;
      completed: number;
      scheduled: number;
      retryRequired: number;
      backlogRemaining: boolean;
    }>
  > {
    if (!Number.isSafeInteger(batchSize) || batchSize <= 0 || batchSize > 1_000)
      throw new Error('Cleanup batch size is outside the safe bound.');
    if (!Number.isSafeInteger(maxBatches) || maxBatches <= 0 || maxBatches > 20)
      throw new Error('Cleanup batch count is outside the safe bound.');
    let processed = 0;
    let completed = 0;
    let scheduled = 0;
    let retryRequired = 0;
    let backlogRemaining = false;
    for (let batch = 0; batch < maxBatches; batch += 1) {
      const page = await this.repository.listCleanupCandidates(now, batchSize);
      if (page.uploads.length === 0) {
        backlogRemaining = false;
        break;
      }
      for (const upload of page.uploads) {
        processed += 1;
        try {
          const result = await this.cleanup(
            upload,
            upload.cleanupOutcome ?? 'expired',
            systemCleanupActor,
            now,
          );
          if (result === 'deleted') completed += 1;
          if (result === 'scheduled') scheduled += 1;
          if (result === 'claim-lost') retryRequired += 1;
        } catch {
          retryRequired += 1;
        }
      }
      backlogRemaining = page.hasMore;
      if (!page.hasMore) break;
    }
    return {
      processed,
      completed,
      scheduled,
      retryRequired,
      backlogRemaining,
    };
  }

  private async cleanup(
    upload: PrivateUploadSummary,
    outcome: PrivateUploadCleanupOutcome,
    actor: CleanupActor,
    now: Date,
    options: Readonly<{
      objectChecksum?: string;
      expectedVersion?: number;
      validationClaimId?: EntityId<'validation-claim'>;
    }> = {},
  ): Promise<
    'deleted' | 'scheduled' | 'claim-lost' | 'not-found' | 'version-conflict'
  > {
    const occurredAt = isoTimestamp(now.toISOString());
    const begin = await this.repository.beginCleanup({
      uploadId: upload.id,
      workspaceId: upload.workspaceId,
      projectId: upload.projectId,
      ...(options.validationClaimId === undefined
        ? {}
        : { validationClaimId: options.validationClaimId }),
      ...(options.expectedVersion === undefined
        ? {}
        : { expectedVersion: options.expectedVersion }),
      occurredAt,
      outcome,
      ...(outcome === 'user-deleted' && actor.kind === 'authenticated-member'
        ? { requestedByUserId: actor.id }
        : {}),
      ...(options.objectChecksum === undefined
        ? {}
        : { checksum: options.objectChecksum }),
    });
    if (begin.state === 'complete') return 'deleted';
    if (
      begin.state === 'claim-lost' ||
      begin.state === 'not-found' ||
      begin.state === 'version-conflict'
    )
      return begin.state;
    const key = `${upload.id}:${begin.outcome}:${begin.version}`;
    try {
      await this.objectStorage.delete(begin.storageKey);
      if (now.getTime() < begin.cleanupNotBefore.getTime()) {
        await this.repository.recordCleanupDeferred({
          uploadId: upload.id,
          workspaceId: upload.workspaceId,
          projectId: upload.projectId,
          occurredAt,
          outcome: begin.outcome,
          auditEventId: deterministicId('audit-event', `${key}:deferred`),
          correlationId: correlationId(`upload-cleanup:${key}:deferred`),
          actorId: actor.id,
          actorKind: actor.kind,
          auditSource: actor.source,
        });
        return 'scheduled';
      }
      await this.repository.completeCleanup({
        uploadId: upload.id,
        workspaceId: upload.workspaceId,
        projectId: upload.projectId,
        occurredAt,
        outcome: begin.outcome,
        auditEventId: deterministicId('audit-event', `${key}:complete`),
        correlationId: correlationId(`upload-cleanup:${key}:complete`),
        actorId: actor.id,
        actorKind: actor.kind,
        auditSource: actor.source,
      });
      return 'deleted';
    } catch (error) {
      const failedAt = isoTimestamp(new Date(now.getTime() + 1).toISOString());
      await this.repository.recordCleanupFailure({
        uploadId: upload.id,
        workspaceId: upload.workspaceId,
        projectId: upload.projectId,
        occurredAt: failedAt,
        outcome: begin.outcome,
        auditEventId: deterministicId('audit-event', `${key}:failed`),
        correlationId: correlationId(`upload-cleanup:${key}:failed`),
        actorId: actor.id,
        actorKind: actor.kind,
        auditSource: actor.source,
      });
      throw error;
    }
  }
}
