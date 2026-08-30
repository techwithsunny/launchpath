import { createHash } from 'node:crypto';

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  findProject: vi.fn(),
  openWorkspace: vi.fn(),
  read: vi.fn(),
  readConfiguration: vi.fn(),
  resolveDownload: vi.fn(),
}));

vi.mock('@/adapters/storage/s3-private-upload-configuration', () => ({
  readS3PrivateUploadConfiguration: mocks.readConfiguration,
}));
vi.mock('@/adapters/storage/s3-private-object-storage', () => ({
  S3CompatiblePrivateObjectStorage: class {
    read = mocks.read;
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
vi.mock('@/db/repositories/private-import-export-repository', () => ({
  PostgresPrivateImportExportRepository: class {
    resolveDownload = mocks.resolveDownload;
  },
}));

import { POST } from '../../app/api/workspaces/[workspaceSlug]/projects/[projectSlug]/interim-exports/download/route';

const reference = `dl_${'a'.repeat(43)}`;
const bytes = new TextEncoder().encode(
  'notice,FICTIONAL DATA ONLY — FOR IMPLEMENTATION PLANNING.\r\n',
);
const checksum = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

function request(
  inputReference = reference,
  origin = 'https://launchpath.example',
) {
  const body = new FormData();
  body.set('downloadReference', inputReference);
  return new NextRequest(
    'https://launchpath.example/api/workspaces/fictional/projects/atlas/interim-exports/download',
    {
      method: 'POST',
      headers: { origin, 'sec-fetch-site': 'same-origin' },
      body,
    },
  );
}

const context = {
  params: Promise.resolve({
    workspaceSlug: 'fictional',
    projectSlug: 'atlas',
  }),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readConfiguration.mockReturnValue({});
  mocks.openWorkspace.mockResolvedValue({
    state: 'authenticated',
    database: {},
    workspace: { id: 'workspace-fictional' },
    close: mocks.close,
  });
  mocks.findProject.mockResolvedValue({ id: 'project-fictional' });
  mocks.resolveDownload.mockResolvedValue({
    exportId: 'export-fictional',
    storageKey: `exp_${'b'.repeat(32)}`,
    safeFilename: 'launchpath-fictional-data-evidence-20260830T160000Z.csv',
    byteCount: bytes.byteLength,
    checksum,
  });
  mocks.read.mockResolvedValue({
    key: `exp_${'b'.repeat(32)}`,
    bytes,
    byteSize: bytes.byteLength,
    contentType: 'text/csv',
  });
});

describe('interim export download route', () => {
  it('requires same-origin POST and a current scoped member', async () => {
    const crossOrigin = await POST(
      request(reference, 'https://attacker.invalid'),
      context,
    );
    expect(crossOrigin.status).toBe(403);
    expect(mocks.openWorkspace).not.toHaveBeenCalled();

    mocks.openWorkspace.mockResolvedValueOnce({ state: 'forbidden' });
    const forbidden = await POST(request(), context);
    expect(forbidden.status).toBe(404);
    expect(mocks.resolveDownload).not.toHaveBeenCalled();
  });

  it('returns a verified bounded attachment with no-store headers', async () => {
    const response = await POST(request(), context);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('pragma')).toBe('no-cache');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="launchpath-fictional-data-evidence-20260830T160000Z.csv"',
    );
    expect(await response.text()).toContain('FICTIONAL DATA ONLY');
    expect(mocks.resolveDownload).toHaveBeenCalledWith(
      'workspace-fictional',
      'project-fictional',
      reference,
      expect.any(Date),
    );
    expect(mocks.close).toHaveBeenCalledOnce();
  });

  it('fails closed on expired refs, checksum mismatch, or oversized metadata', async () => {
    mocks.resolveDownload.mockResolvedValueOnce(null);
    expect((await POST(request(), context)).status).toBe(404);

    mocks.read.mockResolvedValueOnce({
      key: `exp_${'b'.repeat(32)}`,
      bytes,
      byteSize: bytes.byteLength,
      contentType: 'application/octet-stream',
    });
    expect((await POST(request(), context)).status).toBe(404);

    mocks.read.mockResolvedValueOnce({
      key: `exp_${'b'.repeat(32)}`,
      bytes,
      byteSize: bytes.byteLength + 1,
      contentType: 'text/csv',
    });
    expect((await POST(request(), context)).status).toBe(404);

    const mismatchedBytes = new TextEncoder().encode('x'.repeat(bytes.length));
    mocks.read.mockResolvedValueOnce({
      key: `exp_${'b'.repeat(32)}`,
      bytes: mismatchedBytes,
      byteSize: mismatchedBytes.byteLength,
      contentType: 'text/csv',
    });
    expect((await POST(request(), context)).status).toBe(404);
  });
});
