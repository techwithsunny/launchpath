import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deterministicId } from '../../domain/determinism';

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  complete: vi.fn(),
  compensate: vi.fn(),
  findProject: vi.fn(),
  issue: vi.fn(),
  openWorkspace: vi.fn(),
  readConfiguration: vi.fn(),
  reserve: vi.fn(),
}));

vi.mock('@/adapters/storage/s3-private-upload-configuration', () => ({
  readS3PrivateUploadConfiguration: mocks.readConfiguration,
}));
vi.mock('@/adapters/storage/s3-private-object-storage', () => ({
  S3CompatiblePrivateObjectStorage: class {
    issue = mocks.issue;
  },
}));
vi.mock('@/adapters/workspaces/authorized-runtime', () => ({
  openAuthorizedWorkspace: mocks.openWorkspace,
}));
vi.mock('@/db/repositories/private-project-repository', () => ({
  PostgresPrivateProjectRepository: class {
    findBySlug = mocks.findProject;
  },
}));
vi.mock('@/db/repositories/private-upload-repository', () => ({
  PostgresPrivateUploadRepository: class {
    reserve = mocks.reserve;
  },
}));
vi.mock('@/modules/data-migration/private-upload-service', () => ({
  PrivateUploadService: class {
    completeDirectUpload = mocks.complete;
    compensateReservation = mocks.compensate;
  },
}));

import { POST } from '../../app/api/private-uploads/route';

const storageKey = `upl_${'a'.repeat(32)}`;
const configuration = {
  credentials: {
    accessKeyId: 'synthetic-access-key',
    secretAccessKey: 'synthetic-secret-key',
  },
  bucket: 'launchpath-synthetic-private',
  region: 'us-east-1',
  forcePathStyle: false,
  controlEvidenceId: 's3-controls-fictional-review-20260826',
  lifecycleDays: 1,
  csvLimits: {
    maxBytes: 5 * 1024 * 1024,
    maxRows: 20_000,
    maxColumns: 100,
    maxCellCharacters: 10_000,
    retentionHours: 24,
  },
  abuseLimits: {
    identityUploadsPerHour: 10,
    workspaceUploadsPerHour: 50,
    globalUploadsPerDay: 800,
    workspaceStoredBytes: 100 * 1024 * 1024,
  },
};

function request(body: unknown): Request {
  return new Request('https://launchpath.example/api/private-uploads', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://launchpath.example',
      'sec-fetch-site': 'same-origin',
    },
    body: JSON.stringify(body),
  });
}

function reserveBody(change: Readonly<Record<string, unknown>> = {}) {
  return {
    action: 'reserve',
    workspaceSlug: 'fictional-owner-room',
    projectSlug: 'fictional-atlas',
    storageKey,
    expectedProjectVersion: 3,
    filename: 'synthetic.csv',
    mimeType: 'text/csv',
    byteSize: 64,
    syntheticDataDeclared: true,
    processingAuthorityDeclared: true,
    ...change,
  };
}

beforeEach(() => {
  mocks.readConfiguration.mockReturnValue(configuration);
  mocks.openWorkspace.mockResolvedValue({
    state: 'authenticated',
    database: {},
    workspace: { id: 'workspace_synthetic' },
    user: { id: 'user_synthetic' },
    close: mocks.close,
  });
  mocks.findProject.mockResolvedValue({ id: 'project_synthetic' });
  mocks.reserve.mockImplementation(async (input) => ({
    ok: true,
    reservation: { upload: { id: input.uploadId } },
  }));
  mocks.issue.mockResolvedValue({
    uploadUrl: 'https://synthetic-private.example/opaque-put',
    requiredHeaders: {
      'content-type': 'text/csv',
      'if-none-match': '*',
      'x-amz-server-side-encryption': 'AES256',
    },
    validUntil: '2026-08-26T00:05:00.000Z',
  });
  mocks.complete.mockResolvedValue('validated');
  mocks.compensate.mockResolvedValue(undefined);
});

