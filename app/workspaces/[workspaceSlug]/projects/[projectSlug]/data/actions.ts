'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateUploadRepository } from '@/db/repositories/private-upload-repository';
import { PrivateUploadService } from '@/modules/data-migration/private-upload-service';

export type DeleteUploadState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

const schema = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
  uploadId: z.string().min(1),
  expectedVersion: z.coerce.number().int().positive(),
});

export async function deletePrivateUploadAction(
  _previous: DeleteUploadState,
  formData: FormData,
): Promise<DeleteUploadState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Refresh the upload list and try again.',
    };
  const configuration = readS3PrivateUploadConfiguration();
  if (configuration === null)
    return {
      status: 'error',
      message: 'Private upload storage is unavailable.',
    };
  const runtime = await openAuthorizedWorkspace(
    parsed.data.workspaceSlug,
    'data:delete',
  );
  if (runtime.state !== 'authenticated')
    return { status: 'error', message: 'This upload is unavailable.' };
  try {
    const projects = new PostgresPrivateProjectRepository(runtime.database);
    const project = await projects.findBySlug(
      runtime.workspace.id,
      parsed.data.projectSlug,
    );
    if (project === null)
      return { status: 'error', message: 'This upload is unavailable.' };
    const repository = new PostgresPrivateUploadRepository(runtime.database);
    const uploads = await repository.list(runtime.workspace.id, project.id);
    const upload = uploads.find((item) => item.id === parsed.data.uploadId);
    if (upload === undefined)
      return { status: 'error', message: 'This upload is unavailable.' };
    const service = new PrivateUploadService(
      repository,
      new S3CompatiblePrivateObjectStorage(configuration),
      configuration.csvLimits,
    );
    const result = await service.deleteUpload(
      upload,
      runtime.user.id,
      parsed.data.expectedVersion,
      new Date(),
    );
    if (!['deleted', 'scheduled'].includes(result))
      return {
        status: 'error',
        message:
          result === 'version-conflict'
            ? 'This upload changed. Refresh before deleting it.'
            : 'Removal needs a retry; the object remains inaccessible.',
      };
  } finally {
    await runtime.close();
  }
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/data`,
  );
  return {
    status: 'success',
    message:
      'Content access is revoked. Deletion is complete or queued for its final post-grant check.',
  };
}
