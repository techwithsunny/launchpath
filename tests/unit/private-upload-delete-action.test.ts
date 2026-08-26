import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  deleteUpload: vi.fn(),
  findProject: vi.fn(),
  listUploads: vi.fn(),
  openWorkspace: vi.fn(),
  readConfiguration: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/adapters/storage/s3-private-upload-configuration', () => ({
  readS3PrivateUploadConfiguration: mocks.readConfiguration,
}));
vi.mock('@/adapters/storage/s3-private-object-storage', () => ({
  S3CompatiblePrivateObjectStorage: class {},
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
    list = mocks.listUploads;
  },
}));
vi.mock('@/modules/data-migration/private-upload-service', () => ({
  PrivateUploadService: class {
    deleteUpload = mocks.deleteUpload;
  },
}));

import { deletePrivateUploadAction } from '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/data/actions';

beforeEach(() => {
  mocks.readConfiguration.mockReturnValue({
    credentials: {
      accessKeyId: 'synthetic-access-key',
      secretAccessKey: 'synthetic-secret-key',
    },
    bucket: 'launchpath-synthetic-private',
    region: 'us-east-1',
    forcePathStyle: false,
    lifecycleDays: 1,
    controlEvidenceId: undefined,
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
  });
  mocks.openWorkspace.mockResolvedValue({
    state: 'authenticated',
    database: {},
    workspace: { id: 'workspace_synthetic' },
    user: { id: 'user_synthetic' },
    close: mocks.close,
  });
  mocks.findProject.mockResolvedValue({ id: 'project_synthetic' });
  mocks.listUploads.mockResolvedValue([{ id: 'upload_synthetic', version: 3 }]);
  mocks.deleteUpload.mockResolvedValue('scheduled');
});

describe('private upload delete action', () => {
  it('keeps deletion available when hosted-control evidence is removed', async () => {
    const form = new FormData();
    form.set('workspaceSlug', 'fictional-owner-room');
    form.set('projectSlug', 'fictional-project');
    form.set('uploadId', 'upload_synthetic');
    form.set('expectedVersion', '3');

    await expect(
      deletePrivateUploadAction({ status: 'idle' }, form),
    ).resolves.toMatchObject({ status: 'success' });
    expect(mocks.deleteUpload).toHaveBeenCalledOnce();
    expect(mocks.close).toHaveBeenCalledOnce();
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      '/workspaces/fictional-owner-room/projects/fictional-project/data',
    );
  });
});
