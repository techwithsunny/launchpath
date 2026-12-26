import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  sum,
} from 'drizzle-orm';

import { entityId, type WorkspaceId } from '../../domain/contracts';
import {
  evaluatePrivateUploadPolicy,
  PRIVATE_UPLOAD_VALIDATION_LEASE_SECONDS,
} from '../../domain/private-csv-upload';
import type {
  PrivateUploadRepository,
  PrivateUploadSummary,
  ReservePrivateUploadResult,
  UploadReservation,
} from '../../modules/data-migration/private-upload-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  dataSources,
  dataUploads,
  implementationProjects,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];

const activeQuotaStatuses = [
  'pending',
  'validated',
  'delete-pending',
  'cleanup-failed',
] as const;

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

function summary(row: typeof dataUploads.$inferSelect): PrivateUploadSummary {
  return {
    id: entityId<'data-upload'>(row.id),
    workspaceId: entityId<'workspace'>(row.workspaceId),
    projectId: entityId<'implementation-project'>(row.projectId),
    safeFilename: row.safeFilename,
    byteSize: row.byteSize,
    rowCount: row.rowCount,
    columnCount: row.columnCount,
    checksum: row.checksum,
    expiresAt: row.expiresAt,
    grantExpiresAt: row.grantExpiresAt,
    validationLeaseExpiresAt: row.validationLeaseExpiresAt,
    status: row.status,
    lifecycleOutcome: row.lifecycleOutcome,
    cleanupOutcome: row.cleanupOutcome,
    cleanupNotBefore: row.cleanupNotBefore,
    lastCleanupAttemptAt: row.lastCleanupAttemptAt,
    createdAt: row.createdAt,
    deletedAt: row.deletedAt,
    cleanupAttempts: row.cleanupAttempts,
    version: row.version,
  };
}

function reservation(
  row: typeof dataUploads.$inferSelect,
): UploadReservation | null {
  if (
    row.storageKey === null ||
    row.mimeType === null ||
    row.createdByUserId === null
  )
    return null;
  return {
    upload: summary(row),
    storageKey: row.storageKey,
    mimeType: row.mimeType,
    actorUserId: entityId<'user'>(row.createdByUserId),
  };
}

async function addAudit(
  transaction: Transaction,
  input: Readonly<{
    id: string;
    workspaceId: string;
    projectId: string;
    actorId: string;
    actorKind: 'authenticated-member' | 'system';
    occurredAt: Date;
    action: string;
    uploadId: string;
    correlationId: string;
    source: 'application' | 'scheduled-job';
    status: string;
    outcome: string;
    version: number;
  }>,
) {
  await transaction.insert(auditEvents).values({
    id: input.id,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    actorId: input.actorId,
    actorKind: input.actorKind,
    occurredAt: input.occurredAt,
    action: input.action,
    entityType: 'data-upload',
    entityId: input.uploadId,
    correlationId: input.correlationId,
    source: input.source,
    afterSummary: {
      status: input.status,
      outcome: input.outcome,
      version: input.version,
    },
  });
}

