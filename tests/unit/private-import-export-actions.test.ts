import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  cleanupExport: vi.fn(),
  close: vi.fn(),
  createExport: vi.fn(),
  findProject: vi.fn(),
  openWorkspace: vi.fn(),
  readConfiguration: vi.fn(),
  revalidatePath: vi.fn(),
  simulateImport: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/adapters/workspaces/authorized-runtime', () => ({
  openAuthorizedWorkspace: mocks.openWorkspace,
}));
vi.mock('@/adapters/storage/s3-private-upload-configuration', () => ({
  readS3PrivateUploadConfiguration: mocks.readConfiguration,
}));
vi.mock('@/adapters/storage/s3-private-object-storage', () => ({
  S3CompatiblePrivateObjectStorage: class {},
}));
vi.mock('@/db/repositories/private-project-repository', () => ({
  PostgresPrivateProjectRepository: class {
    findBySlug = mocks.findProject;
  },
}));
vi.mock('@/db/repositories/private-import-export-repository', () => ({
  PostgresPrivateImportExportRepository: class {},
}));
vi.mock('@/modules/data-migration/private-import-export-service', () => ({
  PrivateImportExportService: class {
    simulateImport = mocks.simulateImport;
    createExport = mocks.createExport;
    cleanupExport = mocks.cleanupExport;
  },
}));

import {
  cleanupInterimExportAction,
  createInterimExportAction,
  simulateImportAction,
} from '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/data/lifecycle/actions';

function form(values: Readonly<Record<string, string>>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    workspaceSlug: 'fictional-workspace',
    projectSlug: 'fictional-project',
    ...values,
  }))
    data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readConfiguration.mockReturnValue({});
  mocks.openWorkspace.mockResolvedValue({
    state: 'authenticated',
    database: {},
    workspace: { id: 'workspace-fictional' },
    user: { id: 'user-fictional' },
    close: mocks.close,
  });
  mocks.findProject.mockResolvedValue({ id: 'project-fictional' });
  mocks.simulateImport.mockResolvedValue({ ok: true });
  mocks.createExport.mockResolvedValue({
    ok: true,
    downloadReference: `dl_${'a'.repeat(43)}`,
    safeFilename: 'launchpath-fictional-data-evidence-20260830T160000Z.csv',
  });
  mocks.cleanupExport.mockResolvedValue({ ok: true });
});

describe('private import/export actions', () => {
  it('requires publishing permission before opening exact simulated import', async () => {
    mocks.openWorkspace.mockResolvedValueOnce({ state: 'forbidden' });
    await expect(
      simulateImportAction(
        { status: 'idle' },
        form({ previewId: 'approved-preview' }),
      ),
    ).resolves.toEqual({
      status: 'error',
      message: 'Simulated import is unavailable for this member.',
    });
    expect(mocks.openWorkspace).toHaveBeenCalledWith(
      'fictional-workspace',
      'data:publish',
    );
    expect(mocks.simulateImport).not.toHaveBeenCalled();
  });

  it('returns a short-lived raw reference only to the successful caller', async () => {
    const state = await createInterimExportAction(
      { status: 'idle' },
      form({ kind: 'data-evidence' }),
    );
    expect(mocks.openWorkspace).toHaveBeenCalledWith(
      'fictional-workspace',
      'data:edit',
    );
    expect(state).toEqual({
      status: 'success',
      message: 'Bounded fictional evidence export generated for 15 minutes.',
      downloadReference: `dl_${'a'.repeat(43)}`,
      safeFilename: 'launchpath-fictional-data-evidence-20260830T160000Z.csv',
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      '/workspaces/fictional-workspace/projects/fictional-project/data/lifecycle',
    );
  });

  it('fails closed on stale evidence and requires deletion permission for cleanup', async () => {
    mocks.simulateImport.mockResolvedValueOnce({
      ok: false,
      reason: 'preview-superseded',
    });
    await expect(
      simulateImportAction(
        { status: 'idle' },
        form({ previewId: 'superseded-preview' }),
      ),
    ).resolves.toEqual({
      status: 'error',
      message: 'A newer validation run superseded this preview.',
    });

    await cleanupInterimExportAction(
      { status: 'idle' },
      form({
        exportId: 'fictional-export',
        expectedVersion: '1',
        outcome: 'revoked',
      }),
    );
    expect(mocks.openWorkspace).toHaveBeenLastCalledWith(
      'fictional-workspace',
      'data:delete',
    );
    expect(mocks.cleanupExport).toHaveBeenCalledWith(
      expect.objectContaining({
        exportId: 'fictional-export',
        outcome: 'revoked',
      }),
    );
  });
});
