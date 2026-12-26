import { createHash } from 'node:crypto';

import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  isNull,
  lte,
  ne,
  or,
} from 'drizzle-orm';

import {
  entityId,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import {
  INTERIM_EXPORT_BYTE_LIMIT,
  INTERIM_EXPORT_FORMAT_VERSION,
  INTERIM_EXPORT_HISTORY_LIMIT,
  INTERIM_EXPORT_RECORD_LIMIT,
  INTERIM_EXPORT_REQUESTS_PER_HOUR,
  interimExportKinds,
  interimExportStatuses,
  isBalancedApprovedReconciliation,
  isOpaqueDownloadReference,
  isOpaqueExportObjectKey,
  simulatedImportResult,
  type InterimExportKind,
  type InterimExportStatus,
} from '../../domain/import-export-lifecycle';
import { privateValidationLimitsAreValid } from '../../domain/private-validation';
import type {
  InterimExportSource,
  PrivateImportExportMutationResult,
  PrivateImportExportRepository,
} from '../../modules/data-migration/private-import-export-repository';
import { PostgresPrivateIntegrationReadinessRepository } from './private-integration-readiness-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  dataUploads,
  implementationProjects,
  interimExports,
  mappingSets,
  migrationPreviewDecisions,
  migrationPreviews,
  simulatedImportRuns,
  targetObjects,
  validationRuns,
  workspaces,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];

