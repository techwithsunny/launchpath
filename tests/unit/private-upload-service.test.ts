import { describe, expect, it, vi } from 'vitest';

import { entityId } from '../../domain/contracts';
import { DEFAULT_PRIVATE_CSV_LIMITS } from '../../domain/private-csv-upload';
import type { ExpiringObjectStorage } from '../../modules/data-migration/object-storage';
import type {
  PrivateUploadRepository,
  PrivateUploadSummary,
  UploadReservation,
} from '../../modules/data-migration/private-upload-repository';
import { PrivateUploadService } from '../../modules/data-migration/private-upload-service';

const uploadId = entityId<'data-upload'>('upload_synthetic');
const workspaceId = entityId<'workspace'>('workspace_synthetic');
const projectId = entityId<'implementation-project'>('project_synthetic');
const actorUserId = entityId<'user'>('user_synthetic');
const storageKey = `upl_${'a'.repeat(32)}`;
const bytes = new TextEncoder().encode('id,name\n1,Fictional Person\n');

function upload(
  change: Partial<PrivateUploadSummary> = {},
): PrivateUploadSummary {
  return {
    id: uploadId,
    workspaceId,
    projectId,
    safeFilename: 'synthetic.csv',
    byteSize: bytes.byteLength,
    rowCount: null,
    columnCount: null,
    checksum: null,
    expiresAt: new Date('2026-08-27T00:00:00.000Z'),
    grantExpiresAt: new Date('2026-08-26T00:05:00.000Z'),
    validationLeaseExpiresAt: null,
    status: 'pending',
    lifecycleOutcome: 'reserved',
    cleanupOutcome: null,
    cleanupNotBefore: null,
    lastCleanupAttemptAt: null,
    createdAt: new Date('2026-08-26T00:00:00.000Z'),
    deletedAt: null,
    cleanupAttempts: 0,
    version: 1,
    ...change,
  };
}

