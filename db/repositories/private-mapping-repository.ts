import { and, asc, desc, eq, gt, isNotNull, max, ne, sql } from 'drizzle-orm';

import {
  entityId,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import type { MappingRule } from '../../domain/mapping-engine';
import {
  DEFAULT_TARGET_FIELD_VALIDATION_POLICY,
  parseMappingRule,
  normalizeTargetFieldValidationPolicy,
  targetObjectKeys,
  validateMappingPublication,
  validateTargetSchemaDraft,
  type TargetFieldDefinition,
  type TargetObjectKey,
  type VersionedRule,
} from '../../domain/versioned-mapping';
import type {
  MappingMutationResult,
  PrivateMappingRepository,
  PrivateMappingPreviewPins,
  PrivateMappingSet,
  PrivateMappingWorkspace,
  PrivateTargetSchema,
} from '../../modules/data-migration/private-mapping-repository';
import { previewSourcePinsAreCurrent } from '../../modules/data-migration/private-mapping-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  dataUploads,
  implementationProjects,
  mappingRules,
  mappingSets,
  targetFields,
  targetObjects,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];
type QueryExecutor = Pick<LaunchPathDatabase, 'select'>;

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

function ruleConfiguration(
  rule: MappingRule,
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(rule).filter(([key]) => key !== 'kind'),
  );
}

function fieldDefinition(
  row: typeof targetFields.$inferSelect,
): TargetFieldDefinition {
  const validationPolicy = normalizeTargetFieldValidationPolicy(
    row.validationPolicy,
  );
  return {
    key: row.key,
    label: row.label,
    dataType: row.dataType,
    required: row.required,
    referenceObjectKey: row.referenceObjectKey as TargetObjectKey | null,
    validationPolicy: validationPolicy ?? {
      version: 1,
      unique: false,
      relationshipRequiredField: null,
      notEqualField: null,
    },
  };
}

function versionedRule(
  row: typeof mappingRules.$inferSelect,
  version: number,
): VersionedRule | null {
  const parsed = parseMappingRule(
    row.ruleKind as MappingRule['kind'],
    row.configuration,
  );
  return parsed.ok
    ? {
        id: row.id,
        targetFieldKey: row.targetFieldKey,
        version,
        rule: parsed.value,
      }
    : null;
}

function previewPins(
  input: Readonly<{
    mapping: typeof mappingSets.$inferSelect;
    target: typeof targetObjects.$inferSelect;
    upload: typeof dataUploads.$inferSelect;
  }>,
): PrivateMappingPreviewPins | null {
  if (
    input.mapping.dataUploadId === null ||
    input.mapping.uploadChecksum === null ||
    input.upload.storageKey === null ||
    input.upload.checksum === null
  )
    return null;
  return {
    uploadId: entityId<'data-upload'>(input.upload.id),
    uploadStatus: input.upload.status,
    uploadVersion: input.upload.version,
    uploadExpiresAt: input.upload.expiresAt.toISOString(),
    storageKey: input.upload.storageKey,
    uploadChecksum: input.upload.checksum,
    mappingSetId: entityId<'mapping-set'>(input.mapping.id),
    mappingStatus: input.mapping.status,
    mappingVersion: input.mapping.versionNumber,
    mappingRecordVersion: input.mapping.version,
    targetObjectId: entityId<'target-object'>(input.target.id),
    targetSchemaStatus: input.target.status,
    targetSchemaVersion: input.target.versionNumber,
    targetSchemaRecordVersion: input.target.version,
  };
}

async function privateProject(
  transaction: Transaction,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
  forUpdate = false,
) {
  const query = transaction
    .select({
      id: implementationProjects.id,
      name: implementationProjects.name,
      version: implementationProjects.version,
      isCanonicalSeed: implementationProjects.isCanonicalSeed,
    })
    .from(implementationProjects)
    .where(
      and(
        eq(implementationProjects.workspaceId, workspaceId),
        eq(implementationProjects.id, projectId),
      ),
    );
  const rows = forUpdate
    ? await query.for('update').limit(1)
    : await query.limit(1);
  return rows[0];
}

async function addAudit(
  transaction: Transaction,
  input: Readonly<{
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    actorUserId: EntityId<'user'>;
    auditEventId: EntityId<'audit-event'>;
    correlationId: string;
    occurredAt: string;
    action: string;
    entityType: 'target-schema' | 'mapping-set';
    entityId: string;
    status: string;
    versionNumber: number;
  }>,
) {
  await confirmMember(
    transaction,
    input.workspaceId,
    input.actorUserId,
    input.action,
  );
  await transaction.insert(auditEvents).values({
    id: input.auditEventId,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    actorId: input.actorUserId,
    actorKind: 'authenticated-member',
    occurredAt: new Date(input.occurredAt),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    correlationId: input.correlationId,
    source: 'application',
    afterSummary: {
      status: input.status,
      version: input.versionNumber,
    },
  });
}

