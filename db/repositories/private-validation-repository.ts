import { and, asc, count, desc, eq, gt, inArray, lt, or } from 'drizzle-orm';

import {
  entityId,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import {
  evaluatePrivatePreviewDecision,
  privateValidationLimitsAreValid,
  validationEvidenceIsInternallyConsistent,
  type PrivateValidationLimits,
  type ValidationEvidencePins,
} from '../../domain/private-validation';
import { normalizeTargetFieldValidationPolicy } from '../../domain/versioned-mapping';
import type { PrivateTargetSchema } from '../../modules/data-migration/private-mapping-repository';
import { privateValidationEvidenceDigest } from '../../modules/data-migration/private-validation-digest';
import {
  chunkPrivateValidationIssues,
  encodePrivateValidationHistoryCursor,
  type PrivateValidationMutationResult,
  type PrivateValidationRepository,
  type PrivateValidationRunSource,
  type PrivateValidationRunSummary,
} from '../../modules/data-migration/private-validation-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  dataUploads,
  implementationProjects,
  mappingSets,
  migrationPreviewDecisions,
  migrationPreviews,
  targetFields,
  targetObjects,
  validationIssues,
  validationRules,
  validationRuns,
} from '../schema';
import { PostgresPrivateMappingRepository } from './private-mapping-repository';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];

const digestPattern = /^sha256:[0-9a-f]{64}$/u;
const validationHistoryLimit = 25;
const validationIssuePreviewLimit = 20;

function parseLimits(value: unknown): PrivateValidationLimits | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const limits = value as Record<string, unknown>;
  const expectedKeys = [
    'maxBytes',
    'maxRows',
    'maxColumns',
    'maxRules',
    'maxIssues',
    'previewIssues',
    'maxCellCharacters',
  ];
  if (
    Object.keys(limits).length !== expectedKeys.length ||
    expectedKeys.some(
      (key) =>
        typeof limits[key] !== 'number' || !Number.isSafeInteger(limits[key]),
    )
  )
    return null;
  const parsed = {
    maxBytes: limits.maxBytes as number,
    maxRows: limits.maxRows as number,
    maxColumns: limits.maxColumns as number,
    maxRules: limits.maxRules as number,
    maxIssues: limits.maxIssues as number,
    previewIssues: limits.previewIssues as number,
    maxCellCharacters: limits.maxCellCharacters as number,
  } satisfies PrivateValidationLimits;
  return privateValidationLimitsAreValid(parsed) ? parsed : null;
}

async function scopedPrivateProject(
  transaction: Transaction,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
) {
  const [project] = await transaction
    .select({
      id: implementationProjects.id,
      name: implementationProjects.name,
      isCanonicalSeed: implementationProjects.isCanonicalSeed,
    })
    .from(implementationProjects)
    .where(
      and(
        eq(implementationProjects.workspaceId, workspaceId),
        eq(implementationProjects.id, projectId),
      ),
    )
    .limit(1);
  return project;
}

function pinsFromRun(
  run: typeof validationRuns.$inferSelect,
): ValidationEvidencePins | null {
  const limits = parseLimits(run.configuredLimits);
  if (
    run.dataUploadId === null ||
    run.uploadChecksum === null ||
    run.uploadRecordVersion === null ||
    run.targetObjectId === null ||
    run.targetSchemaVersion === null ||
    run.targetSchemaRecordVersion === null ||
    run.mappingSetVersion === null ||
    run.mappingRecordVersion === null ||
    run.transformPolicyVersion !== 1 ||
    run.validationPolicyVersion !== 1 ||
    limits === null
  )
    return null;
  return {
    uploadId: run.dataUploadId,
    uploadChecksum: run.uploadChecksum,
    uploadVersion: run.uploadRecordVersion,
    targetSchemaId: run.targetObjectId,
    targetSchemaVersion: run.targetSchemaVersion,
    targetSchemaRecordVersion: run.targetSchemaRecordVersion,
    mappingSetId: run.mappingSetId,
    mappingVersion: run.mappingSetVersion,
    mappingRecordVersion: run.mappingRecordVersion,
    transformPolicyVersion: 1,
    validationPolicyVersion: 1,
    validatorVersion: run.validatorVersion,
    limits,
  };
}