export class PostgresPrivateUploadRepository implements PrivateUploadRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async list(workspaceId: WorkspaceId, projectId: string) {
    const rows = await this.database
      .select()
      .from(dataUploads)
      .where(
        and(
          eq(dataUploads.workspaceId, workspaceId),
          eq(dataUploads.projectId, projectId),
        ),
      )
      .orderBy(desc(dataUploads.createdAt), desc(dataUploads.id));
    return rows.map(summary);
  }

  async reserve(
    input: Parameters<PrivateUploadRepository['reserve']>[0],
  ): Promise<ReservePrivateUploadResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        await transaction.execute(
          sql`select pg_advisory_xact_lock(hashtext('private-upload:global-daily'))`,
        );
        await transaction.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`private-upload-identity:${input.actorUserId}`}))`,
        );
        await transaction.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`private-upload:${input.workspaceId}`}))`,
        );
        const [project] = await transaction
          .select({
            id: implementationProjects.id,
            version: implementationProjects.version,
            isCanonicalSeed: implementationProjects.isCanonicalSeed,
          })
          .from(implementationProjects)
          .where(
            and(
              eq(implementationProjects.workspaceId, input.workspaceId),
              eq(implementationProjects.id, input.projectId),
            ),
          )
          .for('update')
          .limit(1);
        if (project === undefined) return { ok: false, reason: 'not-found' };

        const occurredAt = new Date(input.occurredAt);
        const windowStartedAt = new Date(occurredAt.getTime() - 60 * 60 * 1000);
        const globalWindowStartedAt = new Date(
          occurredAt.getTime() - 24 * 60 * 60 * 1000,
        );
        const [
          [identityRate],
          [workspaceRate],
          [globalRate],
          [workspaceQuota],
        ] = await Promise.all([
          transaction
            .select({ value: count() })
            .from(dataUploads)
            .where(
              and(
                eq(dataUploads.createdByUserId, input.actorUserId),
                gte(dataUploads.createdAt, windowStartedAt),
              ),
            ),
          transaction
            .select({ value: count() })
            .from(dataUploads)
            .where(
              and(
                eq(dataUploads.workspaceId, input.workspaceId),
                gte(dataUploads.createdAt, windowStartedAt),
              ),
            ),
          transaction
            .select({ value: count() })
            .from(dataUploads)
            .where(
              and(
                isNotNull(dataUploads.createdByUserId),
                gte(dataUploads.createdAt, globalWindowStartedAt),
              ),
            ),
          transaction
            .select({ value: sum(dataUploads.byteSize) })
            .from(dataUploads)
            .where(
              and(
                eq(dataUploads.workspaceId, input.workspaceId),
                inArray(dataUploads.status, activeQuotaStatuses),
              ),
            ),
        ]);
        const policy = evaluatePrivateUploadPolicy({
          projectIsCanonical: project.isCanonicalSeed,
          expectedProjectVersion: input.expectedProjectVersion,
          currentProjectVersion: project.version,
          syntheticDataDeclared: input.syntheticDataDeclared,
          processingAuthorityDeclared: input.processingAuthorityDeclared,
          declaredBytes: input.declaredBytes,
          identityUploadsInWindow: Number(identityRate?.value ?? 0),
          workspaceUploadsInWindow: Number(workspaceRate?.value ?? 0),
          globalUploadsInWindow: Number(globalRate?.value ?? 0),
          workspaceActiveBytes: Number(workspaceQuota?.value ?? 0),
          csvLimits: input.csvLimits,
          abuseLimits: input.abuseLimits,
        });
        if (!policy.allowed) return { ok: false, reason: policy.reason };

        await transaction.insert(dataSources).values({
          id: input.dataSourceId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          name: input.safeFilename,
          format: 'csv',
          isSynthetic: true,
          createdAt: occurredAt,
        });
        const [created] = await transaction
          .insert(dataUploads)
          .values({
            id: input.uploadId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            dataSourceId: input.dataSourceId,
            createdByUserId: input.actorUserId,
            safeFilename: input.safeFilename,
            storageKey: input.storageKey,
            mimeType: input.mimeType,
            byteSize: input.declaredBytes,
            expiresAt: new Date(input.expiresAt),
            grantExpiresAt: new Date(input.grantExpiresAt),
            syntheticDataDeclared: input.syntheticDataDeclared,
            processingAuthorityDeclared: input.processingAuthorityDeclared,
            status: 'pending',
            lifecycleOutcome: 'reserved',
            createdAt: occurredAt,
            updatedAt: occurredAt,
          })
          .returning();
        if (created === undefined)
          throw new Error('Upload reservation was not created.');
        await confirmMember(
          transaction,
          input.workspaceId,
          input.actorUserId,
          'data-upload.reserved',
        );
        await addAudit(transaction, {
          id: input.auditEventId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          actorId: input.actorUserId,
          actorKind: 'authenticated-member',
          occurredAt,
          action: 'data-upload.reserved',
          uploadId: input.uploadId,
          correlationId: input.correlationId,
          source: 'application',
          status: 'pending',
          outcome: 'reserved',
          version: 1,
        });
        const value = reservation(created);
        if (value === null)
          throw new Error('Upload reservation is missing required metadata.');
        return { ok: true, reservation: value };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'duplicate-upload' } as const;
      throw error;
    }
  }

  async claimValidation(
    input: Parameters<PrivateUploadRepository['claimValidation']>[0],
  ) {
    return this.database.transaction(async (transaction) => {
      const occurredAt = new Date(input.occurredAt);
      const leaseExpiresAt = new Date(input.leaseExpiresAt);
      if (
        !Number.isFinite(occurredAt.getTime()) ||
        !Number.isFinite(leaseExpiresAt.getTime()) ||
        leaseExpiresAt.getTime() <= occurredAt.getTime() ||
        leaseExpiresAt.getTime() - occurredAt.getTime() >
          PRIVATE_UPLOAD_VALIDATION_LEASE_SECONDS * 1_000
      )
        throw new Error('Validation lease is outside the safe bound.');
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
            eq(dataUploads.storageKey, input.storageKey),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { state: 'unavailable' } as const;
      const value = reservation(row);
      if (value === null) return { state: 'unavailable' } as const;
      if (row.status === 'validated') return { state: 'validated' } as const;
      if (row.status !== 'pending')
        return { state: 'cleanup-required', reservation: value } as const;
      if (row.expiresAt.getTime() <= occurredAt.getTime())
        return { state: 'expired', reservation: value } as const;
      if (
        row.validationClaimId !== null &&
        row.validationLeaseExpiresAt !== null &&
        row.validationLeaseExpiresAt.getTime() > occurredAt.getTime()
      )
        return { state: 'busy' } as const;
      await transaction
        .update(dataUploads)
        .set({
          validationClaimId: input.claimId,
          validationLeaseExpiresAt: leaseExpiresAt,
          updatedAt: occurredAt,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.status, 'pending')),
        );
      return {
        state: 'claimed',
        reservation: value,
        claimId: input.claimId,
      } as const;
    });
  }

  async releaseValidationClaim(
    input: Parameters<PrivateUploadRepository['releaseValidationClaim']>[0],
  ) {
    await this.database
      .update(dataUploads)
      .set({
        validationClaimId: null,
        validationLeaseExpiresAt: null,
      })
      .where(
        and(
          eq(dataUploads.id, input.uploadId),
          eq(dataUploads.workspaceId, input.workspaceId),
          eq(dataUploads.projectId, input.projectId),
          eq(dataUploads.storageKey, input.storageKey),
          eq(dataUploads.status, 'pending'),
          eq(dataUploads.validationClaimId, input.claimId),
        ),
      );
  }

  async finalize(input: Parameters<PrivateUploadRepository['finalize']>[0]) {
    return this.database.transaction(async (transaction) => {
      // Before the file is locked, the order closing a workspace uses too.
      if (input.actorKind === 'authenticated-member')
        await confirmMember(
          transaction,
          input.workspaceId,
          input.actorId,
          'data-upload.validated',
        );
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.storageKey !== input.storageKey)
        return 'unavailable';
      if (row.status === 'validated') return 'already-finalized';
      if (row.status !== 'pending' || row.byteSize !== input.validated.byteSize)
        return 'unavailable';
      const occurredAt = new Date(input.occurredAt);
      if (
        row.validationClaimId !== input.claimId ||
        row.validationLeaseExpiresAt === null ||
        row.validationLeaseExpiresAt.getTime() <= occurredAt.getTime() ||
        row.expiresAt.getTime() <= occurredAt.getTime()
      )
        return 'claim-lost';
      const nextVersion = row.version + 1;
      await transaction
        .update(dataUploads)
        .set({
          safeFilename: input.validated.safeFilename,
          checksum: input.checksum,
          rowCount: input.validated.rowCount,
          columnCount: input.validated.columnCount,
          status: 'validated',
          lifecycleOutcome: 'stored-and-validated',
          validatedAt: occurredAt,
          validationClaimId: null,
          validationLeaseExpiresAt: null,
          updatedAt: occurredAt,
          version: nextVersion,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.version, row.version)),
        );
      await addAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorId,
        actorKind: input.actorKind,
        occurredAt,
        action: 'data-upload.validated',
        uploadId: input.uploadId,
        correlationId: input.correlationId,
        source: input.auditSource,
        status: 'validated',
        outcome: 'stored-and-validated',
        version: nextVersion,
      });
      return 'finalized';
    });
  }

  async beginCleanup(
    input: Parameters<PrivateUploadRepository['beginCleanup']>[0],
  ) {
    return this.database.transaction(async (transaction) => {
      // Checked here, because the file is gone by the time the rest is recorded,
      // and a deletion that happened always has to be recorded.
      if (input.requestedByUserId !== undefined)
        await confirmMember(
          transaction,
          input.workspaceId,
          input.requestedByUserId,
          'data-upload.object-delete-requested',
        );
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { state: 'not-found' } as const;
      if (
        input.expectedVersion !== undefined &&
        row.version !== input.expectedVersion
      )
        return { state: 'version-conflict' } as const;
      if (row.storageKey === null) return { state: 'complete' } as const;
      const occurredAt = new Date(input.occurredAt);
      if (
        input.validationClaimId !== undefined &&
        (row.status !== 'pending' ||
          row.validationClaimId !== input.validationClaimId ||
          row.validationLeaseExpiresAt === null ||
          row.validationLeaseExpiresAt.getTime() <= occurredAt.getTime())
      )
        return { state: 'claim-lost' } as const;
      const outcome = row.cleanupOutcome ?? input.outcome;
      const cleanupNotBefore =
        row.cleanupNotBefore ?? row.grantExpiresAt ?? occurredAt;
      const nextVersion = row.version + 1;
      await transaction
        .update(dataUploads)
        .set({
          checksum: input.checksum ?? row.checksum,
          status: 'delete-pending',
          lifecycleOutcome: `${outcome}-pending`,
          cleanupOutcome: outcome,
          cleanupNotBefore,
          deleteRequestedAt: row.deleteRequestedAt ?? occurredAt,
          lastCleanupAttemptAt: occurredAt,
          cleanupAttempts: row.cleanupAttempts + 1,
          validationClaimId: null,
          validationLeaseExpiresAt: null,
          updatedAt: occurredAt,
          version: nextVersion,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.version, row.version)),
        );
      return {
        state: 'ready',
        storageKey: row.storageKey,
        version: nextVersion,
        outcome,
        cleanupNotBefore,
      } as const;
    });
  }

  async recordCleanupDeferred(
    input: Parameters<PrivateUploadRepository['recordCleanupDeferred']>[0],
  ) {
    await this.database.transaction(async (transaction) => {
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.storageKey === null) return;
      const outcome = row.cleanupOutcome ?? input.outcome;
      const occurredAt = new Date(input.occurredAt);
      const nextVersion = row.version + 1;
      await transaction
        .update(dataUploads)
        .set({
          status: 'delete-pending',
          lifecycleOutcome: `${outcome}-awaiting-grant-expiry`,
          cleanupOutcome: outcome,
          lastCleanupAttemptAt: occurredAt,
          updatedAt: occurredAt,
          version: nextVersion,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.version, row.version)),
        );
      await addAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorId,
        actorKind: input.actorKind,
        occurredAt,
        action: 'data-upload.object-delete-confirmed',
        uploadId: input.uploadId,
        correlationId: input.correlationId,
        source: input.auditSource,
        status: 'delete-pending',
        outcome: `${outcome}-awaiting-grant-expiry`,
        version: nextVersion,
      });
    });
  }

  async completeCleanup(
    input: Parameters<PrivateUploadRepository['completeCleanup']>[0],
  ) {
    await this.database.transaction(async (transaction) => {
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.storageKey === null) return;
      const occurredAt = new Date(input.occurredAt);
      if (
        row.cleanupNotBefore !== null &&
        occurredAt.getTime() < row.cleanupNotBefore.getTime()
      )
        throw new Error('Cleanup cannot finalize before grant expiry.');
      const outcome = row.cleanupOutcome ?? input.outcome;
      const status =
        outcome === 'user-deleted'
          ? 'deleted'
          : outcome === 'expired'
            ? 'expired'
            : 'rejected';
      const nextVersion = row.version + 1;
      await transaction
        .update(dataUploads)
        .set({
          safeFilename: null,
          storageKey: null,
          mimeType: null,
          status,
          lifecycleOutcome: outcome,
          cleanupOutcome: outcome,
          deletedAt: occurredAt,
          updatedAt: occurredAt,
          version: nextVersion,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.version, row.version)),
        );
      await transaction
        .update(dataSources)
        .set({ name: 'Removed synthetic CSV' })
        .where(
          and(
            eq(dataSources.workspaceId, row.workspaceId),
            eq(dataSources.projectId, row.projectId),
            eq(dataSources.id, row.dataSourceId),
          ),
        );
      await addAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorId,
        actorKind: input.actorKind,
        occurredAt,
        action: 'data-upload.content-removed',
        uploadId: input.uploadId,
        correlationId: input.correlationId,
        source: input.auditSource,
        status,
        outcome,
        version: nextVersion,
      });
    });
  }

  async recordCleanupFailure(
    input: Parameters<PrivateUploadRepository['recordCleanupFailure']>[0],
  ) {
    await this.database.transaction(async (transaction) => {
      const [row] = await transaction
        .select()
        .from(dataUploads)
        .where(
          and(
            eq(dataUploads.id, input.uploadId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.storageKey === null) return;
      const occurredAt = new Date(input.occurredAt);
      const outcome = row.cleanupOutcome ?? input.outcome;
      const nextVersion = row.version + 1;
      await transaction
        .update(dataUploads)
        .set({
          status: 'cleanup-failed',
          lifecycleOutcome: `${outcome}-retry-required`,
          cleanupOutcome: outcome,
          lastCleanupAttemptAt: occurredAt,
          updatedAt: occurredAt,
          version: nextVersion,
        })
        .where(
          and(eq(dataUploads.id, row.id), eq(dataUploads.version, row.version)),
        );
      await addAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorId,
        actorKind: input.actorKind,
        occurredAt,
        action: 'data-upload.cleanup-retry-required',
        uploadId: input.uploadId,
        correlationId: input.correlationId,
        source: input.auditSource,
        status: 'cleanup-failed',
        outcome: `${outcome}-retry-required`,
        version: nextVersion,
      });
    });
  }

  async listCleanupCandidates(now: Date, limit: number) {
    const notAttemptedInThisRun = or(
      isNull(dataUploads.lastCleanupAttemptAt),
      lt(dataUploads.lastCleanupAttemptAt, now),
    );
    const rows = await this.database
      .select()
      .from(dataUploads)
      .where(
        and(
          isNotNull(dataUploads.createdByUserId),
          or(
            and(
              inArray(dataUploads.status, ['pending', 'validated']),
              lte(dataUploads.expiresAt, now),
            ),
            and(
              eq(dataUploads.status, 'cleanup-failed'),
              notAttemptedInThisRun,
            ),
            and(
              eq(dataUploads.status, 'delete-pending'),
              lte(dataUploads.cleanupNotBefore, now),
              notAttemptedInThisRun,
            ),
          ),
        ),
      )
      .orderBy(
        sql`coalesce(${dataUploads.cleanupNotBefore}, ${dataUploads.expiresAt})`,
        dataUploads.id,
      )
      .limit(limit + 1);
    return {
      uploads: rows.slice(0, limit).map(summary),
      hasMore: rows.length > limit,
    };
  }
}