async function accessibleReferenceKeys(
  transaction: QueryExecutor,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
) {
  const rows = await transaction
    .select({ key: targetObjects.key })
    .from(targetObjects)
    .where(
      and(
        eq(targetObjects.workspaceId, workspaceId),
        eq(targetObjects.projectId, projectId),
        eq(targetObjects.status, 'published'),
      ),
    );
  return rows.map((row) => row.key);
}

async function schemaFields(
  transaction: QueryExecutor,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
  targetObjectId: string,
) {
  return transaction
    .select()
    .from(targetFields)
    .where(
      and(
        eq(targetFields.workspaceId, workspaceId),
        eq(targetFields.projectId, projectId),
        eq(targetFields.targetObjectId, targetObjectId),
      ),
    )
    .orderBy(asc(targetFields.sortOrder));
}

async function rulesForMapping(
  transaction: QueryExecutor,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
  mappingSetId: string,
  mappingVersion: number,
) {
  const rows = await transaction
    .select()
    .from(mappingRules)
    .where(
      and(
        eq(mappingRules.workspaceId, workspaceId),
        eq(mappingRules.projectId, projectId),
        eq(mappingRules.mappingSetId, mappingSetId),
      ),
    )
    .orderBy(asc(mappingRules.sortOrder));
  return rows.map((row) => versionedRule(row, mappingVersion));
}

export class PostgresPrivateMappingRepository implements PrivateMappingRepository {
  constructor(
    private readonly database: LaunchPathDatabase,
    private readonly hooks: Readonly<{
      afterPreviewSourceLocked?: () => Promise<void>;
    }> = {},
  ) {}

