'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateValidationRepository } from '@/db/repositories/private-validation-repository';
import { correlationId, entityId, isoTimestamp } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import {
  parseIntentionalSkipInput,
  privateValidationLimitsForCsv,
} from '@/domain/private-validation';
import { preparePrivateValidationRun } from '@/modules/data-migration/private-validation-service';

export type ValidationActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

const context = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
});

const runInput = context.extend({
  mappingSetId: z.string().min(1).max(240),
  mappingRecordVersion: z.coerce.number().int().positive(),
  skippedRows: z.string().trim().max(8_000).optional(),
  skipReason: z.string().trim().max(240).optional(),
});

const decisionInput = context.extend({
  previewId: z.string().min(1).max(240),
  outcome: z.enum(['approved', 'rejected']),
  statement: z.string().trim().min(12).max(1_000),
});

function error(message: string): ValidationActionState {
  return { status: 'error', message };
}

function validationPath(workspaceSlug: string, projectSlug: string) {
  return `/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`;
}

async function openProject(
  workspaceSlug: string,
  projectSlug: string,
  permission: 'data:edit' | 'data:publish',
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

export async function runValidationAction(
  _previous: ValidationActionState,
  formData: FormData,
): Promise<ValidationActionState> {
  const parsed = runInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Choose a published mapping version.');
  const skips = parseIntentionalSkipInput(
    parsed.data.skippedRows,
    parsed.data.skipReason,
  );
  if (!skips.ok)
    return error(
      'Intentional skips need unique comma-separated row numbers and one reason.',
    );
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:edit',
  );
  if (runtime === null || project === null)
    return error('Private validation is unavailable.');
  const configuration = readS3PrivateUploadConfiguration();
  if (configuration === null) {
    await runtime.close();
    return error('Private upload storage is not configured.');
  }
  const repository = new PostgresPrivateValidationRepository(runtime.database);
  const limits = privateValidationLimitsForCsv(configuration.csvLimits);
  try {
    const source = await repository.loadRunSource(
      runtime.workspace.id,
      project.id,
      entityId<'mapping-set'>(parsed.data.mappingSetId),
      parsed.data.mappingRecordVersion,
      limits,
    );
    if (source === null)
      return error(
        'The exact published mapping or upload is stale or inaccessible.',
      );
    const storage = new S3CompatiblePrivateObjectStorage(configuration);
    const prepared = await preparePrivateValidationRun({
      source,
      intentionallySkipped: skips.value,
      actorUserId: runtime.user.id,
      read: (storageKey, maxBytes) => storage.read(storageKey, maxBytes),
    });
    if (!prepared.ok) return error(prepared.message);
    const nonce = randomUUID();
    const validationRunId = deterministicId<'validation-run'>(
      'validation-run',
      `${project.id}:${source.mapping.id}:${prepared.value.completedAt}:${nonce}`,
    );
    const previewId = deterministicId<'migration-preview'>(
      'migration-preview',
      `${validationRunId}:preview`,
    );
    const result = await repository.persistRun({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        `${validationRunId}:audit`,
      ),
      correlationId: correlationId(`validation-run:${validationRunId}`),
      occurredAt: prepared.value.completedAt,
      validationRunId,
      migrationPreviewId: previewId,
      ...prepared.value,
    });
    if (!result.ok)
      return error(
        result.reason === 'source-unavailable'
          ? 'The source changed while the run was executing. No evidence was saved.'
          : 'The immutable validation run could not be recorded.',
      );
  } finally {
    await runtime.close();
  }
  revalidatePath(
    validationPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message: 'Immutable validation and reconciliation evidence recorded.',
  };
}

export async function decideValidationPreviewAction(
  _previous: ValidationActionState,
  formData: FormData,
): Promise<ValidationActionState> {
  const parsed = decisionInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return error(
      'Add an explicit decision statement of at least 12 characters.',
    );
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:publish',
  );
  if (runtime === null || project === null)
    return error('Preview approval is unavailable for this role.');
  const repository = new PostgresPrivateValidationRepository(runtime.database);
  const occurredAt = isoTimestamp(new Date().toISOString());
  const decisionId = deterministicId<'migration-preview-decision'>(
    'migration-preview-decision',
    `${parsed.data.previewId}:${occurredAt}:${randomUUID()}`,
  );
  let result;
  try {
    result = await repository.decidePreview({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        `${decisionId}:audit`,
      ),
      correlationId: correlationId(`preview-decision:${decisionId}`),
      occurredAt,
      decisionId,
      previewId: entityId<'migration-preview'>(parsed.data.previewId),
      outcome: parsed.data.outcome,
      statement: parsed.data.statement,
      actorRole: runtime.workspace.role,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok) {
    const messages: Record<string, string> = {
      'already-decided': 'This immutable preview already has a decision.',
      'blocking-issues': 'Resolve blocking issues in a new mapping and rerun.',
      'preview-stale': 'The exact preview is stale. Create a new run.',
      'source-unavailable': 'The pinned upload is expired or inaccessible.',
    };
    return error(
      messages[result.reason] ?? 'The preview could not be decided.',
    );
  }
  revalidatePath(
    validationPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      parsed.data.outcome === 'approved'
        ? 'Exact preview approved for later simulated import. Nothing was imported.'
        : 'Exact preview rejected. Nothing was imported.',
  };
}