function digest(value: unknown): string {
  return `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
}

function postgresJsonbText(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value))
    return `[${value.map(postgresJsonbText).join(', ')}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(
      ([left], [right]) =>
        left.length - right.length || left.localeCompare(right),
    )
    .map(
      ([key, entry]) => `${JSON.stringify(key)}: ${postgresJsonbText(entry)}`,
    )
    .join(', ')}}`;
}

function sourceDigest(value: unknown): string {
  return `sha256:${createHash('sha256').update(postgresJsonbText(value)).digest('hex')}`;
}

function validDigest(value: string | null): value is string {
  return value !== null && /^sha256:[0-9a-f]{64}$/u.test(value);
}

const validationPinKeys = [
  'limits',
  'mappingRecordVersion',
  'mappingSetId',
  'mappingVersion',
  'targetSchemaId',
  'targetSchemaRecordVersion',
  'targetSchemaVersion',
  'transformPolicyVersion',
  'uploadChecksum',
  'uploadId',
  'uploadVersion',
  'validationPolicyVersion',
  'validatorVersion',
] as const;

function exactValidationPinsMatch(
  value: unknown,
  run: typeof validationRuns.$inferSelect,
): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const pins = value as Record<string, unknown>;
  if (
    Object.keys(pins).sort().join('\u0000') !== validationPinKeys.join('\u0000')
  )
    return false;
  const limits = pins.limits;
  if (
    typeof limits !== 'object' ||
    limits === null ||
    Array.isArray(limits) ||
    typeof run.configuredLimits !== 'object' ||
    run.configuredLimits === null ||
    Array.isArray(run.configuredLimits) ||
    JSON.stringify(
      Object.fromEntries(
        Object.entries(limits).sort(([left], [right]) =>
          left.localeCompare(right),
        ),
      ),
    ) !==
      JSON.stringify(
        Object.fromEntries(
          Object.entries(run.configuredLimits as Record<string, unknown>).sort(
            ([left], [right]) => left.localeCompare(right),
          ),
        ),
      )
  )
    return false;
  return (
    pins.uploadId === run.dataUploadId &&
    pins.uploadChecksum === run.uploadChecksum &&
    pins.uploadVersion === run.uploadRecordVersion &&
    pins.targetSchemaId === run.targetObjectId &&
    pins.targetSchemaVersion === run.targetSchemaVersion &&
    pins.targetSchemaRecordVersion === run.targetSchemaRecordVersion &&
    pins.mappingSetId === run.mappingSetId &&
    pins.mappingVersion === run.mappingSetVersion &&
    pins.mappingRecordVersion === run.mappingRecordVersion &&
    pins.transformPolicyVersion === run.transformPolicyVersion &&
    pins.validationPolicyVersion === run.validationPolicyVersion &&
    pins.validatorVersion === run.validatorVersion
  );
}

function parseKind(value: string): InterimExportKind {
  if (interimExportKinds.includes(value as InterimExportKind))
    return value as InterimExportKind;
  throw new Error('Stored export kind is invalid.');
}

function parseStatus(value: string): InterimExportStatus {
  if (interimExportStatuses.includes(value as InterimExportStatus))
    return value as InterimExportStatus;
  throw new Error('Stored export status is invalid.');
}

async function scopedProject(
  database: LaunchPathDatabase | Transaction,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
  lock = false,
) {
  const query = database
    .select({
      id: implementationProjects.id,
      slug: implementationProjects.slug,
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
    )
    .limit(1);
  const rows = lock ? await query.for('update') : await query;
  return rows[0];
}

async function insertAudit(
  tx: Transaction,
  input: Readonly<{
    id: EntityId<'audit-event'>;
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    actorId: string;
    actorKind: 'authenticated-member' | 'system';
    occurredAt: string;
    correlationId: string;
    action: string;
    entityType: string;
    entityId: string;
    after: Readonly<Record<string, string | number | boolean>>;
  }>,
) {
  if (input.actorKind === 'authenticated-member')
    await confirmMember(tx, input.workspaceId, input.actorId, input.action);
  await tx.insert(auditEvents).values({
    id: input.id,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    actorId: input.actorId,
    actorKind: input.actorKind,
    occurredAt: new Date(input.occurredAt),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    correlationId: input.correlationId,
    source: input.actorKind === 'system' ? 'scheduled-job' : 'application',
    afterSummary: input.after,
  });
}

export class PostgresPrivateImportExportRepository implements PrivateImportExportRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    now: Date,
  ) {
    const project = await scopedProject(this.database, workspaceId, projectId);
    if (
      project === undefined ||
      project.isCanonicalSeed ||
      project.slug === null
    )
      return null;
    const [eligible, imports, exports] = await Promise.all([
      this.database
        .select({
          previewId: migrationPreviews.id,
          decisionId: migrationPreviewDecisions.id,
          inputRows: migrationPreviews.inputRows,
          acceptedRows: migrationPreviews.acceptedRows,
          skippedRows: migrationPreviews.skippedRows,
          decidedAt: migrationPreviewDecisions.decidedAt,
        })
        .from(migrationPreviewDecisions)
        .innerJoin(
          migrationPreviews,
          and(
            eq(
              migrationPreviews.workspaceId,
              migrationPreviewDecisions.workspaceId,
            ),
            eq(
              migrationPreviews.projectId,
              migrationPreviewDecisions.projectId,
            ),
            eq(migrationPreviews.id, migrationPreviewDecisions.previewId),
          ),
        )
        .leftJoin(
          simulatedImportRuns,
          eq(simulatedImportRuns.decisionId, migrationPreviewDecisions.id),
        )
        .where(
          and(
            eq(migrationPreviewDecisions.workspaceId, workspaceId),
            eq(migrationPreviewDecisions.projectId, projectId),
            eq(migrationPreviewDecisions.outcome, 'approved'),
            eq(migrationPreviewDecisions.eligibleForSimulatedImport, true),
            isNull(simulatedImportRuns.id),
          ),
        )
        .orderBy(desc(migrationPreviewDecisions.decidedAt))
        .limit(INTERIM_EXPORT_HISTORY_LIMIT),
      this.database
        .select()
        .from(simulatedImportRuns)
        .where(
          and(
            eq(simulatedImportRuns.workspaceId, workspaceId),
            eq(simulatedImportRuns.projectId, projectId),
          ),
        )
        .orderBy(
          desc(simulatedImportRuns.completedAt),
          desc(simulatedImportRuns.id),
        )
        .limit(INTERIM_EXPORT_HISTORY_LIMIT),
      this.database
        .select()
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, workspaceId),
            eq(interimExports.projectId, projectId),
          ),
        )
        .orderBy(desc(interimExports.generatedAt), desc(interimExports.id))
        .limit(INTERIM_EXPORT_HISTORY_LIMIT),
    ]);
    return {
      projectId,
      projectName: project.name,
      projectSlug: project.slug,
      projectVersion: project.version,
      eligiblePreviews: eligible.map((row) => ({
        previewId: entityId<'migration-preview'>(row.previewId),
        decisionId: entityId<'migration-preview-decision'>(row.decisionId),
        inputRows: row.inputRows,
        acceptedRows: row.acceptedRows,
        skippedRows: row.skippedRows,
        decidedAt: row.decidedAt.toISOString(),
      })),
      imports: imports.map((row) => ({
        id: entityId<'simulated-import-run'>(row.id),
        previewId: entityId<'migration-preview'>(row.previewId),
        decisionId: entityId<'migration-preview-decision'>(row.decisionId),
        validationRunId: entityId<'validation-run'>(row.validationRunId),
        outcome: 'completed' as const,
        inputRows: row.inputRows,
        simulatedRows: row.simulatedRows,
        skippedRows: row.skippedRows,
        policyVersion: row.policyVersion,
        resultVersion: row.resultVersion,
        evidenceDigest: row.evidenceDigest,
        actorUserId: entityId<'user'>(row.actorUserId),
        startedAt: row.startedAt.toISOString(),
        completedAt: row.completedAt.toISOString(),
      })),
      exports: exports.map((row) => ({
        id: entityId<'interim-export'>(row.id),
        kind: parseKind(row.kind),
        status:
          row.status === 'available' && row.expiresAt <= now
            ? 'expired'
            : parseStatus(row.status),
        projectVersion: row.projectVersion,
        formatVersion: row.formatVersion,
        recordCount: row.recordCount,
        byteCount: row.byteCount,
        safeFilename: row.safeFilename,
        downloadReference: null,
        generatedAt: row.generatedAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        revokedAt: row.revokedAt?.toISOString() ?? null,
        deletedAt: row.deletedAt?.toISOString() ?? null,
        version: row.version,
      })),
    };
  }

  async simulateImport(
    input: Parameters<PrivateImportExportRepository['simulateImport']>[0],
  ): Promise<PrivateImportExportMutationResult> {
    return this.database.transaction(async (tx) => {
      const project = await scopedProject(
        tx,
        input.workspaceId,
        input.projectId,
        true,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [row] = await tx
        .select({
          decision: migrationPreviewDecisions,
          preview: migrationPreviews,
          run: validationRuns,
          upload: dataUploads,
          mapping: mappingSets,
          target: targetObjects,
        })
        .from(migrationPreviewDecisions)
        .innerJoin(
          migrationPreviews,
          and(
            eq(
              migrationPreviews.workspaceId,
              migrationPreviewDecisions.workspaceId,
            ),
            eq(
              migrationPreviews.projectId,
              migrationPreviewDecisions.projectId,
            ),
            eq(migrationPreviews.id, migrationPreviewDecisions.previewId),
          ),
        )
        .innerJoin(
          validationRuns,
          and(
            eq(validationRuns.workspaceId, migrationPreviews.workspaceId),
            eq(validationRuns.projectId, migrationPreviews.projectId),
            eq(validationRuns.id, migrationPreviews.validationRunId),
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
        .where(
          and(
            eq(migrationPreviewDecisions.workspaceId, input.workspaceId),
            eq(migrationPreviewDecisions.projectId, input.projectId),
            eq(migrationPreviewDecisions.previewId, input.previewId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { ok: false, reason: 'not-found' };
      const [prior] = await tx
        .select({ id: simulatedImportRuns.id })
        .from(simulatedImportRuns)
        .where(eq(simulatedImportRuns.previewId, input.previewId))
        .limit(1);
      if (prior !== undefined) return { ok: false, reason: 'already-imported' };
      if (
        row.decision.outcome !== 'approved' ||
        !row.decision.eligibleForSimulatedImport
      )
        return { ok: false, reason: 'preview-rejected' };
      const limits = row.run.configuredLimits as Record<string, number> | null;
      const evidence = row.decision.evidence as Record<string, unknown>;
      const balanced = isBalancedApprovedReconciliation({
        inputRows: row.preview.inputRows,
        acceptedRows: row.preview.acceptedRows,
        rejectedRows: row.preview.rejectedRows,
        skippedRows: row.preview.skippedRows,
        blockingIssueRows: row.preview.blockingIssueRows,
      });
      if (
        row.decision.validationRunId !== row.run.id ||
        row.preview.validationRunId !== row.run.id ||
        !validDigest(row.run.evidenceDigest) ||
        row.preview.evidenceDigest !== row.run.evidenceDigest ||
        row.decision.evidenceDigest !== row.run.evidenceDigest ||
        evidence.validationRunId !== row.run.id ||
        evidence.evidenceDigest !== row.run.evidenceDigest ||
        !exactValidationPinsMatch(evidence.pins, row.run) ||
        row.preview.sourceChecksum !== row.run.uploadChecksum ||
        row.preview.targetSchemaVersion !== row.run.targetSchemaVersion ||
        row.preview.mappingSetVersion !== row.run.mappingSetVersion ||
        row.preview.validatorVersion !== row.run.validatorVersion ||
        limits === null ||
        !privateValidationLimitsAreValid(limits as never) ||
        !balanced
      )
        return { ok: false, reason: 'invalid-evidence' };
      const occurredAt = new Date(input.occurredAt);
      const current =
        row.upload.status === 'validated' &&
        row.upload.expiresAt > occurredAt &&
        row.upload.id === row.run.dataUploadId &&
        row.upload.checksum === row.run.uploadChecksum &&
        row.upload.version === row.run.uploadRecordVersion &&
        row.mapping.status === 'published' &&
        row.mapping.version === row.run.mappingRecordVersion &&
        row.mapping.versionNumber === row.run.mappingSetVersion &&
        row.mapping.dataUploadId === row.run.dataUploadId &&
        row.mapping.targetObjectId === row.run.targetObjectId &&
        row.mapping.uploadChecksum === row.run.uploadChecksum &&
        row.target.status === 'published' &&
        row.target.version === row.run.targetSchemaRecordVersion &&
        row.target.versionNumber === row.run.targetSchemaVersion &&
        row.run.transformPolicyVersion === 1 &&
        row.run.validationPolicyVersion === 1 &&
        row.run.validatorVersion === 1;
      if (!current) return { ok: false, reason: 'preview-stale' };
      const [newer] = await tx
        .select({ id: validationRuns.id })
        .from(validationRuns)
        .where(
          and(
            eq(validationRuns.workspaceId, input.workspaceId),
            eq(validationRuns.projectId, input.projectId),
            eq(validationRuns.mappingSetId, row.run.mappingSetId),
            or(
              gt(validationRuns.executedAt, row.run.executedAt),
              and(
                eq(validationRuns.executedAt, row.run.executedAt),
                ne(validationRuns.id, row.run.id),
              ),
            ),
          ),
        )
        .limit(1);
      if (newer !== undefined)
        return { ok: false, reason: 'preview-superseded' };
      const result = simulatedImportResult({
        inputRows: row.preview.inputRows,
        acceptedRows: row.preview.acceptedRows,
        rejectedRows: row.preview.rejectedRows,
        skippedRows: row.preview.skippedRows,
        blockingIssueRows: row.preview.blockingIssueRows,
      });
      const evidenceDigest = digest({
        upload: [
          row.run.dataUploadId,
          row.run.uploadChecksum,
          row.run.uploadRecordVersion,
        ],
        schema: [
          row.run.targetObjectId,
          row.run.targetSchemaVersion,
          row.run.targetSchemaRecordVersion,
        ],
        mapping: [
          row.run.mappingSetId,
          row.run.mappingSetVersion,
          row.run.mappingRecordVersion,
        ],
        policies: [
          row.run.transformPolicyVersion,
          row.run.validationPolicyVersion,
          row.run.validatorVersion,
        ],
        configuredLimits: row.run.configuredLimits,
        validation: [row.run.id, row.run.evidenceDigest],
        preview: [row.preview.id, row.preview.evidenceDigest],
        approval: [
          row.decision.id,
          row.decision.evidenceDigest,
          row.decision.decidedAt.toISOString(),
        ],
        reconciliation: [
          row.preview.inputRows,
          row.preview.acceptedRows,
          row.preview.rejectedRows,
          row.preview.skippedRows,
          row.preview.blockingIssueRows,
        ],
        result,
      });
      await tx.insert(simulatedImportRuns).values({
        id: input.importId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        previewId: row.preview.id,
        decisionId: row.decision.id,
        validationRunId: row.run.id,
        dataUploadId: row.run.dataUploadId!,
        uploadChecksum: row.run.uploadChecksum!,
        uploadRecordVersion: row.run.uploadRecordVersion!,
        targetObjectId: row.run.targetObjectId!,
        targetSchemaVersion: row.run.targetSchemaVersion!,
        targetSchemaRecordVersion: row.run.targetSchemaRecordVersion!,
        mappingSetId: row.run.mappingSetId,
        mappingSetVersion: row.run.mappingSetVersion!,
        mappingRecordVersion: row.run.mappingRecordVersion!,
        transformPolicyVersion: row.run.transformPolicyVersion!,
        validationPolicyVersion: row.run.validationPolicyVersion!,
        validatorVersion: row.run.validatorVersion,
        configuredLimits: row.run.configuredLimits!,
        inputRows: row.preview.inputRows,
        simulatedRows: result.simulatedRows,
        skippedRows: result.skippedRows,
        policyVersion: result.policyVersion,
        resultVersion: result.resultVersion,
        outcome: result.outcome,
        evidenceDigest,
        actorUserId: input.actorUserId,
        startedAt: new Date(input.startedAt),
        completedAt: new Date(input.completedAt),
        createdAt: new Date(input.completedAt),
      });
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorUserId,
        actorKind: 'authenticated-member',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'simulated-import.completed',
        entityType: 'simulated-import-run',
        entityId: input.importId,
        after: {
          status: 'completed',
          outcome: 'simulated-only',
          version: result.resultVersion,
        },
      });
      return { ok: true };
    });
  }

  async loadExportSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    kind: InterimExportKind,
  ): Promise<InterimExportSource | null> {
    const project = await scopedProject(this.database, workspaceId, projectId);
    if (
      project === undefined ||
      project.isCanonicalSeed ||
      project.slug === null
    )
      return null;
    if (kind === 'data-evidence') {
      const rows = await this.database
        .select({
          id: simulatedImportRuns.id,
          outcome: simulatedImportRuns.outcome,
          inputRows: simulatedImportRuns.inputRows,
          simulatedRows: simulatedImportRuns.simulatedRows,
          skippedRows: simulatedImportRuns.skippedRows,
          policyVersion: simulatedImportRuns.policyVersion,
          resultVersion: simulatedImportRuns.resultVersion,
          completedAt: simulatedImportRuns.completedAt,
          evidenceDigest: simulatedImportRuns.evidenceDigest,
        })
        .from(simulatedImportRuns)
        .where(
          and(
            eq(simulatedImportRuns.workspaceId, workspaceId),
            eq(simulatedImportRuns.projectId, projectId),
          ),
        )
        .orderBy(
          desc(simulatedImportRuns.completedAt),
          desc(simulatedImportRuns.id),
        )
        .limit(INTERIM_EXPORT_RECORD_LIMIT);
      const exportRows = rows.map((row) => ({
        outcome: row.outcome,
        input_rows: row.inputRows,
        simulated_rows: row.simulatedRows,
        skipped_rows: row.skippedRows,
        policy_version: row.policyVersion,
        result_version: row.resultVersion,
        completed_at: row.completedAt.toISOString(),
        evidence_digest: row.evidenceDigest,
      }));
      const sourceSnapshot = {
        kind,
        projectVersion: project.version,
        evidence: rows.map((row) => [
          row.id,
          row.evidenceDigest,
          row.resultVersion,
        ]),
      };
      return {
        projectSlug: project.slug,
        projectVersion: project.version,
        columns: [
          'outcome',
          'input_rows',
          'simulated_rows',
          'skipped_rows',
          'policy_version',
          'result_version',
          'completed_at',
          'evidence_digest',
        ],
        rows: exportRows,
        sourceSnapshot,
        sourceDigest: sourceDigest(sourceSnapshot),
      };
    }
    const workspace = await new PostgresPrivateIntegrationReadinessRepository(
      this.database,
    ).load(workspaceId, projectId);
    if (workspace === null) return null;
    const exportRows = workspace.integrations.flatMap((integration) => {
      const base = {
        integration_type: integration.integrationType,
        critical: integration.critical,
        readiness: integration.readiness.status,
        plan_version: integration.version,
        fixture_version: integration.fixtureVersion,
        check_policy_version: integration.checkPolicyVersion,
        runner_version: integration.runnerVersion,
      };
      const byId = new Map(
        integration.readinessEvidence.map((run) => [run.id, run] as const),
      );
      return integration.readiness.items.map((item) => {
        const run = item.runId === null ? undefined : byId.get(item.runId);
        return {
          ...base,
          check_type: item.checkType,
          outcome: run?.outcome ?? item.state,
          evidence_code: run?.evidenceCode ?? '',
          completed_at: run?.completedAt ?? '',
        };
      });
    });
    const sourceSnapshot = {
      kind,
      projectVersion: project.version,
      evidence: workspace.integrations.map((integration) => [
        integration.id,
        integration.version,
        integration.currentVersion.snapshotDigest,
        integration.readinessEvidence
          .filter(
            (run) =>
              run.integrationPlanVersion === integration.version &&
              run.fixtureVersion === integration.fixtureVersion &&
              run.checkPolicyVersion === integration.checkPolicyVersion &&
              run.runnerVersion === integration.runnerVersion,
          )
          .map((run) => [
            run.id,
            run.evidenceDigest,
            run.integrationPlanVersion,
            run.fixtureVersion,
            run.checkPolicyVersion,
            run.runnerVersion,
            run.checkType,
            run.outcome,
          ]),
      ]),
    };
    return {
      projectSlug: project.slug,
      projectVersion: project.version,
      columns: [
        'integration_type',
        'critical',
        'readiness',
        'plan_version',
        'fixture_version',
        'check_policy_version',
        'runner_version',
        'check_type',
        'outcome',
        'evidence_code',
        'completed_at',
      ],
      rows: exportRows,
      sourceSnapshot,
      sourceDigest: sourceDigest(sourceSnapshot),
    };
  }

  async reserveExport(
    input: Parameters<PrivateImportExportRepository['reserveExport']>[0],
  ): Promise<PrivateImportExportMutationResult> {
    if (
      !interimExportKinds.includes(input.kind) ||
      !isOpaqueExportObjectKey(input.storageKey) ||
      !isOpaqueDownloadReference(input.downloadReference) ||
      input.recordCount < 0 ||
      input.recordCount > INTERIM_EXPORT_RECORD_LIMIT ||
      input.byteCount <= 0 ||
      input.byteCount > INTERIM_EXPORT_BYTE_LIMIT ||
      !validDigest(input.artifactChecksum) ||
      !validDigest(input.sourceDigest)
    )
      return { ok: false, reason: 'invalid-evidence' };
    return this.database.transaction(async (tx) => {
      const [workspace] = await tx
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.id, input.workspaceId))
        .for('update')
        .limit(1);
      if (workspace === undefined) return { ok: false, reason: 'not-found' };
      const project = await scopedProject(
        tx,
        input.workspaceId,
        input.projectId,
        true,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      if (project.version !== input.expectedProjectVersion)
        return { ok: false, reason: 'version-conflict' };
      const windowStart = new Date(
        new Date(input.generatedAt).getTime() - 3_600_000,
      );
      const [rate] = await tx
        .select({ value: count() })
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, input.workspaceId),
            eq(interimExports.actorUserId, input.actorUserId),
            gte(interimExports.generatedAt, windowStart),
          ),
        );
      if ((rate?.value ?? 0) >= INTERIM_EXPORT_REQUESTS_PER_HOUR)
        return { ok: false, reason: 'rate-limit' };
      await tx.insert(interimExports).values({
        id: input.exportId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        kind: input.kind,
        status: 'reserved',
        projectVersion: project.version,
        formatVersion: INTERIM_EXPORT_FORMAT_VERSION,
        recordLimit: INTERIM_EXPORT_RECORD_LIMIT,
        byteLimit: INTERIM_EXPORT_BYTE_LIMIT,
        recordCount: input.recordCount,
        byteCount: input.byteCount,
        safeFilename: input.safeFilename,
        storageKey: input.storageKey,
        downloadReferenceDigest: digest(input.downloadReference),
        artifactChecksum: input.artifactChecksum,
        sourceSnapshot: input.sourceSnapshot,
        sourceDigest: input.sourceDigest,
        actorUserId: input.actorUserId,
        generatedAt: new Date(input.generatedAt),
        expiresAt: new Date(input.expiresAt),
        createdAt: new Date(input.generatedAt),
        updatedAt: new Date(input.generatedAt),
      });
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorUserId,
        actorKind: 'authenticated-member',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'interim-export.reserved',
        entityType: 'interim-export',
        entityId: input.exportId,
        after: {
          status: 'reserved',
          version: INTERIM_EXPORT_FORMAT_VERSION,
        },
      });
      return { ok: true };
    });
  }

  async finalizeExport(
    input: Parameters<PrivateImportExportRepository['finalizeExport']>[0],
  ): Promise<PrivateImportExportMutationResult> {
    return this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, input.workspaceId),
            eq(interimExports.projectId, input.projectId),
            eq(interimExports.id, input.exportId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) return { ok: false, reason: 'not-found' };
      if (row.status !== 'reserved' || row.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      await tx
        .update(interimExports)
        .set({
          status: 'available',
          updatedAt: new Date(input.occurredAt),
          version: row.version + 1,
        })
        .where(eq(interimExports.id, row.id));
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorUserId,
        actorKind: 'authenticated-member',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'interim-export.generated',
        entityType: 'interim-export',
        entityId: input.exportId,
        after: { status: 'available', version: row.version + 1 },
      });
      return { ok: true };
    });
  }

  async resolveDownload(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    downloadReference: string,
    now: Date,
  ) {
    if (!isOpaqueDownloadReference(downloadReference)) return null;
    const [row] = await this.database
      .select({
        id: interimExports.id,
        storageKey: interimExports.storageKey,
        safeFilename: interimExports.safeFilename,
        byteCount: interimExports.byteCount,
        checksum: interimExports.artifactChecksum,
      })
      .from(interimExports)
      .where(
        and(
          eq(interimExports.workspaceId, workspaceId),
          eq(interimExports.projectId, projectId),
          eq(interimExports.downloadReferenceDigest, digest(downloadReference)),
          eq(interimExports.status, 'available'),
          gt(interimExports.expiresAt, now),
        ),
      )
      .limit(1);
    return row === undefined
      ? null
      : { ...row, exportId: entityId<'interim-export'>(row.id) };
  }

  async requestExportCleanup(
    input: Parameters<PrivateImportExportRepository['requestExportCleanup']>[0],
  ) {
    return this.database.transaction(async (tx) => {
      const project = await scopedProject(
        tx,
        input.workspaceId,
        input.projectId,
        true,
      );
      if (project === undefined)
        return { ok: false as const, reason: 'not-found' as const };
      if (project.isCanonicalSeed)
        return { ok: false as const, reason: 'canonical-project' as const };
      const [row] = await tx
        .select()
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, input.workspaceId),
            eq(interimExports.projectId, input.projectId),
            eq(interimExports.id, input.exportId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined)
        return { ok: false as const, reason: 'not-found' as const };
      if (row.status === 'deleted' || row.status === 'expired')
        return { ok: true as const, storageKey: null };
      if (row.version !== input.expectedVersion)
        return { ok: false as const, reason: 'version-conflict' as const };
      const nextStatus =
        input.outcome === 'revoked' ? 'revoked' : 'delete-pending';
      await tx
        .update(interimExports)
        .set({
          status: nextStatus,
          revokedAt:
            input.outcome === 'revoked'
              ? new Date(input.occurredAt)
              : row.revokedAt,
          deleteRequestedAt: new Date(input.occurredAt),
          updatedAt: new Date(input.occurredAt),
          version: row.version + 1,
        })
        .where(eq(interimExports.id, row.id));
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: input.actorUserId,
        actorKind: 'authenticated-member',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action:
          input.outcome === 'revoked'
            ? 'interim-export.revoked'
            : 'interim-export.delete-requested',
        entityType: 'interim-export',
        entityId: input.exportId,
        after: { status: nextStatus, version: row.version + 1 },
      });
      return { ok: true as const, storageKey: row.storageKey };
    });
  }

  async listCleanupCandidates(now: Date, limit: number) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 250)
      throw new Error('Cleanup limit is outside the fixed bound.');
    const rows = await this.database
      .select()
      .from(interimExports)
      .where(
        or(
          and(
            eq(interimExports.status, 'reserved'),
            lte(interimExports.expiresAt, now),
          ),
          and(
            eq(interimExports.status, 'available'),
            lte(interimExports.expiresAt, now),
          ),
          and(
            eq(interimExports.status, 'revoked'),
            isNull(interimExports.deletedAt),
          ),
          eq(interimExports.status, 'delete-pending'),
          eq(interimExports.status, 'cleanup-failed'),
        ),
      )
      .orderBy(interimExports.expiresAt, interimExports.id)
      .limit(limit);
    return rows.map((row) => ({
      id: entityId<'interim-export'>(row.id),
      workspaceId: entityId<'workspace'>(row.workspaceId),
      projectId: entityId<'implementation-project'>(row.projectId),
      storageKey: row.storageKey,
      status: parseStatus(row.status),
      version: row.version,
    }));
  }

  async completeCleanup(
    input: Parameters<PrivateImportExportRepository['completeCleanup']>[0],
  ) {
    await this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, input.workspaceId),
            eq(interimExports.projectId, input.projectId),
            eq(interimExports.id, input.exportId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.deletedAt !== null) return;
      const status =
        row.status === 'revoked'
          ? 'revoked'
          : row.expiresAt <= new Date(input.occurredAt)
            ? 'expired'
            : 'deleted';
      await tx
        .update(interimExports)
        .set({
          status,
          deletedAt: new Date(input.occurredAt),
          updatedAt: new Date(input.occurredAt),
          version: row.version + 1,
        })
        .where(eq(interimExports.id, row.id));
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: 'system:interim-export-cleanup',
        actorKind: 'system',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'interim-export.cleanup-completed',
        entityType: 'interim-export',
        entityId: input.exportId,
        after: { status, version: row.version + 1 },
      });
    });
  }

  async recordCleanupFailure(
    input: Parameters<PrivateImportExportRepository['recordCleanupFailure']>[0],
  ) {
    await this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(interimExports)
        .where(
          and(
            eq(interimExports.workspaceId, input.workspaceId),
            eq(interimExports.projectId, input.projectId),
            eq(interimExports.id, input.exportId),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined || row.deletedAt !== null) return;
      await tx
        .update(interimExports)
        .set({
          status: 'cleanup-failed',
          deleteRequestedAt:
            row.deleteRequestedAt ?? new Date(input.occurredAt),
          lastCleanupAttemptAt: new Date(input.occurredAt),
          cleanupAttempts: row.cleanupAttempts + 1,
          updatedAt: new Date(input.occurredAt),
          version: row.version + 1,
        })
        .where(eq(interimExports.id, row.id));
      await insertAudit(tx, {
        id: input.auditEventId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actorId: 'system:interim-export-cleanup',
        actorKind: 'system',
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        action: 'interim-export.cleanup-failed',
        entityType: 'interim-export',
        entityId: input.exportId,
        after: {
          status: 'cleanup-failed',
          version: row.version + 1,
        },
      });
    });
  }
}