function harness(
  input?: Readonly<{
    storedBytes?: Uint8Array;
    uploadChange?: Partial<PrivateUploadSummary>;
    currentTime?: () => Date;
  }>,
) {
  const reservation: UploadReservation = {
    upload: upload({
      byteSize: input?.storedBytes?.byteLength ?? bytes.byteLength,
      ...input?.uploadChange,
    }),
    storageKey,
    mimeType: 'text/csv',
    actorUserId,
  };
  const repository = {
    list: vi.fn(),
    reserve: vi.fn(),
    claimValidation: vi.fn().mockResolvedValue({
      state: 'claimed',
      reservation,
      claimId: entityId<'validation-claim'>('validation_claim_synthetic'),
    }),
    releaseValidationClaim: vi.fn().mockResolvedValue(undefined),
    finalize: vi.fn().mockResolvedValue('finalized'),
    beginCleanup: vi.fn().mockImplementation(async ({ outcome }) => ({
      state: 'ready',
      storageKey,
      version: 2,
      outcome: reservation.upload.cleanupOutcome ?? outcome,
      cleanupNotBefore:
        reservation.upload.cleanupNotBefore ??
        reservation.upload.grantExpiresAt ??
        new Date('2026-08-26T00:00:00.000Z'),
    })),
    completeCleanup: vi.fn().mockResolvedValue(undefined),
    recordCleanupDeferred: vi.fn().mockResolvedValue(undefined),
    recordCleanupFailure: vi.fn().mockResolvedValue(undefined),
    listCleanupCandidates: vi
      .fn()
      .mockResolvedValue({ uploads: [], hasMore: false }),
  };
  const storedBytes = input?.storedBytes ?? bytes;
  const storage = {
    put: vi.fn(),
    read: vi.fn().mockResolvedValue({
      key: storageKey,
      bytes: storedBytes,
      byteSize: storedBytes.byteLength,
      contentType: 'text/csv',
    }),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  return {
    reservation,
    repository,
    storage,
    service: new PrivateUploadService(
      repository as unknown as PrivateUploadRepository,
      storage as unknown as ExpiringObjectStorage,
      DEFAULT_PRIVATE_CSV_LIMITS,
      input?.currentTime ?? (() => new Date('2026-08-26T01:00:01.000Z')),
    ),
  };
}

const completionContext = { uploadId, workspaceId, projectId, storageKey };

describe('private upload lifecycle service', () => {
  it('re-reads and validates private object bytes before atomically finalizing', async () => {
    const { service, repository, storage } = harness();

    await service.completeDirectUpload(
      completionContext,
      new Date('2026-08-26T01:00:00.000Z'),
    );

    expect(storage.read).toHaveBeenCalledWith(
      storageKey,
      DEFAULT_PRIVATE_CSV_LIMITS.maxBytes,
    );
    expect(repository.finalize).toHaveBeenCalledWith(
      expect.objectContaining({
        uploadId,
        workspaceId,
        projectId,
        storageKey,
        checksum: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
        validated: expect.objectContaining({ rowCount: 1, columnCount: 2 }),
      }),
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('compensates an invalid binary object and retains a redacted tombstone', async () => {
    const binary = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const { service, repository, storage } = harness({ storedBytes: binary });

    await service.completeDirectUpload(
      completionContext,
      new Date('2026-08-26T01:00:00.000Z'),
    );

    expect(repository.finalize).not.toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith(storageKey);
    expect(repository.completeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'rejected' }),
    );
  });

  it('records retry evidence if provider deletion fails', async () => {
    const { service, repository, reservation, storage } = harness();
    storage.delete.mockRejectedValueOnce(
      new Error('synthetic provider outage'),
    );

    await expect(
      service.deleteUpload(
        reservation.upload,
        actorUserId,
        reservation.upload.version,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('retry-required');

    expect(repository.recordCleanupFailure).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'user-deleted' }),
    );
    expect(repository.completeCleanup).not.toHaveBeenCalled();
  });

  it('does not touch object storage for an unknown or cross-workspace completion', async () => {
    const { service, repository, storage } = harness();
    repository.claimValidation.mockResolvedValueOnce({ state: 'unavailable' });

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('unavailable');

    expect(storage.read).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
    expect(repository.finalize).not.toHaveBeenCalled();
  });

  it('keeps a reservation pending when completion races the object PUT', async () => {
    const { service, repository, storage } = harness({
      uploadChange: {
        grantExpiresAt: new Date('2026-08-26T02:00:00.000Z'),
      },
    });
    storage.read.mockResolvedValueOnce(null);

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('pending');

    expect(storage.delete).not.toHaveBeenCalled();
    expect(repository.finalize).not.toHaveBeenCalled();
    expect(repository.beginCleanup).not.toHaveBeenCalled();
    expect(repository.releaseValidationClaim).toHaveBeenCalledOnce();
  });

  it('allows only one concurrent completion to read and parse the stored object', async () => {
    const { service, repository, reservation, storage } = harness();
    let claimed = false;
    repository.claimValidation.mockImplementation(async ({ claimId }) => {
      if (claimed) return { state: 'busy' } as const;
      claimed = true;
      return { state: 'claimed', reservation, claimId } as const;
    });
    let releaseRead!: () => void;
    storage.read.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseRead = () =>
            resolve({
              key: storageKey,
              bytes,
              byteSize: bytes.byteLength,
              contentType: 'text/csv',
            });
        }),
    );

    const first = service.completeDirectUpload(
      completionContext,
      new Date('2026-08-26T01:00:00.000Z'),
    );
    const second = service.completeDirectUpload(
      completionContext,
      new Date('2026-08-26T01:00:00.001Z'),
    );
    await vi.waitFor(() => expect(storage.read).toHaveBeenCalledOnce());
    releaseRead();

    await expect(Promise.all([first, second])).resolves.toEqual([
      'validated',
      'pending',
    ]);
    expect(storage.read).toHaveBeenCalledOnce();
    expect(repository.finalize).toHaveBeenCalledOnce();
  });

  it('does not delete an object when an expired claim loses its finalize fence', async () => {
    const { service, repository, storage } = harness();
    repository.finalize.mockResolvedValueOnce('claim-lost');

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('pending');
    expect(storage.read).toHaveBeenCalledOnce();
    expect(storage.delete).not.toHaveBeenCalled();
    expect(repository.beginCleanup).not.toHaveBeenCalled();
  });

  it('uses the post-I/O time and cannot finalize after logical upload expiry', async () => {
    const expiresAt = new Date('2026-08-26T01:00:00.500Z');
    const finalizedAt = new Date('2026-08-26T01:00:00.501Z');
    const { service, repository, storage } = harness({
      uploadChange: { expiresAt },
      currentTime: () => finalizedAt,
    });
    repository.finalize.mockImplementationOnce(async ({ occurredAt }) =>
      new Date(occurredAt).getTime() >= expiresAt.getTime()
        ? 'claim-lost'
        : 'finalized',
    );

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('pending');

    expect(repository.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ occurredAt: finalizedAt.toISOString() }),
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('cannot finalize after its validation lease expires without a reclaim', async () => {
    const leaseExpiresAt = new Date('2026-08-26T01:02:00.000Z');
    const finalizedAt = new Date('2026-08-26T01:02:00.001Z');
    const { service, repository, storage } = harness({
      uploadChange: { validationLeaseExpiresAt: leaseExpiresAt },
      currentTime: () => finalizedAt,
    });
    repository.finalize.mockImplementationOnce(async ({ occurredAt }) =>
      new Date(occurredAt).getTime() >= leaseExpiresAt.getTime()
        ? 'claim-lost'
        : 'finalized',
    );

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('pending');

    expect(repository.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ occurredAt: finalizedAt.toISOString() }),
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('does not mutate cleanup state or delete after a stale holder loses its claim', async () => {
    const { service, repository, storage } = harness({
      currentTime: () => new Date('2026-08-26T01:02:00.001Z'),
    });
    storage.read.mockRejectedValueOnce(new Error('synthetic read failure'));
    repository.beginCleanup.mockResolvedValueOnce({ state: 'claim-lost' });

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).rejects.toThrow('synthetic read failure');

    const claimedId = repository.claimValidation.mock.calls[0]?.[0].claimId;
    expect(repository.beginCleanup).toHaveBeenCalledWith(
      expect.objectContaining({
        validationClaimId: claimedId,
        occurredAt: '2026-08-26T01:02:00.001Z',
      }),
    );
    expect(storage.delete).not.toHaveBeenCalled();
    expect(repository.recordCleanupDeferred).not.toHaveBeenCalled();
    expect(repository.completeCleanup).not.toHaveBeenCalled();
    expect(repository.recordCleanupFailure).not.toHaveBeenCalled();
  });

  it('treats a repeated cleanup after tombstoning as idempotently complete', async () => {
    const { service, repository, reservation, storage } = harness();
    repository.beginCleanup.mockResolvedValueOnce({ state: 'complete' });

    await expect(
      service.deleteUpload(
        reservation.upload,
        actorUserId,
        reservation.upload.version,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('deleted');
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('continues an interrupted deletion instead of resurrecting it on late completion', async () => {
    const { service, repository, reservation, storage } = harness({
      uploadChange: {
        status: 'cleanup-failed',
        lifecycleOutcome: 'user-deleted-retry-required',
        cleanupOutcome: 'user-deleted',
        cleanupNotBefore: new Date('2026-08-26T00:05:00.000Z'),
        version: 4,
      },
    });
    repository.claimValidation.mockResolvedValueOnce({
      state: 'cleanup-required',
      reservation,
    });

    await service.completeDirectUpload(
      completionContext,
      new Date('2026-08-26T01:00:00.000Z'),
    );

    expect(storage.read).not.toHaveBeenCalled();
    expect(repository.finalize).not.toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith(storageKey);
    expect(repository.completeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'user-deleted' }),
    );
  });

  it('continues an expiry batch and reports durable cleanup retries', async () => {
    const { service, repository, storage } = harness();
    repository.listCleanupCandidates.mockResolvedValueOnce({
      uploads: [
        upload(),
        upload({ id: entityId<'data-upload'>('upload_synthetic_retry') }),
      ],
      hasMore: false,
    });
    storage.delete
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('synthetic provider outage'));

    await expect(
      service.cleanupExpired(new Date('2026-08-28T00:00:00.000Z')),
    ).resolves.toEqual({
      processed: 2,
      completed: 1,
      scheduled: 0,
      retryRequired: 1,
      backlogRemaining: false,
    });

    expect(repository.completeCleanup).toHaveBeenCalledTimes(1);
    expect(repository.completeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'expired' }),
    );
    expect(repository.recordCleanupFailure).toHaveBeenCalledTimes(1);
    expect(repository.recordCleanupFailure).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'expired' }),
    );
  });

  it('expires a logical reservation before any object read', async () => {
    const { service, repository, reservation, storage } = harness({
      uploadChange: { expiresAt: new Date('2026-08-26T00:30:00.000Z') },
    });
    repository.claimValidation.mockResolvedValueOnce({
      state: 'expired',
      reservation,
    });

    await expect(
      service.completeDirectUpload(
        completionContext,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('removed');

    expect(storage.read).not.toHaveBeenCalled();
    expect(repository.beginCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'expired' }),
    );
  });

  it('deletes immediately but retains tracking until the signed PUT has expired', async () => {
    const { service, repository, reservation, storage } = harness({
      uploadChange: {
        grantExpiresAt: new Date('2026-08-26T01:05:00.000Z'),
      },
    });

    await expect(
      service.deleteUpload(
        reservation.upload,
        actorUserId,
        reservation.upload.version,
        new Date('2026-08-26T01:00:00.000Z'),
      ),
    ).resolves.toBe('scheduled');

    expect(storage.delete).toHaveBeenCalledWith(storageKey);
    expect(repository.recordCleanupDeferred).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'user-deleted' }),
    );
    expect(repository.completeCleanup).not.toHaveBeenCalled();
  });

  it('surfaces cleanup backlog evidence after the configured drain bound', async () => {
    const { service, repository } = harness();
    repository.listCleanupCandidates.mockResolvedValue({
      uploads: [upload()],
      hasMore: true,
    });

    await expect(
      service.cleanupExpired(new Date('2026-08-28T00:00:00.000Z'), 1, 2),
    ).resolves.toMatchObject({
      processed: 2,
      backlogRemaining: true,
    });
    expect(repository.listCleanupCandidates).toHaveBeenCalledTimes(2);
  });
});