describe('private upload API', () => {
  it('issues a configured grant only after scoped reservation without leaking the raw key into audit IDs', async () => {
    const response = await POST(request(reserveBody()));

    expect(response.status).toBe(201);
    expect(mocks.reserve).toHaveBeenCalledOnce();
    const reservation = mocks.reserve.mock.calls[0]?.[0];
    expect(String(reservation.correlationId)).not.toContain(storageKey);
    expect(String(reservation.auditEventId)).not.toContain(storageKey);
    expect(
      new Date(reservation.grantExpiresAt).getTime() -
        new Date(reservation.occurredAt).getTime(),
    ).toBe(5 * 60 * 1_000);
    expect(mocks.issue).toHaveBeenCalledWith(
      expect.objectContaining({
        key: storageKey,
        issuedAt: reservation.occurredAt,
        validForSeconds: 300,
      }),
    );
  });

  it('returns explicit authorization, size, rate, and stale-version contracts', async () => {
    mocks.openWorkspace.mockResolvedValueOnce({ state: 'forbidden' });
    const forbidden = await POST(request(reserveBody()));
    expect(forbidden.status).toBe(403);
    await expect(forbidden.json()).resolves.toMatchObject({
      code: 'upload-forbidden',
    });

    const tooLarge = await POST(
      request(reserveBody({ byteSize: configuration.csvLimits.maxBytes + 1 })),
    );
    expect(tooLarge.status).toBe(413);

    mocks.reserve.mockResolvedValueOnce({
      ok: false,
      reason: 'identity-rate-limit',
    });
    const rateLimited = await POST(request(reserveBody()));
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get('retry-after')).toBe('3600');

    mocks.reserve.mockResolvedValueOnce({
      ok: false,
      reason: 'global-daily-rate-limit',
    });
    const dailyLimited = await POST(request(reserveBody()));
    expect(dailyLimited.status).toBe(429);
    expect(dailyLimited.headers.get('retry-after')).toBe('86400');

    mocks.reserve.mockResolvedValueOnce({
      ok: false,
      reason: 'project-version-conflict',
    });
    const stale = await POST(request(reserveBody()));
    expect(stale.status).toBe(409);
    await expect(stale.json()).resolves.toMatchObject({
      code: 'project-version-conflict',
    });

    mocks.reserve.mockResolvedValueOnce({
      ok: false,
      reason: 'duplicate-upload',
    });
    const duplicate = await POST(request(reserveBody()));
    expect(duplicate.status).toBe(409);
    await expect(duplicate.json()).resolves.toMatchObject({
      code: 'duplicate-upload',
    });
  });

  it('pauses new grants without hosted-control evidence but completes an existing reservation', async () => {
    mocks.readConfiguration.mockReturnValue({
      ...configuration,
      controlEvidenceId: undefined,
    });
    const paused = await POST(request(reserveBody()));
    expect(paused.status).toBe(503);
    await expect(paused.json()).resolves.toMatchObject({
      code: 'hosted-controls-unverified',
    });
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.issue).not.toHaveBeenCalled();

    const uploadId = deterministicId<'data-upload'>('data-upload', storageKey);
    const completed = await POST(
      request({
        action: 'complete',
        workspaceSlug: 'fictional-owner-room',
        projectSlug: 'fictional-atlas',
        storageKey,
        uploadId,
      }),
    );
    expect(completed.status).toBe(200);
    expect(mocks.complete).toHaveBeenCalledOnce();
  });

  it('maps unavailable, pending, and expired completion without issuing a new grant', async () => {
    const uploadId = deterministicId<'data-upload'>('data-upload', storageKey);
    const completeBody = {
      action: 'complete',
      workspaceSlug: 'fictional-owner-room',
      projectSlug: 'fictional-atlas',
      storageKey,
      uploadId,
    };
    mocks.complete.mockResolvedValueOnce('unavailable');
    expect((await POST(request(completeBody))).status).toBe(404);
    mocks.complete.mockResolvedValueOnce('pending');
    expect((await POST(request(completeBody))).status).toBe(409);
    mocks.complete.mockResolvedValueOnce('removed');
    expect((await POST(request(completeBody))).status).toBe(410);
    expect(mocks.issue).not.toHaveBeenCalled();
  });
});