async function insertAudit(
  transaction: Transaction,
  input: Readonly<{
    id: EntityId<'audit-event'>;
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    actorUserId: EntityId<'user'>;
    occurredAt: string;
    correlationId: string;
    action: string;
    entityType: string;
    entityId: string;
    afterSummary: Readonly<Record<string, string | number | boolean>>;
  }>,
) {
  await confirmMember(
    transaction,
    input.workspaceId,
    input.actorUserId,
    input.action,
  );
  await transaction.insert(auditEvents).values({
    id: input.id,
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
    afterSummary: input.afterSummary,
  });
}

export class PostgresPrivateValidationRepository implements PrivateValidationRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    before?: Parameters<PrivateValidationRepository['load']>[2],
  ) {
    const mappingWorkspace = await new PostgresPrivateMappingRepository(
      this.database,
    ).load(workspaceId, projectId);
    if (mappingWorkspace === null) return null;
    const historyRows = await this.database
      .select()
      .from(validationRuns)
      .where(
        and(
          eq(validationRuns.workspaceId, workspaceId),
          eq(validationRuns.projectId, projectId),
          before
            ? or(
                lt(validationRuns.executedAt, before.executedAt),
                and(
                  eq(validationRuns.executedAt, before.executedAt),
                  lt(validationRuns.id, before.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(validationRuns.executedAt), desc(validationRuns.id))
      .limit(validationHistoryLimit + 1);
    const historyHasMore = historyRows.length > validationHistoryLimit;
    const runRows = historyRows.slice(0, validationHistoryLimit);
    const lastRun = runRows.at(-1);
    const nextHistoryCursor =
      historyHasMore && lastRun
        ? encodePrivateValidationHistoryCursor({
            executedAt: lastRun.executedAt,
            id: lastRun.id,
          })
        : null;
    if (runRows.length === 0)
      return {
        projectId: mappingWorkspace.projectId,
        projectName: mappingWorkspace.projectName,
        publishedMappings: mappingWorkspace.mappings.filter(
          (mapping) => mapping.status === 'published',
        ),
        historyLimit: validationHistoryLimit,
        historyCursor: before
          ? encodePrivateValidationHistoryCursor(before)
          : null,
        nextHistoryCursor,
        runs: [],
      };
    const runIds = runRows.map((run) => run.id);
    const [
      ruleCountRows,
      issueCountRows,
      previewRows,
      decisionRows,
      issuePages,
    ] = await Promise.all([
      this.database
        .select({
          validationRunId: validationRules.validationRunId,
          total: count(),
        })
        .from(validationRules)
        .where(
          and(
            eq(validationRules.workspaceId, workspaceId),
            eq(validationRules.projectId, projectId),
            inArray(validationRules.validationRunId, runIds),
          ),
        )
        .groupBy(validationRules.validationRunId),
      this.database
        .select({
          validationRunId: validationIssues.validationRunId,
          severity: validationIssues.severity,
          total: count(),
        })
        .from(validationIssues)
        .where(
          and(
            eq(validationIssues.workspaceId, workspaceId),
            eq(validationIssues.projectId, projectId),
            inArray(validationIssues.validationRunId, runIds),
          ),
        )
        .groupBy(validationIssues.validationRunId, validationIssues.severity),
      this.database
        .select()
        .from(migrationPreviews)
        .where(
          and(
            eq(migrationPreviews.workspaceId, workspaceId),
            eq(migrationPreviews.projectId, projectId),
            inArray(migrationPreviews.validationRunId, runIds),
          ),
        )
        .limit(validationHistoryLimit),
      this.database
        .select()
        .from(migrationPreviewDecisions)
        .where(
          and(
            eq(migrationPreviewDecisions.workspaceId, workspaceId),
            eq(migrationPreviewDecisions.projectId, projectId),
            inArray(migrationPreviewDecisions.validationRunId, runIds),
          ),
        )
        .limit(validationHistoryLimit),
      Promise.all(
        runRows.map((run) =>
          this.database
            .select({
              validationRunId: validationIssues.validationRunId,
              validationRuleId: validationIssues.validationRuleId,
              rowNumber: validationIssues.rowNumber,
              fieldKey: validationIssues.fieldKey,
              severity: validationIssues.severity,
              ruleKind: validationRules.ruleKind,
              ruleField: validationRules.fieldKey,
            })
            .from(validationIssues)
            .innerJoin(
              validationRules,
              and(
                eq(validationRules.workspaceId, validationIssues.workspaceId),
                eq(validationRules.projectId, validationIssues.projectId),
                eq(
                  validationRules.validationRunId,
                  validationIssues.validationRunId,
                ),
                eq(validationRules.id, validationIssues.validationRuleId),
              ),
            )
            .where(
              and(
                eq(validationIssues.workspaceId, workspaceId),
                eq(validationIssues.projectId, projectId),
                eq(validationIssues.validationRunId, run.id),
              ),
            )
            .orderBy(
              asc(validationIssues.rowNumber),
              asc(validationIssues.fieldKey),
              asc(validationIssues.id),
            )
            .limit(
              Math.min(
                parseLimits(run.configuredLimits)?.previewIssues ??
                  validationIssuePreviewLimit,
                validationIssuePreviewLimit,
              ),
            ),
        ),
      ),
    ]);
    const issueRows = issuePages.flat();
    const summaries: PrivateValidationRunSummary[] = [];
    for (const run of runRows) {
      const pins = pinsFromRun(run);
      const preview = previewRows.find((row) => row.validationRunId === run.id);
      if (
        pins === null ||
        preview === undefined ||
        run.actorUserId === null ||
        run.completedAt === null ||
        run.evidenceDigest === null ||
        !digestPattern.test(run.evidenceDigest)
      )
        continue;
      const issues = issueRows
        .filter((row) => row.validationRunId === run.id)
        .map((row) => ({
          ruleId: row.validationRuleId,
          rowNumber: row.rowNumber,
          field: row.fieldKey,
          severity: row.severity,
          message: `${row.ruleKind} validation failed for ${row.ruleField}.`,
          safeValue: '[redacted]',
          disposition: 'open' as const,
        }));
      const ruleCount =
        ruleCountRows.find((row) => row.validationRunId === run.id)?.total ?? 0;
      const issueCounts = { warning: 0, error: 0, blocker: 0 };
      for (const countRow of issueCountRows) {
        if (countRow.validationRunId === run.id)
          issueCounts[countRow.severity] = countRow.total;
      }
      const decision = decisionRows.find((row) => row.previewId === preview.id);
      const exceptions = Array.isArray(preview.exceptions)
        ? preview.exceptions
            .filter(
              (entry): entry is { rowNumber: number; reason: string } =>
                typeof entry === 'object' &&
                entry !== null &&
                Number.isSafeInteger(
                  (entry as Record<string, unknown>).rowNumber,
                ) &&
                typeof (entry as Record<string, unknown>).reason === 'string',
            )
            .map((entry) => ({
              rowNumber: entry.rowNumber,
              reason: entry.reason,
            }))
        : [];
      summaries.push({
        id: entityId<'validation-run'>(run.id),
        previewId: entityId<'migration-preview'>(preview.id),
        evidenceDigest: run.evidenceDigest,
        pins,
        ruleCount,
        issues,
        issueCounts,
        reconciliation: {
          inputRows: preview.inputRows,
          acceptedRows: preview.acceptedRows,
          rejectedRows: preview.rejectedRows,
          intentionallySkippedRows: preview.skippedRows,
          duplicateRows: preview.duplicateRows,
          warningRows: preview.warningRows,
          exceptionRows: preview.exceptionRows,
          blockingIssueRows: preview.blockingIssueRows,
        },
        skipped: exceptions,
        startedAt: run.executedAt.toISOString(),
        completedAt: run.completedAt.toISOString(),
        durationMs: run.durationMs,
        actorUserId: entityId<'user'>(run.actorUserId),
        decision:
          decision === undefined || decision.actorUserId === null
            ? null
            : {
                id: entityId<'migration-preview-decision'>(decision.id),
                outcome: decision.outcome,
                statement: decision.statement,
                decidedAt: decision.decidedAt.toISOString(),
                actorUserId: entityId<'user'>(decision.actorUserId),
                actorRole: decision.actorRole,
                eligibleForSimulatedImport: decision.eligibleForSimulatedImport,
              },
      });
    }
    return {
      projectId: mappingWorkspace.projectId,
      projectName: mappingWorkspace.projectName,
      publishedMappings: mappingWorkspace.mappings.filter(
        (mapping) => mapping.status === 'published',
      ),
      historyLimit: validationHistoryLimit,
      historyCursor: before
        ? encodePrivateValidationHistoryCursor(before)
        : null,
      nextHistoryCursor,
      runs: summaries,
    };
  }

  async loadRunSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    mappingSetId: EntityId<'mapping-set'>,
    expectedMappingRecordVersion: number,
    limits: ValidationEvidencePins['limits'],
  ): Promise<PrivateValidationRunSource | null> {
    const source = await new PostgresPrivateMappingRepository(
      this.database,
    ).loadPreviewSource(
      workspaceId,
      projectId,
      mappingSetId,
      expectedMappingRecordVersion,
    );
    if (
      source === null ||
      source.mapping.status !== 'published' ||
      source.pins.targetSchemaStatus !== 'published'
    )
      return null;
    const [target] = await this.database
      .select()
      .from(targetObjects)
      .where(
        and(
          eq(targetObjects.workspaceId, workspaceId),
          eq(targetObjects.projectId, projectId),
          eq(targetObjects.id, source.pins.targetObjectId),
          eq(targetObjects.status, 'published'),
        ),
      )
      .limit(1);
    if (target === undefined) return null;
    const [upload] = await this.database
      .select({ rowCount: dataUploads.rowCount })
      .from(dataUploads)
      .where(
        and(
          eq(dataUploads.workspaceId, workspaceId),
          eq(dataUploads.projectId, projectId),
          eq(dataUploads.id, source.pins.uploadId),
          eq(dataUploads.status, 'validated'),
          gt(dataUploads.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (upload?.rowCount === null || upload?.rowCount === undefined)
      return null;
    const fields = await this.database
      .select()
      .from(targetFields)
      .where(
        and(
          eq(targetFields.workspaceId, workspaceId),
          eq(targetFields.projectId, projectId),
          eq(targetFields.targetObjectId, target.id),
        ),
      )
      .orderBy(asc(targetFields.sortOrder));
    const parsedFields = fields.map((field) => ({
      field,
      validationPolicy: normalizeTargetFieldValidationPolicy(
        field.validationPolicy,
      ),
    }));
    if (parsedFields.some(({ validationPolicy }) => validationPolicy === null))
      return null;
    const schema: PrivateTargetSchema = {
      id: entityId<'target-object'>(target.id),
      key: source.mapping.targetObjectKey,
      name: target.name,
      versionNumber: target.versionNumber,
      status: target.status,
      publishedAt: target.publishedAt?.toISOString() ?? null,
      fields: parsedFields.map(({ field, validationPolicy }) => ({
        key: field.key,
        label: field.label,
        dataType: field.dataType,
        required: field.required,
        referenceObjectKey: field.referenceObjectKey as
          PrivateTargetSchema['key'] | null,
        validationPolicy: validationPolicy!,
      })),
      version: target.version,
    };
    return {
      storageKey: source.storageKey,
      expectedInputRows: upload.rowCount,
      mapping: source.mapping,
      schema,
      pins: {
        uploadId: source.pins.uploadId,
        uploadChecksum: source.pins.uploadChecksum,
        uploadVersion: source.pins.uploadVersion,
        targetSchemaId: source.pins.targetObjectId,
        targetSchemaVersion: source.pins.targetSchemaVersion,
        targetSchemaRecordVersion: source.pins.targetSchemaRecordVersion,
        mappingSetId: source.pins.mappingSetId,
        mappingVersion: source.pins.mappingVersion,
        mappingRecordVersion: source.pins.mappingRecordVersion,
        transformPolicyVersion: 1,
        validationPolicyVersion: 1,
        validatorVersion: 1,
        limits,
      },
    };
  }

  async persistRun(
    input: Parameters<PrivateValidationRepository['persistRun']>[0],
  ): Promise<PrivateValidationMutationResult> {
    const startedAt = new Date(input.startedAt).getTime();
    const completedAt = new Date(input.completedAt).getTime();
    const expectedDigest = privateValidationEvidenceDigest({
      evidence: input.evidence,
      actorUserId: input.actorUserId,
      startedAt: input.startedAt,
      completedAt: input.completedAt,
    });
    if (
      !digestPattern.test(input.evidenceDigest) ||
      input.evidenceDigest !== expectedDigest ||
      !validationEvidenceIsInternallyConsistent(input.evidence) ||
      !Number.isFinite(startedAt) ||
      !Number.isFinite(completedAt) ||
      completedAt < startedAt ||
      input.durationMs !== completedAt - startedAt ||
      input.occurredAt !== input.completedAt
    )
      return { ok: false, reason: 'invalid-evidence' };
    return this.database.transaction(async (transaction) => {
      const project = await scopedPrivateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [current] = await transaction
        .select({
          mapping: mappingSets,
          upload: dataUploads,
          target: targetObjects,
        })
        .from(mappingSets)
        .innerJoin(
          dataUploads,
          and(
            eq(dataUploads.workspaceId, mappingSets.workspaceId),
            eq(dataUploads.projectId, mappingSets.projectId),
            eq(dataUploads.id, mappingSets.dataUploadId),
          ),
        )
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
            eq(mappingSets.workspaceId, input.workspaceId),
            eq(mappingSets.projectId, input.projectId),
            eq(mappingSets.id, input.evidence.pins.mappingSetId),
          ),
        )
        .for('update')
        .limit(1);
      if (current === undefined) return { ok: false, reason: 'not-found' };
      const pins = input.evidence.pins;
      const sourceCurrent =
        current.mapping.status === 'published' &&
        current.mapping.version === pins.mappingRecordVersion &&
        current.mapping.versionNumber === pins.mappingVersion &&
        current.mapping.uploadChecksum === pins.uploadChecksum &&
        current.upload.id === pins.uploadId &&
        current.upload.version === pins.uploadVersion &&
        current.upload.status === 'validated' &&
        current.upload.checksum === pins.uploadChecksum &&
        current.upload.rowCount === input.evidence.reconciliation.inputRows &&
        current.upload.expiresAt.getTime() >
          new Date(input.completedAt).getTime() &&
        current.target.id === pins.targetSchemaId &&
        current.target.status === 'published' &&
        current.target.versionNumber === pins.targetSchemaVersion &&
        current.target.version === pins.targetSchemaRecordVersion;
      if (!sourceCurrent) return { ok: false, reason: 'source-unavailable' };
      await transaction.insert(validationRuns).values({
        id: input.validationRunId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        mappingSetId: pins.mappingSetId,
        dataUploadId: pins.uploadId,
        uploadChecksum: pins.uploadChecksum,
        uploadRecordVersion: pins.uploadVersion,
        targetObjectId: pins.targetSchemaId,
        targetSchemaVersion: pins.targetSchemaVersion,
        targetSchemaRecordVersion: pins.targetSchemaRecordVersion,
        mappingSetVersion: pins.mappingVersion,
        mappingRecordVersion: pins.mappingRecordVersion,
        transformPolicyVersion: pins.transformPolicyVersion,
        validationPolicyVersion: pins.validationPolicyVersion,
        validatorVersion: pins.validatorVersion,
        configuredLimits: pins.limits,
        actorUserId: input.actorUserId,
        inputRows: input.evidence.reconciliation.inputRows,
        durationMs: input.durationMs,
        executedAt: new Date(input.startedAt),
        completedAt: new Date(input.completedAt),
        evidenceDigest: input.evidenceDigest,
        createdAt: new Date(input.completedAt),
      });
      if (input.evidence.rules.length > 0)
        await transaction.insert(validationRules).values(
          input.evidence.rules.map((rule) => ({
            id: `${input.validationRunId}:${rule.id}`,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            validationRunId: input.validationRunId,
            fieldKey: rule.field,
            ruleKind: rule.kind,
            severity: rule.severity,
            configuration:
              rule.parameter === undefined ? {} : { parameter: rule.parameter },
            createdAt: new Date(input.completedAt),
          })),
        );
      if (input.evidence.issues.length > 0) {
        const issueValues = input.evidence.issues.map((issue) => ({
          id: deterministicId<'validation-issue'>(
            'validation-issue',
            `${input.validationRunId}:${issue.ruleId}:${issue.rowNumber}:${issue.field}`,
          ),
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          validationRunId: input.validationRunId,
          validationRuleId: `${input.validationRunId}:${issue.ruleId}`,
          rowNumber: issue.rowNumber,
          fieldKey: issue.field,
          severity: issue.severity,
          disposition: issue.disposition,
          safePreview: issue.safeValue,
          message: issue.message,
          createdAt: new Date(input.completedAt),
        }));
        for (const chunk of chunkPrivateValidationIssues(issueValues))
          await transaction.insert(validationIssues).values([...chunk]);
      }
      const counts = input.evidence.reconciliation;
      await transaction.insert(migrationPreviews).values({
        id: input.migrationPreviewId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        validationRunId: input.validationRunId,
        sourceChecksum: pins.uploadChecksum,
        targetSchemaVersion: pins.targetSchemaVersion,
        mappingSetVersion: pins.mappingVersion,
        validatorVersion: pins.validatorVersion,
        inputRows: counts.inputRows,
        acceptedRows: counts.acceptedRows,
        rejectedRows: counts.rejectedRows,
        skippedRows: counts.intentionallySkippedRows,
        duplicateRows: counts.duplicateRows,
        warningRows: counts.warningRows,
        exceptionRows: counts.exceptionRows,
        blockingIssueRows: counts.blockingIssueRows,
        evidenceDigest: input.evidenceDigest,
        exceptions: input.evidence.skipped,
        createdAt: new Date(input.completedAt),
      });
      await insertAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorUserId: input.actorUserId,
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'validation-run.completed',
        entityType: 'validation-run',
        entityId: input.validationRunId,
        afterSummary: {
          status: 'completed',
          outcome: counts.blockingIssueRows === 0 ? 'clear' : 'blocked',
          version: pins.validatorVersion,
        },
      });
      return { ok: true };
    });
  }

  async decidePreview(
    input: Parameters<PrivateValidationRepository['decidePreview']>[0],
  ): Promise<PrivateValidationMutationResult> {
    return this.database.transaction(async (transaction) => {
      const project = await scopedPrivateProject(
        transaction,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [row] = await transaction
        .select({
          preview: migrationPreviews,
          run: validationRuns,
          mapping: mappingSets,
          target: targetObjects,
          upload: dataUploads,
        })
        .from(migrationPreviews)
        .innerJoin(
          validationRuns,
          and(
            eq(validationRuns.workspaceId, migrationPreviews.workspaceId),
            eq(validationRuns.projectId, migrationPreviews.projectId),
            eq(validationRuns.id, migrationPreviews.validationRunId),
          ),
        )
        .innerJoin(
          mappingSets,
          and(
            eq(mappingSets.workspaceId, validationRuns.workspaceId),
            eq(mappingSets.projectId, validationRuns.projectId),
            eq(mappingSets.id, validationRuns.mappingSetId),
          ),
        )
        .innerJoin(
          targetObjects,
          and(
            eq(targetObjects.workspaceId, validationRuns.workspaceId),
            eq(targetObjects.projectId, validationRuns.projectId),
            eq(targetObjects.id, validationRuns.targetObjectId),
          ),
        )
        .innerJoin(
          dataUploads,
          and(
            eq(dataUploads.workspaceId, validationRuns.workspaceId),
            eq(dataUploads.projectId, validationRuns.projectId),
            eq(dataUploads.id, validationRuns.dataUploadId),
          ),
        )
        .where(
          and(
            eq(migrationPreviews.workspaceId, input.workspaceId),
            eq(migrationPreviews.projectId, input.projectId),
            eq(migrationPreviews.id, input.previewId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { ok: false, reason: 'not-found' };
      const [prior] = await transaction
        .select({ id: migrationPreviewDecisions.id })
        .from(migrationPreviewDecisions)
        .where(
          and(
            eq(migrationPreviewDecisions.workspaceId, input.workspaceId),
            eq(migrationPreviewDecisions.projectId, input.projectId),
            eq(migrationPreviewDecisions.previewId, input.previewId),
          ),
        )
        .limit(1);
      const [blockingIssue] = await transaction
        .select({ id: validationIssues.id })
        .from(validationIssues)
        .where(
          and(
            eq(validationIssues.workspaceId, input.workspaceId),
            eq(validationIssues.projectId, input.projectId),
            eq(validationIssues.validationRunId, row.run.id),
            or(
              eq(validationIssues.severity, 'error'),
              eq(validationIssues.severity, 'blocker'),
            ),
          ),
        )
        .limit(1);
      const pins = pinsFromRun(row.run);
      if (pins === null || row.run.evidenceDigest === null)
        return { ok: false, reason: 'invalid-evidence' };
      const currentPins: ValidationEvidencePins = {
        ...pins,
        uploadVersion: row.upload.version,
        targetSchemaVersion: row.target.versionNumber,
        targetSchemaRecordVersion: row.target.version,
        mappingVersion: row.mapping.versionNumber,
        mappingRecordVersion: row.mapping.version,
      };
      const sourceAccessible =
        row.mapping.status === 'published' &&
        row.target.status === 'published' &&
        row.upload.status === 'validated' &&
        row.upload.checksum === row.run.uploadChecksum &&
        row.preview.evidenceDigest === row.run.evidenceDigest &&
        row.upload.expiresAt.getTime() > new Date(input.occurredAt).getTime();
      const blockingIssueRows =
        blockingIssue === undefined && row.preview.rejectedRows === 0
          ? row.preview.blockingIssueRows
          : Math.max(1, row.preview.blockingIssueRows);
      const decision = evaluatePrivatePreviewDecision({
        outcome: input.outcome,
        statement: input.statement,
        evidencePins: pins,
        currentPins,
        balanced:
          row.preview.inputRows ===
          row.preview.acceptedRows +
            row.preview.rejectedRows +
            row.preview.skippedRows,
        blockingIssueRows,
        sourceAccessible,
        priorDecision: prior !== undefined,
      });
      if (!decision.ok)
        return {
          ok: false,
          reason:
            decision.error.code === 'invalid-transition'
              ? 'already-decided'
              : blockingIssueRows > 0
                ? 'blocking-issues'
                : sourceAccessible
                  ? 'preview-stale'
                  : 'source-unavailable',
        };
      await transaction.insert(migrationPreviewDecisions).values({
        id: input.decisionId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        previewId: input.previewId,
        validationRunId: row.run.id,
        outcome: input.outcome,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        statement: input.statement.trim(),
        decidedAt: new Date(input.occurredAt),
        evidenceDigest: row.run.evidenceDigest,
        eligibleForSimulatedImport: decision.value.eligibleForSimulatedImport,
        evidence: {
          validationRunId: row.run.id,
          evidenceDigest: row.run.evidenceDigest,
          pins,
        },
        createdAt: new Date(input.occurredAt),
      });
      await insertAudit(transaction, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorUserId: input.actorUserId,
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: `migration-preview.${input.outcome}`,
        entityType: 'migration-preview',
        entityId: input.previewId,
        afterSummary: {
          decision: input.outcome,
          approved: input.outcome === 'approved',
          status: decision.value.eligibleForSimulatedImport
            ? 'eligible-for-simulated-import'
            : 'rejected',
        },
      });
      return { ok: true };
    });
  }
}
