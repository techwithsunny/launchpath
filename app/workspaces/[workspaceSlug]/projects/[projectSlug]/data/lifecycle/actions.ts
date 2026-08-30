'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateImportExportRepository } from '@/db/repositories/private-import-export-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { entityId } from '@/domain/contracts';
import { interimExportKinds } from '@/domain/import-export-lifecycle';
import { PrivateImportExportService } from '@/modules/data-migration/private-import-export-service';

export type ImportExportActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
  downloadReference?: string;
  safeFilename?: string;
}>;

const context = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
});
const simulateInput = context.extend({
  previewId: z.string().min(1).max(240),
});
const exportInput = context.extend({
  kind: z.enum(interimExportKinds),
});
const cleanupInput = context.extend({
  exportId: z.string().min(1).max(240),
  expectedVersion: z.coerce.number().int().positive(),
  outcome: z.enum(['revoked', 'deleted']),
});

function lifecyclePath(workspaceSlug: string, projectSlug: string) {
  return `/workspaces/${workspaceSlug}/projects/${projectSlug}/data/lifecycle`;
}

function failure(message: string): ImportExportActionState {
  return { status: 'error', message };
}

async function openProject(
  workspaceSlug: string,
  projectSlug: string,
  permission: 'data:edit' | 'data:publish' | 'data:delete',
) {
  const runtime = await openAuthorizedWorkspace(workspaceSlug, permission);
  if (runtime.state !== 'authenticated')
    return { runtime: null, project: null };
  const project = await new PostgresPrivateProjectRepository(
    runtime.database,
  ).findBySlug(runtime.workspace.id, projectSlug);
  if (project === null) {
    await runtime.close();
    return { runtime: null, project: null };
  }
  return { runtime, project };
}

function messageFor(reason: string): string {
  const messages: Record<string, string> = {
    'already-imported': 'This exact approval was already simulated.',
    'canonical-project': 'Canonical examples are read-only.',
    'cleanup-failed': 'Access is blocked; secure artifact cleanup will retry.',
    'invalid-evidence': 'The pinned evidence failed integrity checks.',
    'not-found': 'The scoped evidence is unavailable.',
    'preview-rejected': 'Only an explicitly approved preview can be simulated.',
    'preview-stale': 'The upload, mapping, or schema is no longer current.',
    'preview-superseded': 'A newer validation run superseded this preview.',
    'rate-limit': 'The fixed hourly export limit has been reached.',
    'storage-failed': 'The artifact could not be stored and was cleaned up.',
    'version-conflict': 'The lifecycle changed. Refresh and try again.',
  };
  return messages[reason] ?? 'The operation was rejected safely.';
}

export async function simulateImportAction(
  _previous: ImportExportActionState,
  formData: FormData,
): Promise<ImportExportActionState> {
  const parsed = simulateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failure('Choose an eligible approved preview.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:publish',
  );
  if (runtime === null || project === null)
    return failure('Simulated import is unavailable for this member.');
  try {
    const service = new PrivateImportExportService(
      new PostgresPrivateImportExportRepository(runtime.database),
    );
    const result = await service.simulateImport({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      previewId: entityId<'migration-preview'>(parsed.data.previewId),
      actorUserId: runtime.user.id,
    });
    if (!result.ok) return failure(messageFor(result.reason));
  } catch {
    return failure('Simulated import is temporarily unavailable.');
  } finally {
    await runtime.close();
  }
  revalidatePath(
    lifecyclePath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      'Deterministic simulated import recorded. No external system was called.',
  };
}

export async function createInterimExportAction(
  _previous: ImportExportActionState,
  formData: FormData,
): Promise<ImportExportActionState> {
  const parsed = exportInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failure('Choose an allowlisted export type.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:edit',
  );
  if (runtime === null || project === null)
    return failure('Interim export is unavailable for this member.');
  const configuration = readS3PrivateUploadConfiguration();
  if (configuration === null) {
    await runtime.close();
    return failure('Private artifact storage is not configured.');
  }
  try {
    const service = new PrivateImportExportService(
      new PostgresPrivateImportExportRepository(runtime.database),
      new S3CompatiblePrivateObjectStorage(configuration),
    );
    const result = await service.createExport({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      kind: parsed.data.kind,
    });
    if (!result.ok) return failure(messageFor(result.reason));
    if (!('downloadReference' in result))
      return failure('The export result was incomplete.');
    revalidatePath(
      lifecyclePath(parsed.data.workspaceSlug, parsed.data.projectSlug),
    );
    return {
      status: 'success',
      message: 'Bounded fictional evidence export generated for 15 minutes.',
      downloadReference: result.downloadReference,
      safeFilename: result.safeFilename,
    };
  } catch {
    return failure('Interim export is temporarily unavailable.');
  } finally {
    await runtime.close();
  }
}

export async function cleanupInterimExportAction(
  _previous: ImportExportActionState,
  formData: FormData,
): Promise<ImportExportActionState> {
  const parsed = cleanupInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return failure('The export lifecycle request is invalid.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:delete',
  );
  if (runtime === null || project === null)
    return failure(
      'Export lifecycle controls are unavailable for this member.',
    );
  const configuration = readS3PrivateUploadConfiguration();
  if (configuration === null) {
    await runtime.close();
    return failure('Private artifact storage is not configured.');
  }
  try {
    const service = new PrivateImportExportService(
      new PostgresPrivateImportExportRepository(runtime.database),
      new S3CompatiblePrivateObjectStorage(configuration),
    );
    const result = await service.cleanupExport({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      exportId: entityId<'interim-export'>(parsed.data.exportId),
      actorUserId: runtime.user.id,
      expectedVersion: parsed.data.expectedVersion,
      outcome: parsed.data.outcome,
    });
    if (!result.ok) return failure(messageFor(result.reason));
  } catch {
    return failure('Export cleanup is temporarily unavailable.');
  } finally {
    await runtime.close();
  }
  revalidatePath(
    lifecyclePath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      parsed.data.outcome === 'revoked'
        ? 'Download access revoked and artifact cleanup completed.'
        : 'Export deletion completed.',
  };
}
