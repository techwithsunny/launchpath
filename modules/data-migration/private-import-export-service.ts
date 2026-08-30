import { createHash, randomBytes, randomUUID } from 'node:crypto';

import {
  correlationId,
  isoTimestamp,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import {
  buildInterimExportCsv,
  INTERIM_EXPORT_BYTE_LIMIT,
  INTERIM_EXPORT_RETENTION_SECONDS,
  type InterimExportKind,
} from '../../domain/import-export-lifecycle';
import type { ExpiringObjectStorage } from './object-storage';
import type {
  PrivateImportExportMutationResult,
  PrivateImportExportRepository,
} from './private-import-export-repository';

function boundedCorrelation(label: string, id: string) {
  return correlationId(`${label}:${id.slice(-96)}`);
}

export class PrivateImportExportService {
  constructor(
    private readonly repository: PrivateImportExportRepository,
    private readonly storage?: ExpiringObjectStorage,
    private readonly currentTime: () => Date = () => new Date(),
  ) {}

  private requireStorage(): ExpiringObjectStorage {
    if (this.storage === undefined)
      throw new Error('Private export storage is not configured.');
    return this.storage;
  }

  simulateImport(
    input: Readonly<{
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      previewId: EntityId<'migration-preview'>;
      actorUserId: EntityId<'user'>;
    }>,
  ): Promise<PrivateImportExportMutationResult> {
    const now = isoTimestamp(this.currentTime().toISOString());
    const importId = deterministicId<'simulated-import-run'>(
      'simulated-import-run',
      `${input.previewId}:${now}:${randomUUID()}`,
    );
    return this.repository.simulateImport({
      ...input,
      importId,
      startedAt: now,
      completedAt: now,
      occurredAt: now,
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        `${importId}:completed`,
      ),
      correlationId: boundedCorrelation('sim-import', importId),
    });
  }

  async createExport(
    input: Readonly<{
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      actorUserId: EntityId<'user'>;
      kind: InterimExportKind;
    }>,
  ): Promise<
    | Readonly<{
        ok: true;
        downloadReference: string;
        safeFilename: string;
      }>
    | PrivateImportExportMutationResult
  > {
    const storage = this.requireStorage();
    const source = await this.repository.loadExportSource(
      input.workspaceId,
      input.projectId,
      input.kind,
    );
    if (source === null) return { ok: false, reason: 'not-found' };
    const generatedAt = this.currentTime();
    const artifact = buildInterimExportCsv({
      kind: input.kind,
      generatedAt,
      projectSlug: source.projectSlug,
      projectVersion: source.projectVersion,
      columns: source.columns,
      rows: source.rows,
    });
    const exportId = deterministicId<'interim-export'>(
      'interim-export',
      `${input.projectId}:${input.kind}:${generatedAt.toISOString()}:${randomUUID()}`,
    );
    const storageKey = `exp_${randomUUID().replaceAll('-', '')}`;
    const downloadReference = `dl_${randomBytes(32).toString('base64url')}`;
    const expiresAt = new Date(
      generatedAt.getTime() + INTERIM_EXPORT_RETENTION_SECONDS * 1_000,
    );
    const occurredAt = isoTimestamp(generatedAt.toISOString());
    const reservation = await this.repository.reserveExport({
      ...input,
      exportId,
      expectedProjectVersion: source.projectVersion,
      storageKey,
      safeFilename: artifact.filename,
      downloadReference,
      recordCount: artifact.recordCount,
      byteCount: artifact.bytes.byteLength,
      artifactChecksum: `sha256:${createHash('sha256').update(artifact.bytes).digest('hex')}`,
      sourceSnapshot: source.sourceSnapshot,
      sourceDigest: source.sourceDigest,
      generatedAt: occurredAt,
      expiresAt: isoTimestamp(expiresAt.toISOString()),
      occurredAt,
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        `${exportId}:reserved`,
      ),
      correlationId: boundedCorrelation('export-reserve', exportId),
    });
    if (!reservation.ok) return reservation;
    try {
      await storage.put({
        key: storageKey,
        bytes: artifact.bytes,
        expiresAt: expiresAt.toISOString(),
      });
    } catch {
      return this.compensateReservation({
        ...input,
        exportId,
        storageKey,
        occurredAt,
        successfulReason: 'storage-failed',
      });
    }
    let finalized: PrivateImportExportMutationResult;
    try {
      finalized = await this.repository.finalizeExport({
        ...input,
        exportId,
        expectedVersion: 1,
        occurredAt,
        auditEventId: deterministicId<'audit-event'>(
          'audit-event',
          `${exportId}:generated`,
        ),
        correlationId: boundedCorrelation('export-finalize', exportId),
      });
    } catch {
      return this.compensateReservation({
        ...input,
        exportId,
        storageKey,
        occurredAt,
        successfulReason: 'storage-failed',
      });
    }
    if (!finalized.ok)
      return this.compensateReservation({
        ...input,
        exportId,
        storageKey,
        occurredAt,
        successfulReason: finalized.reason,
      });
    return {
      ok: true,
      downloadReference,
      safeFilename: artifact.filename,
    };
  }

  private async compensateReservation(
    input: Readonly<{
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      actorUserId: EntityId<'user'>;
      exportId: EntityId<'interim-export'>;
      storageKey: string;
      occurredAt: ReturnType<typeof isoTimestamp>;
      successfulReason: Extract<
        PrivateImportExportMutationResult,
        { ok: false }
      >['reason'];
    }>,
  ): Promise<PrivateImportExportMutationResult> {
    const storage = this.requireStorage();
    try {
      await storage.delete(input.storageKey);
      await this.repository.completeCleanup({
        exportId: input.exportId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        occurredAt: input.occurredAt,
        auditEventId: deterministicId<'audit-event'>(
          'audit-event',
          `${input.exportId}:reservation-compensated`,
        ),
        correlationId: boundedCorrelation(
          'export-reservation-compensated',
          input.exportId,
        ),
      });
      return { ok: false, reason: input.successfulReason };
    } catch {
      await this.repository.recordCleanupFailure({
        exportId: input.exportId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        occurredAt: input.occurredAt,
        auditEventId: deterministicId<'audit-event'>(
          'audit-event',
          `${input.exportId}:reservation-cleanup-failed`,
        ),
        correlationId: boundedCorrelation(
          'export-reservation-cleanup-failed',
          input.exportId,
        ),
      });
      return { ok: false, reason: 'cleanup-failed' };
    }
  }

  async cleanupExport(
    input: Readonly<{
      workspaceId: WorkspaceId;
      projectId: EntityId<'implementation-project'>;
      exportId: EntityId<'interim-export'>;
      actorUserId: EntityId<'user'>;
      expectedVersion: number;
      outcome: 'revoked' | 'deleted';
    }>,
  ): Promise<PrivateImportExportMutationResult> {
    const storage = this.requireStorage();
    const now = isoTimestamp(this.currentTime().toISOString());
    const begin = await this.repository.requestExportCleanup({
      ...input,
      occurredAt: now,
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        `${input.exportId}:${input.outcome}:${input.expectedVersion}`,
      ),
      correlationId: boundedCorrelation('export-lifecycle', input.exportId),
    });
    if (!begin.ok || !('storageKey' in begin) || begin.storageKey === null)
      return begin;
    try {
      await storage.delete(begin.storageKey);
      await this.repository.completeCleanup({
        exportId: input.exportId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        occurredAt: now,
        auditEventId: deterministicId<'audit-event'>(
          'audit-event',
          `${input.exportId}:cleanup-completed:${input.expectedVersion}`,
        ),
        correlationId: boundedCorrelation('export-cleanup', input.exportId),
      });
      return { ok: true };
    } catch {
      await this.repository.recordCleanupFailure({
        exportId: input.exportId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        occurredAt: now,
        auditEventId: deterministicId<'audit-event'>(
          'audit-event',
          `${input.exportId}:cleanup-failed:${input.expectedVersion}`,
        ),
        correlationId: boundedCorrelation(
          'export-cleanup-failed',
          input.exportId,
        ),
      });
      return { ok: false, reason: 'cleanup-failed' };
    }
  }

  async cleanupExpired(now = this.currentTime(), limit = 250) {
    const storage = this.requireStorage();
    const candidates = await this.repository.listCleanupCandidates(now, limit);
    let completed = 0;
    let failed = 0;
    for (const candidate of candidates) {
      const occurredAt = isoTimestamp(now.toISOString());
      try {
        await storage.delete(candidate.storageKey);
        await this.repository.completeCleanup({
          exportId: candidate.id,
          workspaceId: candidate.workspaceId,
          projectId: candidate.projectId,
          occurredAt,
          auditEventId: deterministicId<'audit-event'>(
            'audit-event',
            `${candidate.id}:scheduled-cleanup:${candidate.version}`,
          ),
          correlationId: boundedCorrelation(
            'scheduled-export-cleanup',
            candidate.id,
          ),
        });
        completed += 1;
      } catch {
        await this.repository.recordCleanupFailure({
          exportId: candidate.id,
          workspaceId: candidate.workspaceId,
          projectId: candidate.projectId,
          occurredAt,
          auditEventId: deterministicId<'audit-event'>(
            'audit-event',
            `${candidate.id}:scheduled-cleanup-failed:${candidate.version}`,
          ),
          correlationId: boundedCorrelation(
            'scheduled-export-cleanup-failed',
            candidate.id,
          ),
        });
        failed += 1;
      }
    }
    return {
      processed: candidates.length,
      completed,
      failed,
      backlogRemaining: candidates.length === limit,
      byteLimit: INTERIM_EXPORT_BYTE_LIMIT,
    };
  }
}
