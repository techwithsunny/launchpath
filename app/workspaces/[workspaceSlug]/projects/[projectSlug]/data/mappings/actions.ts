'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateMappingRepository } from '@/db/repositories/private-mapping-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import {
  correlationId,
  entityId,
  isoTimestamp,
  type EntityId,
} from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import type { MappingRule } from '@/domain/mapping-engine';
import {
  previewVersionedMapping,
  targetObjectKeys,
  type TargetFieldDefinition,
} from '@/domain/versioned-mapping';
import type { PrivateMappingPreviewState } from '@/modules/data-migration/private-mapping-repository';
import { readBoundedPreviewObject } from '@/modules/data-migration/private-mapping-preview';

export type MappingActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
  preview?: PrivateMappingPreviewState;
}>;

const context = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
});

const fieldTypes = [
  'boolean',
  'date',
  'decimal',
  'email',
  'reference',
  'text',
] as const;

function error(message: string): MappingActionState {
  return { status: 'error', message };
}

function messageFor(reason: string): string {
  const messages: Readonly<Record<string, string>> = {
    'canonical-project': 'Canonical public evidence is read-only.',
    'inaccessible-reference':
      'A referenced target schema is not published in this project.',
    'invalid-rule': 'Check the transform configuration and try again.',
    'invalid-state': 'Published versions are immutable. Clone a new draft.',
    'missing-field':
      'A target or source field is missing from the pinned versions.',
    'not-found': 'This record is unavailable in the selected workspace.',
    'preview-stale':
      'The upload or mapping changed during preview. Refresh and try again.',
    'upload-unavailable':
      'The exact upload is expired, removed, or no longer accessible.',
    'validation-error': 'Complete the required fields before publishing.',
    'version-conflict': 'This draft changed. Refresh before trying again.',
  };
  return messages[reason] ?? 'The change could not be saved.';
}

async function openProject(
  workspaceSlug: string,
  projectSlug: string,
  permission: 'data:edit' | 'data:publish',
) {
  const runtime = await openAuthorizedWorkspace(workspaceSlug, permission);
  if (runtime.state !== 'authenticated')
    return { runtime: null, project: null };
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const project = await projects.findBySlug(runtime.workspace.id, projectSlug);
  if (project === null) {
    await runtime.close();
    return { runtime: null, project: null };
  }
  return { runtime, project };
}

function eventContext(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
  operation: string,
) {
  const occurredAt = isoTimestamp(new Date().toISOString());
  const key = `${workspaceId}:${projectId}:${operation}:${occurredAt}`;
  return {
    workspaceId: entityId<'workspace'>(workspaceId),
    projectId: entityId<'implementation-project'>(projectId),
    actorUserId: entityId<'user'>(actorUserId),
    auditEventId: deterministicId<'audit-event'>('audit-event', `${key}:audit`),
    correlationId: correlationId(`mapping:${key}`),
    occurredAt,
  };
}

function mappingPath(workspaceSlug: string, projectSlug: string) {
  return `/workspaces/${workspaceSlug}/projects/${projectSlug}/data/mappings`;
}

const createSchemaInput = context.extend({
  key: z.enum(targetObjectKeys),
  name: z.string().trim().min(2).max(160),
  projectVersion: z.coerce.number().int().positive(),
});