  async load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateMappingWorkspace | null> {
    const projectRows = await this.database
      .select({
        id: implementationProjects.id,
        name: implementationProjects.name,
      })
      .from(implementationProjects)
      .where(
        and(
          eq(implementationProjects.workspaceId, workspaceId),
          eq(implementationProjects.id, projectId),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .limit(1);
    const project = projectRows[0];
    if (project === undefined) return null;

    const [uploadRows, objectRows, fieldRows, mappingRows, ruleRows] =
      await Promise.all([
        this.database
          .select({
            id: dataUploads.id,
            safeFilename: dataUploads.safeFilename,
            checksum: dataUploads.checksum,
            rowCount: dataUploads.rowCount,
            expiresAt: dataUploads.expiresAt,
          })
          .from(dataUploads)
          .where(
            and(
              eq(dataUploads.workspaceId, workspaceId),
              eq(dataUploads.projectId, projectId),
              eq(dataUploads.status, 'validated'),
              isNotNull(dataUploads.safeFilename),
              isNotNull(dataUploads.checksum),
              isNotNull(dataUploads.rowCount),
              gt(dataUploads.expiresAt, new Date()),
            ),
          )
          .orderBy(desc(dataUploads.createdAt)),
        this.database
          .select()
          .from(targetObjects)
          .where(
            and(
              eq(targetObjects.workspaceId, workspaceId),
              eq(targetObjects.projectId, projectId),
            ),
          )
          .orderBy(asc(targetObjects.key), desc(targetObjects.versionNumber)),
        this.database
          .select()
          .from(targetFields)
          .where(
            and(
              eq(targetFields.workspaceId, workspaceId),
              eq(targetFields.projectId, projectId),
            ),
          )
          .orderBy(asc(targetFields.sortOrder)),
        this.database
          .select({ mapping: mappingSets, target: targetObjects })
          .from(mappingSets)
          .innerJoin(
            targetObjects,
            and(
              eq(targetObjects.workspaceId, mappingSets.workspaceId),
              eq(targetObjects.projectId, mappingSets.projectId),
              eq(targetObjects.id, mappingSets.targetObjectId),
            ),
          )
          .where(
            and(
              eq(mappingSets.workspaceId, workspaceId),
              eq(mappingSets.projectId, projectId),
              isNotNull(mappingSets.dataUploadId),
              isNotNull(mappingSets.uploadChecksum),
            ),
          )
          .orderBy(desc(mappingSets.versionNumber)),
        this.database
          .select()
          .from(mappingRules)
          .where(
            and(
              eq(mappingRules.workspaceId, workspaceId),
              eq(mappingRules.projectId, projectId),
            ),
          )
          .orderBy(asc(mappingRules.sortOrder)),
      ]);
    const fieldsByObject = new Map<string, TargetFieldDefinition[]>();
    for (const row of fieldRows) {
      const values = fieldsByObject.get(row.targetObjectId) ?? [];
      values.push(fieldDefinition(row));
      fieldsByObject.set(row.targetObjectId, values);
    }
    const ruleRowsByMapping = new Map<string, typeof ruleRows>();
    for (const row of ruleRows) {
      const values = ruleRowsByMapping.get(row.mappingSetId) ?? [];
      values.push(row);
      ruleRowsByMapping.set(row.mappingSetId, values);
    }
    const schemas: PrivateTargetSchema[] = objectRows.map((row) => ({
      id: entityId<'target-object'>(row.id),
      key: row.key as TargetObjectKey,
      name: row.name,
      versionNumber: row.versionNumber,
      status: row.status,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      fields: fieldsByObject.get(row.id) ?? [],
      version: row.version,
    }));
    const mappings: PrivateMappingSet[] = [];
    for (const { mapping, target } of mappingRows) {
      if (mapping.dataUploadId === null || mapping.uploadChecksum === null)
        continue;
      const parsedRules = (ruleRowsByMapping.get(mapping.id) ?? []).map((row) =>
        versionedRule(row, mapping.version),
      );
      if (parsedRules.some((entry) => entry === null)) continue;
      mappings.push({
        id: entityId<'mapping-set'>(mapping.id),
        name: mapping.name,
        targetObjectId: entityId<'target-object'>(mapping.targetObjectId),
        targetObjectKey: target.key as TargetObjectKey,
        targetSchemaVersion: target.versionNumber,
        dataUploadId: entityId<'data-upload'>(mapping.dataUploadId),
        uploadChecksum: mapping.uploadChecksum,
        versionNumber: mapping.versionNumber,
        status: mapping.status,
        publishedAt: mapping.publishedAt?.toISOString() ?? null,
        rules: parsedRules as readonly VersionedRule[],
        version: mapping.version,
      });
    }
    return {
      projectId: entityId<'implementation-project'>(project.id),
      projectName: project.name,
      uploads: uploadRows.map((row) => ({
        id: entityId<'data-upload'>(row.id),
        safeFilename: row.safeFilename ?? 'synthetic-upload.csv',
        checksum: row.checksum ?? '',
        rowCount: row.rowCount ?? 0,
        expiresAt: row.expiresAt.toISOString(),
      })),
      schemas,
      mappings,
    };
  }

  async createSchemaDraft(
    input: Parameters<PrivateMappingRepository['createSchemaDraft']>[0],
  ): Promise<MappingMutationResult> {
    if (
      !targetObjectKeys.includes(input.key) ||
      input.name.trim().length < 2 ||
      input.name.length > 160
    )
      return { ok: false, reason: 'validation-error' };
    try {
      return await this.database.transaction(async (transaction) => {
        const project = await privateProject(
          transaction,
          input.workspaceId,
          input.projectId,
          true,
        );
        if (project === undefined) return { ok: false, reason: 'not-found' };
        if (project.isCanonicalSeed)
          return { ok: false, reason: 'canonical-project' };
        if (project.version !== input.expectedProjectVersion)
          return { ok: false, reason: 'version-conflict' };
        await transaction.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`target-schema:${input.projectId}:${input.key}`}))`,
        );
        const [latest] = await transaction
          .select({ value: max(targetObjects.versionNumber) })
          .from(targetObjects)
          .where(
            and(
              eq(targetObjects.workspaceId, input.workspaceId),
              eq(targetObjects.projectId, input.projectId),
              eq(targetObjects.key, input.key),
            ),
          );
        const versionNumber = (latest?.value ?? 0) + 1;
        const at = new Date(input.occurredAt);
        await transaction.insert(targetObjects).values({
          id: input.schemaId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          key: input.key,
          name: input.name.trim(),
          versionNumber,
          status: 'draft',
          createdAt: at,
          updatedAt: at,
        });
        await addAudit(transaction, {
          ...input,
          action: 'target-schema.draft.created',
          entityType: 'target-schema',
          entityId: input.schemaId,
          status: 'draft',
          versionNumber,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'version-conflict' };
      throw error;
    }
  }

  async saveSchemaDraft(
    input: Parameters<PrivateMappingRepository['saveSchemaDraft']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [schema] = await transaction
        .select()
        .from(targetObjects)
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.id, input.schemaId),
          ),
        )
        .for('update')
        .limit(1);
      if (schema === undefined) return { ok: false, reason: 'not-found' };
      if (schema.status !== 'draft')
        return { ok: false, reason: 'invalid-state' };
      if (schema.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      const references = await accessibleReferenceKeys(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      const validation = validateTargetSchemaDraft({
        key: schema.key,
        name: input.name,
        fields: input.fields,
        accessibleReferenceObjectKeys: [...references, schema.key],
      });
      if (!validation.ok)
        return {
          ok: false,
          reason:
            validation.error.code === 'missing-evidence'
              ? 'inaccessible-reference'
              : 'validation-error',
        };
      const at = new Date(input.occurredAt);
      await transaction
        .delete(targetFields)
        .where(
          and(
            eq(targetFields.workspaceId, input.workspaceId),
            eq(targetFields.projectId, input.projectId),
            eq(targetFields.targetObjectId, schema.id),
          ),
        );
      await transaction.insert(targetFields).values(
        input.fields.map((field, index) => ({
          id: deterministicId<'target-field'>(
            'target-field',
            `${schema.id}:${field.key}`,
          ),
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          targetObjectId: schema.id,
          key: field.key,
          label: field.label.trim(),
          dataType: field.dataType,
          required: field.required,
          referenceObjectKey: field.referenceObjectKey,
          validationPolicy:
            normalizeTargetFieldValidationPolicy(field.validationPolicy) ??
            DEFAULT_TARGET_FIELD_VALIDATION_POLICY,
          sortOrder: index + 1,
          createdAt: at,
        })),
      );
      const [updated] = await transaction
        .update(targetObjects)
        .set({
          name: input.name.trim(),
          updatedAt: at,
          version: sql`${targetObjects.version} + 1`,
        })
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.id, schema.id),
            eq(targetObjects.version, input.expectedVersion),
          ),
        )
        .returning({ version: targetObjects.version });
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'target-schema.draft.updated',
        entityType: 'target-schema',
        entityId: schema.id,
        status: 'draft',
        versionNumber: schema.versionNumber,
      });
      return { ok: true };
    });
  }

  async publishSchema(
    input: Parameters<PrivateMappingRepository['publishSchema']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [schema] = await transaction
        .select()
        .from(targetObjects)
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.id, input.schemaId),
          ),
        )
        .for('update')
        .limit(1);
      if (schema === undefined) return { ok: false, reason: 'not-found' };
      if (schema.status !== 'draft')
        return { ok: false, reason: 'invalid-state' };
      if (schema.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      await transaction.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`target-schema:${input.projectId}:${schema.key}`}))`,
      );
      const fields = await schemaFields(
        transaction,
        input.workspaceId,
        input.projectId,
        schema.id,
      );
      const references = await accessibleReferenceKeys(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      const validation = validateTargetSchemaDraft({
        key: schema.key,
        name: schema.name,
        fields: fields.map(fieldDefinition),
        accessibleReferenceObjectKeys: [...references, schema.key],
      });
      if (!validation.ok)
        return {
          ok: false,
          reason:
            validation.error.code === 'missing-evidence'
              ? 'inaccessible-reference'
              : 'validation-error',
        };
      const [current] = await transaction
        .select({ value: max(targetObjects.versionNumber) })
        .from(targetObjects)
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.key, schema.key),
            eq(targetObjects.status, 'published'),
          ),
        );
      if (
        current?.value !== null &&
        current?.value !== undefined &&
        schema.versionNumber <= current.value
      )
        return { ok: false, reason: 'invalid-state' };
      const at = new Date(input.occurredAt);
      await transaction
        .update(targetObjects)
        .set({ status: 'superseded', supersededAt: at, updatedAt: at })
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.key, schema.key),
            eq(targetObjects.status, 'published'),
            ne(targetObjects.id, schema.id),
          ),
        );
      const [published] = await transaction
        .update(targetObjects)
        .set({
          status: 'published',
          publishedAt: at,
          updatedAt: at,
          version: sql`${targetObjects.version} + 1`,
        })
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.id, schema.id),
            eq(targetObjects.version, input.expectedVersion),
            eq(targetObjects.status, 'draft'),
          ),
        )
        .returning({ version: targetObjects.version });
      if (published === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'target-schema.published',
        entityType: 'target-schema',
        entityId: schema.id,
        status: 'published',
        versionNumber: schema.versionNumber,
      });
      return { ok: true };
    });
  }

  async cloneSchema(
    input: Parameters<PrivateMappingRepository['cloneSchema']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [source] = await transaction
        .select()
        .from(targetObjects)
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.id, input.sourceSchemaId),
          ),
        )
        .limit(1);
      if (source === undefined) return { ok: false, reason: 'not-found' };
      if (source.status === 'draft')
        return { ok: false, reason: 'invalid-state' };
      await transaction.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`target-schema:${input.projectId}:${source.key}`}))`,
      );
      const [latest] = await transaction
        .select({ value: max(targetObjects.versionNumber) })
        .from(targetObjects)
        .where(
          and(
            eq(targetObjects.workspaceId, input.workspaceId),
            eq(targetObjects.projectId, input.projectId),
            eq(targetObjects.key, source.key),
          ),
        );
      const versionNumber = (latest?.value ?? 0) + 1;
      const at = new Date(input.occurredAt);
      await transaction.insert(targetObjects).values({
        id: input.schemaId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        key: source.key,
        name: source.name,
        versionNumber,
        status: 'draft',
        createdAt: at,
        updatedAt: at,
      });
      const fields = await schemaFields(
        transaction,
        input.workspaceId,
        input.projectId,
        source.id,
      );
      if (fields.length > 0)
        await transaction.insert(targetFields).values(
          fields.map((field) => ({
            ...field,
            id: deterministicId<'target-field'>(
              'target-field',
              `${input.schemaId}:${field.key}`,
            ),
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            targetObjectId: input.schemaId,
            createdAt: at,
          })),
        );
      await addAudit(transaction, {
        ...input,
        action: 'target-schema.cloned',
        entityType: 'target-schema',
        entityId: input.schemaId,
        status: 'draft',
        versionNumber,
      });
      return { ok: true };
    });
  }

  async createMappingDraft(
    input: Parameters<PrivateMappingRepository['createMappingDraft']>[0],
  ): Promise<MappingMutationResult> {
    if (input.name.trim().length < 2 || input.name.length > 160)
      return { ok: false, reason: 'validation-error' };
    try {
      return await this.database.transaction(async (transaction) => {
        const project = await privateProject(
          transaction,
          input.workspaceId,
          input.projectId,
        );
        if (project === undefined) return { ok: false, reason: 'not-found' };
        if (project.isCanonicalSeed)
          return { ok: false, reason: 'canonical-project' };
        const [[schema], [upload]] = await Promise.all([
          transaction
            .select()
            .from(targetObjects)
            .where(
              and(
                eq(targetObjects.workspaceId, input.workspaceId),
                eq(targetObjects.projectId, input.projectId),
                eq(targetObjects.id, input.targetObjectId),
                eq(targetObjects.status, 'published'),
              ),
            )
            .limit(1),
          transaction
            .select()
            .from(dataUploads)
            .where(
              and(
                eq(dataUploads.workspaceId, input.workspaceId),
                eq(dataUploads.projectId, input.projectId),
                eq(dataUploads.id, input.dataUploadId),
                eq(dataUploads.status, 'validated'),
                isNotNull(dataUploads.checksum),
                isNotNull(dataUploads.storageKey),
                gt(dataUploads.expiresAt, new Date(input.occurredAt)),
              ),
            )
            .limit(1),
        ]);
        if (schema === undefined) return { ok: false, reason: 'not-found' };
        if (upload === undefined || upload.checksum === null)
          return { ok: false, reason: 'upload-unavailable' };
        await transaction.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`mapping-set:${input.projectId}:${schema.id}`}))`,
        );
        const [latest] = await transaction
          .select({ value: max(mappingSets.versionNumber) })
          .from(mappingSets)
          .where(
            and(
              eq(mappingSets.workspaceId, input.workspaceId),
              eq(mappingSets.projectId, input.projectId),
              eq(mappingSets.targetObjectId, schema.id),
            ),
          );
        const versionNumber = (latest?.value ?? 0) + 1;
        const at = new Date(input.occurredAt);
        await transaction.insert(mappingSets).values({
          id: input.mappingSetId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          targetObjectId: schema.id,
          dataUploadId: upload.id,
          uploadChecksum: upload.checksum,
          name: input.name.trim(),
          versionNumber,
          status: 'draft',
          createdAt: at,
          updatedAt: at,
        });
        await addAudit(transaction, {
          ...input,
          action: 'mapping-set.draft.created',
          entityType: 'mapping-set',
          entityId: input.mappingSetId,
          status: 'draft',
          versionNumber,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'version-conflict' };
      throw error;
    }
  }

  async saveMappingRule(
    input: Parameters<PrivateMappingRepository['saveMappingRule']>[0],
  ): Promise<MappingMutationResult> {
    const parsed = parseMappingRule(input.kind, input.configuration);
    if (!parsed.ok) return { ok: false, reason: 'invalid-rule' };
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [mapping] = await transaction
        .select()
        .from(mappingSets)
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, input.mappingSetId),
          ),
        )
        .for('update')
        .limit(1);
      if (mapping === undefined) return { ok: false, reason: 'not-found' };
      if (mapping.status !== 'draft')
        return { ok: false, reason: 'invalid-state' };
      if (mapping.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      const [target] = await transaction
        .select({ key: targetFields.key })
        .from(targetFields)
        .where(
          and(
            eq(targetFields.workspaceId, input.workspaceId),
            eq(targetFields.projectId, input.projectId),
            eq(targetFields.targetObjectId, mapping.targetObjectId),
            eq(targetFields.key, input.targetFieldKey),
          ),
        )
        .limit(1);
      if (target === undefined) return { ok: false, reason: 'missing-field' };
      const [existing] = await transaction
        .select()
        .from(mappingRules)
        .where(
          and(
            eq(mappingRules.workspaceId, input.workspaceId),
            eq(mappingRules.projectId, input.projectId),
            eq(mappingRules.mappingSetId, mapping.id),
            eq(mappingRules.targetFieldKey, input.targetFieldKey),
          ),
        )
        .limit(1);
      const at = new Date(input.occurredAt);
      if (existing === undefined) {
        const [last] = await transaction
          .select({ value: max(mappingRules.sortOrder) })
          .from(mappingRules)
          .where(
            and(
              eq(mappingRules.workspaceId, input.workspaceId),
              eq(mappingRules.projectId, input.projectId),
              eq(mappingRules.mappingSetId, mapping.id),
            ),
          );
        await transaction.insert(mappingRules).values({
          id: input.mappingRuleId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          mappingSetId: mapping.id,
          targetFieldKey: input.targetFieldKey,
          ruleKind: parsed.value.kind,
          configuration: ruleConfiguration(parsed.value),
          sortOrder: (last?.value ?? 0) + 1,
          createdAt: at,
        });
      } else {
        await transaction
          .update(mappingRules)
          .set({
            ruleKind: parsed.value.kind,
            configuration: ruleConfiguration(parsed.value),
          })
          .where(
            and(
              eq(mappingRules.workspaceId, input.workspaceId),
              eq(mappingRules.projectId, input.projectId),
              eq(mappingRules.mappingSetId, mapping.id),
              eq(mappingRules.id, existing.id),
            ),
          );
      }
      const [updated] = await transaction
        .update(mappingSets)
        .set({ updatedAt: at, version: sql`${mappingSets.version} + 1` })
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, mapping.id),
            eq(mappingSets.version, input.expectedVersion),
          ),
        )
        .returning({ version: mappingSets.version });
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'mapping-set.rule.saved',
        entityType: 'mapping-set',
        entityId: mapping.id,
        status: 'draft',
        versionNumber: mapping.versionNumber,
      });
      return { ok: true };
    });
  }

  async removeMappingRule(
    input: Parameters<PrivateMappingRepository['removeMappingRule']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [mapping] = await transaction
        .select()
        .from(mappingSets)
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, input.mappingSetId),
          ),
        )
        .for('update')
        .limit(1);
      if (mapping === undefined) return { ok: false, reason: 'not-found' };
      if (mapping.status !== 'draft')
        return { ok: false, reason: 'invalid-state' };
      if (mapping.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      const [field] = await transaction
        .select({ required: targetFields.required })
        .from(targetFields)
        .where(
          and(
            eq(targetFields.workspaceId, input.workspaceId),
            eq(targetFields.projectId, input.projectId),
            eq(targetFields.targetObjectId, mapping.targetObjectId),
            eq(targetFields.key, input.targetFieldKey),
          ),
        )
        .limit(1);
      if (field === undefined || field.required)
        return { ok: false, reason: 'missing-field' };
      const removed = await transaction
        .delete(mappingRules)
        .where(
          and(
            eq(mappingRules.workspaceId, input.workspaceId),
            eq(mappingRules.projectId, input.projectId),
            eq(mappingRules.mappingSetId, mapping.id),
            eq(mappingRules.targetFieldKey, input.targetFieldKey),
          ),
        )
        .returning({ id: mappingRules.id });
      if (removed.length === 0) return { ok: false, reason: 'not-found' };
      const at = new Date(input.occurredAt);
      const [updated] = await transaction
        .update(mappingSets)
        .set({ updatedAt: at, version: sql`${mappingSets.version} + 1` })
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, mapping.id),
            eq(mappingSets.version, input.expectedVersion),
          ),
        )
        .returning({ version: mappingSets.version });
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'mapping-set.rule.removed',
        entityType: 'mapping-set',
        entityId: mapping.id,
        status: 'draft',
        versionNumber: mapping.versionNumber,
      });
      return { ok: true };
    });
  }

  async publishMapping(
    input: Parameters<PrivateMappingRepository['publishMapping']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [row] = await transaction
        .select({
          mapping: mappingSets,
          schema: targetObjects,
          upload: dataUploads,
        })
        .from(mappingSets)
        .innerJoin(
          targetObjects,
          and(
            eq(targetObjects.workspaceId, mappingSets.workspaceId),
            eq(targetObjects.projectId, mappingSets.projectId),
            eq(targetObjects.id, mappingSets.targetObjectId),
          ),
        )
        .innerJoin(
          dataUploads,
          and(
            eq(dataUploads.workspaceId, mappingSets.workspaceId),
            eq(dataUploads.projectId, mappingSets.projectId),
            eq(dataUploads.id, mappingSets.dataUploadId),
          ),
        )
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, input.mappingSetId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { ok: false, reason: 'not-found' };
      if (row.mapping.dataUploadId === null)
        return { ok: false, reason: 'upload-unavailable' };
      await transaction.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`mapping-set:${input.projectId}:${row.mapping.targetObjectId}`}))`,
      );
      const [fields, rules, references] = await Promise.all([
        schemaFields(
          transaction,
          input.workspaceId,
          input.projectId,
          row.schema.id,
        ),
        rulesForMapping(
          transaction,
          input.workspaceId,
          input.projectId,
          row.mapping.id,
          row.mapping.version,
        ),
        accessibleReferenceKeys(
          transaction,
          input.workspaceId,
          input.projectId,
        ),
      ]);
      if (rules.some((entry) => entry === null))
        return { ok: false, reason: 'invalid-rule' };
      const validation = validateMappingPublication({
        status: row.mapping.status,
        expectedVersion: input.expectedVersion,
        actualVersion: row.mapping.version,
        uploadStatus:
          row.upload.storageKey !== null &&
          row.upload.expiresAt.getTime() > new Date(input.occurredAt).getTime()
            ? row.upload.status
            : 'expired',
        uploadChecksum: row.upload.checksum,
        pinnedUploadChecksum: row.mapping.uploadChecksum,
        schemaStatus: row.schema.status,
        targetFields: fields.map(fieldDefinition),
        rules: rules as readonly VersionedRule[],
        sourceFields: input.sourceFields,
        accessibleReferenceObjectKeys: references,
      });
      if (!validation.ok) {
        const code = validation.error.code;
        return {
          ok: false,
          reason:
            code === 'version-conflict'
              ? 'version-conflict'
              : code === 'invalid-transition'
                ? 'invalid-state'
                : code === 'missing-evidence'
                  ? 'missing-field'
                  : 'validation-error',
        };
      }
      const [current] = await transaction
        .select({ value: max(mappingSets.versionNumber) })
        .from(mappingSets)
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.targetObjectId, row.mapping.targetObjectId),
            eq(mappingSets.dataUploadId, row.mapping.dataUploadId),
            eq(mappingSets.status, 'published'),
          ),
        );
      if (
        current?.value !== null &&
        current?.value !== undefined &&
        row.mapping.versionNumber <= current.value
      )
        return { ok: false, reason: 'invalid-state' };
      const at = new Date(input.occurredAt);
      await transaction
        .update(mappingSets)
        .set({ status: 'superseded', supersededAt: at, updatedAt: at })
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.targetObjectId, row.mapping.targetObjectId),
            eq(mappingSets.dataUploadId, row.mapping.dataUploadId),
            eq(mappingSets.status, 'published'),
            ne(mappingSets.id, row.mapping.id),
          ),
        );
      const [published] = await transaction
        .update(mappingSets)
        .set({
          status: 'published',
          publishedAt: at,
          updatedAt: at,
          version: sql`${mappingSets.version} + 1`,
        })
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, row.mapping.id),
            eq(mappingSets.version, input.expectedVersion),
            eq(mappingSets.status, 'draft'),
          ),
        )
        .returning({ version: mappingSets.version });
      if (published === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'mapping-set.published',
        entityType: 'mapping-set',
        entityId: row.mapping.id,
        status: 'published',
        versionNumber: row.mapping.versionNumber,
      });
      return { ok: true };
    });
  }

  async cloneMapping(
    input: Parameters<PrivateMappingRepository['cloneMapping']>[0],
  ): Promise<MappingMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await privateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [sourceRow] = await transaction
        .select({ mapping: mappingSets, upload: dataUploads })
        .from(mappingSets)
        .innerJoin(
          dataUploads,
          and(
            eq(dataUploads.workspaceId, mappingSets.workspaceId),
            eq(dataUploads.projectId, mappingSets.projectId),
            eq(dataUploads.id, mappingSets.dataUploadId),
          ),
        )
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, input.sourceMappingSetId),
            eq(dataUploads.workspaceId, input.workspaceId),
            eq(dataUploads.projectId, input.projectId),
            eq(dataUploads.status, 'validated'),
            isNotNull(dataUploads.storageKey),
            isNotNull(dataUploads.checksum),
            gt(dataUploads.expiresAt, new Date(input.occurredAt)),
          ),
        )
        .for('share')
        .limit(1);
      if (sourceRow === undefined)
        return { ok: false, reason: 'upload-unavailable' };
      const { mapping: source, upload } = sourceRow;
      if (source.status === 'draft')
        return { ok: false, reason: 'invalid-state' };
      if (
        source.dataUploadId === null ||
        source.uploadChecksum === null ||
        upload.storageKey === null ||
        upload.checksum === null ||
        upload.id !== source.dataUploadId ||
        upload.checksum !== source.uploadChecksum
      )
        return { ok: false, reason: 'upload-unavailable' };
      await transaction.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`mapping-set:${input.projectId}:${source.targetObjectId}`}))`,
      );
      const [latest] = await transaction
        .select({ value: max(mappingSets.versionNumber) })
        .from(mappingSets)
        .where(
          and(
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.targetObjectId, source.targetObjectId),
          ),
        );
      const versionNumber = (latest?.value ?? 0) + 1;
      const at = new Date(input.occurredAt);
      await transaction.insert(mappingSets).values({
        id: input.mappingSetId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        targetObjectId: source.targetObjectId,
        dataUploadId: source.dataUploadId,
        uploadChecksum: source.uploadChecksum,
        name: source.name,
        versionNumber,
        status: 'draft',
        createdAt: at,
        updatedAt: at,
      });
      const sourceRules = await transaction
        .select()
        .from(mappingRules)
        .where(
          and(
            eq(mappingRules.workspaceId, input.workspaceId),
            eq(mappingRules.projectId, input.projectId),
            eq(mappingRules.mappingSetId, source.id),
          ),
        )
        .orderBy(asc(mappingRules.sortOrder));
      if (sourceRules.length > 0)
        await transaction.insert(mappingRules).values(
          sourceRules.map((rule) => ({
            ...rule,
            id: deterministicId<'mapping-rule'>(
              'mapping-rule',
              `${input.mappingSetId}:${rule.targetFieldKey}`,
            ),
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            mappingSetId: input.mappingSetId,
            createdAt: at,
          })),
        );
      await addAudit(transaction, {
        ...input,
        action: 'mapping-set.cloned',
        entityType: 'mapping-set',
        entityId: input.mappingSetId,
        status: 'draft',
        versionNumber,
      });
      return { ok: true };
    });
  }

  async loadPreviewSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    mappingSetId: EntityId<'mapping-set'>,
    expectedVersion: number,
  ) {
    return this.database.transaction(async (transaction) => {
      const [row] = await transaction
        .select({
          mapping: mappingSets,
          target: targetObjects,
          upload: dataUploads,
        })
        .from(mappingSets)
        .innerJoin(
          targetObjects,
          and(
            eq(targetObjects.workspaceId, mappingSets.workspaceId),
            eq(targetObjects.projectId, mappingSets.projectId),
            eq(targetObjects.id, mappingSets.targetObjectId),
          ),
        )
        .innerJoin(
          dataUploads,
          and(
            eq(dataUploads.workspaceId, mappingSets.workspaceId),
            eq(dataUploads.projectId, mappingSets.projectId),
            eq(dataUploads.id, mappingSets.dataUploadId),
          ),
        )
        .innerJoin(
          implementationProjects,
          and(
            eq(implementationProjects.workspaceId, mappingSets.workspaceId),
            eq(implementationProjects.id, mappingSets.projectId),
            eq(implementationProjects.isCanonicalSeed, false),
          ),
        )
        .where(
          and(
            eq(mappingSets.workspaceId, workspaceId),
            eq(mappingSets.projectId, projectId),
            eq(mappingSets.id, mappingSetId),
            eq(mappingSets.version, expectedVersion),
            eq(dataUploads.status, 'validated'),
            isNotNull(dataUploads.storageKey),
            isNotNull(dataUploads.checksum),
            gt(dataUploads.expiresAt, new Date()),
          ),
        )
        .for('share')
        .limit(1);
      if (
        row === undefined ||
        row.mapping.dataUploadId === null ||
        row.mapping.uploadChecksum === null ||
        row.upload.storageKey === null ||
        row.upload.checksum !== row.mapping.uploadChecksum
      )
        return null;
      await this.hooks.afterPreviewSourceLocked?.();
      const ruleRows = await rulesForMapping(
        transaction,
        workspaceId,
        projectId,
        row.mapping.id,
        row.mapping.version,
      );
      if (ruleRows.some((entry) => entry === null)) return null;
      const mapping: PrivateMappingSet = {
        id: entityId<'mapping-set'>(row.mapping.id),
        name: row.mapping.name,
        targetObjectId: entityId<'target-object'>(row.mapping.targetObjectId),
        targetObjectKey: row.target.key as TargetObjectKey,
        targetSchemaVersion: row.target.versionNumber,
        dataUploadId: entityId<'data-upload'>(row.mapping.dataUploadId),
        uploadChecksum: row.mapping.uploadChecksum,
        versionNumber: row.mapping.versionNumber,
        status: row.mapping.status,
        publishedAt: row.mapping.publishedAt?.toISOString() ?? null,
        rules: ruleRows as readonly VersionedRule[],
        version: row.mapping.version,
      };
      const pins = previewPins(row);
      if (pins === null) return null;
      return {
        storageKey: row.upload.storageKey,
        uploadChecksum: row.upload.checksum ?? '',
        mapping,
        pins,
      };
    });
  }

  async revalidatePreviewSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    expected: NonNullable<
      Awaited<ReturnType<PrivateMappingRepository['loadPreviewSource']>>
    >,
  ): Promise<boolean> {
    const [row] = await this.database
      .select({
        mapping: mappingSets,
        target: targetObjects,
        upload: dataUploads,
      })
      .from(mappingSets)
      .innerJoin(
        targetObjects,
        and(
          eq(targetObjects.workspaceId, mappingSets.workspaceId),
          eq(targetObjects.projectId, mappingSets.projectId),
          eq(targetObjects.id, mappingSets.targetObjectId),
        ),
      )
      .innerJoin(
        dataUploads,
        and(
          eq(dataUploads.workspaceId, mappingSets.workspaceId),
          eq(dataUploads.projectId, mappingSets.projectId),
          eq(dataUploads.id, mappingSets.dataUploadId),
        ),
      )
      .innerJoin(
        implementationProjects,
        and(
          eq(implementationProjects.workspaceId, mappingSets.workspaceId),
          eq(implementationProjects.id, mappingSets.projectId),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .where(
        and(
          eq(mappingSets.workspaceId, workspaceId),
          eq(mappingSets.projectId, projectId),
          eq(mappingSets.id, expected.mapping.id),
          eq(targetObjects.id, expected.mapping.targetObjectId),
          eq(dataUploads.id, expected.mapping.dataUploadId),
        ),
      )
      .limit(1);
    if (row === undefined) return false;
    const current = previewPins(row);
    return (
      current !== null &&
      previewSourcePinsAreCurrent(expected.pins, current, new Date())
    );
  }
}