export async function createSchemaAction(
  _previous: MappingActionState,
  formData: FormData,
): Promise<MappingActionState> {
  const parsed = createSchemaInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Choose a target object and name.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:edit',
  );
  if (runtime === null || project === null)
    return error('Mapping authoring is unavailable.');
  const repository = new PostgresPrivateMappingRepository(runtime.database);
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    `schema:create:${parsed.data.key}`,
  );
  let result;
  try {
    result = await repository.createSchemaDraft({
      ...event,
      schemaId: deterministicId<'target-object'>(
        'target-object',
        `${event.projectId}:${parsed.data.key}:${event.occurredAt}`,
      ),
      key: parsed.data.key,
      name: parsed.data.name,
      expectedProjectVersion: parsed.data.projectVersion,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok) return error(messageFor(result.reason));
  revalidatePath(
    mappingPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return { status: 'success', message: 'Target schema draft created.' };
}

function parseFields(value: string): readonly TargetFieldDefinition[] | null {
  try {
    const parsed = z
      .array(
        z.object({
          key: z.string().max(80),
          label: z.string().max(160),
          dataType: z.enum(fieldTypes),
          required: z.boolean(),
          referenceObjectKey: z.enum(targetObjectKeys).nullable(),
          validationPolicy: z
            .object({
              version: z.literal(1),
              unique: z.boolean(),
              relationshipRequiredField: z.string().max(80).nullable(),
              notEqualField: z.string().max(80).nullable(),
            })
            .optional(),
        }),
      )
      .max(100)
      .safeParse(JSON.parse(value));
    return parsed.success
      ? (parsed.data as readonly TargetFieldDefinition[])
      : null;
  } catch {
    return null;
  }
}

const schemaMutationInput = context.extend({
  schemaId: z.string().min(1),
  expectedVersion: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(160).optional(),
  fields: z.string().max(80_000).optional(),
  intent: z.enum(['save', 'publish', 'clone']),
});

export async function mutateSchemaAction(
  _previous: MappingActionState,
  formData: FormData,
): Promise<MappingActionState> {
  const parsed = schemaMutationInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Check the target schema fields.');
  const permission =
    parsed.data.intent === 'publish' ? 'data:publish' : 'data:edit';
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    permission,
  );
  if (runtime === null || project === null)
    return error('Mapping authoring is unavailable.');
  const repository = new PostgresPrivateMappingRepository(runtime.database);
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    `schema:${parsed.data.intent}:${parsed.data.schemaId}`,
  );
  let result;
  try {
    if (parsed.data.intent === 'save') {
      const fields = parseFields(parsed.data.fields ?? '');
      if (fields === null || parsed.data.name === undefined)
        return error('Review the highlighted target fields before saving.');
      result = await repository.saveSchemaDraft({
        ...event,
        schemaId: entityId<'target-object'>(parsed.data.schemaId),
        expectedVersion: parsed.data.expectedVersion,
        name: parsed.data.name,
        fields,
      });
    } else if (parsed.data.intent === 'publish') {
      result = await repository.publishSchema({
        ...event,
        schemaId: entityId<'target-object'>(parsed.data.schemaId),
        expectedVersion: parsed.data.expectedVersion,
      });
    } else {
      result = await repository.cloneSchema({
        ...event,
        sourceSchemaId: entityId<'target-object'>(parsed.data.schemaId),
        schemaId: deterministicId<'target-object'>(
          'target-object',
          `${parsed.data.schemaId}:clone:${event.occurredAt}`,
        ),
      });
    }
  } finally {
    await runtime.close();
  }
  if (!result.ok) return error(messageFor(result.reason));
  revalidatePath(
    mappingPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      parsed.data.intent === 'publish'
        ? 'Target schema version published.'
        : parsed.data.intent === 'clone'
          ? 'A new editable target schema version is ready.'
          : 'Target schema draft saved.',
  };
}

const createMappingInput = context.extend({
  name: z.string().trim().min(2).max(160),
  schemaId: z.string().min(1),
  uploadId: z.string().min(1),
});

export async function createMappingAction(
  _previous: MappingActionState,
  formData: FormData,
): Promise<MappingActionState> {
  const parsed = createMappingInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return error('Choose an active upload and published target schema.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'data:edit',
  );
  if (runtime === null || project === null)
    return error('Mapping authoring is unavailable.');
  const repository = new PostgresPrivateMappingRepository(runtime.database);
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    `mapping:create:${parsed.data.schemaId}:${parsed.data.uploadId}`,
  );
  let result;
  try {
    result = await repository.createMappingDraft({
      ...event,
      mappingSetId: deterministicId<'mapping-set'>(
        'mapping-set',
        `${parsed.data.schemaId}:${parsed.data.uploadId}:${event.occurredAt}`,
      ),
      name: parsed.data.name,
      targetObjectId: entityId<'target-object'>(parsed.data.schemaId),
      dataUploadId: entityId<'data-upload'>(parsed.data.uploadId),
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok) return error(messageFor(result.reason));
  revalidatePath(
    mappingPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return { status: 'success', message: 'Upload-pinned mapping draft created.' };
}

const ruleKinds = [
  'copy',
  'rename',
  'fixed',
  'date',
  'enum',
  'concatenate',
  'split',
  'trim',
  'case',
  'lookup',
] as const;

const mappingMutationInput = context.extend({
  mappingSetId: z.string().min(1),
  expectedVersion: z.coerce.number().int().positive(),
  targetFieldKey: z.string().trim().min(1).max(100).optional(),
  kind: z.enum(ruleKinds).optional(),
  configuration: z.string().max(30_000).optional(),
  intent: z.enum(['save-rule', 'remove-rule', 'publish', 'clone', 'preview']),
});

async function readPinnedSource(
  repository: PostgresPrivateMappingRepository,
  workspaceId: EntityId<'workspace'>,
  projectId: EntityId<'implementation-project'>,
  mappingSetId: EntityId<'mapping-set'>,
  expectedVersion: number,
) {
  const source = await repository.loadPreviewSource(
    workspaceId,
    projectId,
    mappingSetId,
    expectedVersion,
  );
  const configuration = readS3PrivateUploadConfiguration();
  if (source === null || configuration === null)
    return { ok: false as const, reason: 'upload-unavailable' as const };
  const storage = new S3CompatiblePrivateObjectStorage(configuration);
  const prepared = await readBoundedPreviewObject({
    storageKey: source.storageKey,
    expectedChecksum: source.uploadChecksum,
    maxBytes: configuration.csvLimits.maxBytes,
    maxCellCharacters: configuration.csvLimits.maxCellCharacters,
    read: (storageKey, maxBytes) => storage.read(storageKey, maxBytes),
  });
  return prepared.ok
    ? { ok: true as const, source, sample: prepared.sample }
    : prepared;
}

export async function mutateMappingAction(
  _previous: MappingActionState,
  formData: FormData,
): Promise<MappingActionState> {
  const parsed = mappingMutationInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Check the mapping fields and try again.');
  const permission =
    parsed.data.intent === 'publish' ? 'data:publish' : 'data:edit';
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    permission,
  );
  if (runtime === null || project === null)
    return error('Mapping authoring is unavailable.');
  const repository = new PostgresPrivateMappingRepository(runtime.database);
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    `mapping:${parsed.data.intent}:${parsed.data.mappingSetId}`,
  );
  let result;
  try {
    if (parsed.data.intent === 'save-rule') {
      if (
        parsed.data.targetFieldKey === undefined ||
        parsed.data.kind === undefined ||
        parsed.data.configuration === undefined
      )
        return error('Choose a target, transform, and configuration.');
      let configuration: unknown;
      try {
        configuration = JSON.parse(parsed.data.configuration);
      } catch {
        return error('Transform configuration must be valid JSON.');
      }
      result = await repository.saveMappingRule({
        ...event,
        mappingSetId: entityId<'mapping-set'>(parsed.data.mappingSetId),
        mappingRuleId: deterministicId<'mapping-rule'>(
          'mapping-rule',
          `${parsed.data.mappingSetId}:${parsed.data.targetFieldKey}`,
        ),
        expectedVersion: parsed.data.expectedVersion,
        targetFieldKey: parsed.data.targetFieldKey,
        kind: parsed.data.kind as MappingRule['kind'],
        configuration,
      });
    } else if (parsed.data.intent === 'remove-rule') {
      if (parsed.data.targetFieldKey === undefined)
        return error('Choose an optional mapping rule to remove.');
      result = await repository.removeMappingRule({
        ...event,
        mappingSetId: entityId<'mapping-set'>(parsed.data.mappingSetId),
        expectedVersion: parsed.data.expectedVersion,
        targetFieldKey: parsed.data.targetFieldKey,
      });
    } else if (parsed.data.intent === 'clone') {
      result = await repository.cloneMapping({
        ...event,
        sourceMappingSetId: entityId<'mapping-set'>(parsed.data.mappingSetId),
        mappingSetId: deterministicId<'mapping-set'>(
          'mapping-set',
          `${parsed.data.mappingSetId}:clone:${event.occurredAt}`,
        ),
      });
    } else {
      const prepared = await readPinnedSource(
        repository,
        runtime.workspace.id,
        project.id,
        entityId<'mapping-set'>(parsed.data.mappingSetId),
        parsed.data.expectedVersion,
      );
      if (!prepared.ok) {
        if (prepared.reason === 'storage-unavailable')
          return error(
            'Private upload storage is temporarily unavailable. Try again.',
          );
        return error('The exact upload content is no longer accessible.');
      }
      if (parsed.data.intent === 'publish') {
        result = await repository.publishMapping({
          ...event,
          mappingSetId: entityId<'mapping-set'>(parsed.data.mappingSetId),
          expectedVersion: parsed.data.expectedVersion,
          sourceFields: prepared.sample.fields,
        });
      } else {
        const preview = previewVersionedMapping({
          mappingSetId: prepared.source.mapping.id,
          objectKey: prepared.source.mapping.targetObjectKey,
          pins: {
            uploadChecksum: prepared.source.uploadChecksum,
            targetSchemaVersion: prepared.source.mapping.targetSchemaVersion,
            mappingVersion: prepared.source.mapping.versionNumber,
            mappingRecordVersion: prepared.source.mapping.version,
            transformPolicyVersion: 1,
          },
          rules: prepared.source.mapping.rules,
          rows: prepared.sample.rows,
          limit: 20,
        });
        if (!preview.ok) return error(preview.error.message);
        const current = await repository.revalidatePreviewSource(
          runtime.workspace.id,
          project.id,
          prepared.source,
        );
        if (!current) return error(messageFor('preview-stale'));
        return {
          status: 'success',
          message: `Previewed ${preview.value.rows.length} bounded synthetic rows.`,
          preview: {
            mappingSetId: prepared.source.mapping.id,
            rows: preview.value.rows,
            ...preview.value.pins,
          },
        };
      }
    }
  } finally {
    await runtime.close();
  }
  if (!result.ok) return error(messageFor(result.reason));
  revalidatePath(
    mappingPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      parsed.data.intent === 'publish'
        ? 'Mapping version published with exact source lineage.'
        : parsed.data.intent === 'remove-rule'
          ? 'Optional transform removed from the saved draft.'
          : parsed.data.intent === 'clone'
            ? 'A new editable mapping version is ready.'
            : 'Deterministic transform saved.',
  };
}
