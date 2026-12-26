import { and, asc, count, desc, eq, inArray, lt, or } from 'drizzle-orm';

import {
  entityId,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import {
  executePrivateIntegrationMockCheck,
  privateIntegrationCheckTypes,
  privateIntegrationPlanProjection,
  privateIntegrationPlansEqual,
  privateIntegrationReadiness,
  privateIntegrationSupportedFixtureVersions,
  privateIntegrationTypes,
  validatePrivateIntegrationPlan,
  type PrivateIntegrationCheckType,
  type PrivateIntegrationFixtureVersion,
  type PrivateIntegrationPlanFields,
} from '../../domain/integration-readiness';
import {
  privateIntegrationEvidenceDigest,
  privateIntegrationPlanDigest,
} from '../../modules/integrations/private-readiness-digest';
import {
  encodePrivateIntegrationHistoryCursor,
  PRIVATE_INTEGRATION_HISTORY_LIMIT,
  PRIVATE_INTEGRATION_PLAN_LIMIT,
  PrivateIntegrationRepositoryError,
  type PrivateIntegrationMutationResult,
  type PrivateIntegrationPlan,
  type PrivateIntegrationPlanVersion,
  type PrivateIntegrationReadinessRepository,
  type PrivateIntegrationRun,
  type PrivateIntegrationRunRecord,
  type PrivateIntegrationRunSource,
} from '../../modules/integrations/private-readiness-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  implementationProjects,
  privateIntegrationPlans,
  privateIntegrationPlanVersions,
  privateIntegrationTestRuns,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];
type PlanRow = typeof privateIntegrationPlans.$inferSelect;
type VersionRow = typeof privateIntegrationPlanVersions.$inferSelect;
type RunRow = typeof privateIntegrationTestRuns.$inferSelect;

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

function parseCheckType(value: string): PrivateIntegrationCheckType {
  if (
    privateIntegrationCheckTypes.includes(value as PrivateIntegrationCheckType)
  )
    return value as PrivateIntegrationCheckType;
  throw new PrivateIntegrationRepositoryError('corrupt-run');
}

function parseFixtureVersion(value: number): PrivateIntegrationFixtureVersion {
  if (
    privateIntegrationSupportedFixtureVersions.includes(
      value as PrivateIntegrationFixtureVersion,
    )
  )
    return value as PrivateIntegrationFixtureVersion;
  throw new PrivateIntegrationRepositoryError('corrupt-plan-version');
}

function candidateFromPlanRow(row: PlanRow): PrivateIntegrationPlanFields {
  return {
    name: row.name,
    integrationType:
      row.integrationType as PrivateIntegrationPlanFields['integrationType'],
    critical: row.critical,
    businessPurpose: row.businessPurpose,
    owner: row.owner,
    dependency: row.dependency,
    environment: row.environment as PrivateIntegrationPlanFields['environment'],
    authenticationMethod:
      row.authenticationMethod as PrivateIntegrationPlanFields['authenticationMethod'],
    requiredScopes: row.requiredScopes,
    endpoint: row.endpoint,
    payloadSchema: row.payloadSchema,
    retryCount: row.retryCount,
    timeoutMs: row.timeoutMs,
    idempotencyMode:
      row.idempotencyMode as PrivateIntegrationPlanFields['idempotencyMode'],
    rateLimitPerMinute: row.rateLimitPerMinute,
    signatureContract:
      row.signatureContract as PrivateIntegrationPlanFields['signatureContract'],
    monitoringOwner: row.monitoringOwner,
    rollbackPlan: row.rollbackPlan,
    fixtureVersion: parseFixtureVersion(row.fixtureVersion),
    checkPolicyVersion: row.checkPolicyVersion as 1,
    runnerVersion: row.runnerVersion as 1,
  };
}

function parsePlan(
  candidate: PrivateIntegrationPlanFields,
  code: 'corrupt-plan-head' | 'corrupt-plan-version',
): PrivateIntegrationPlanFields {
  if (!privateIntegrationTypes.includes(candidate.integrationType))
    throw new PrivateIntegrationRepositoryError(code);
  const validation = validatePrivateIntegrationPlan(candidate, {
    historical: true,
  });
  if (!validation.ok) throw new PrivateIntegrationRepositoryError(code);
  return validation.value;
}

function versionFromRow(row: VersionRow): PrivateIntegrationPlanVersion {
  const snapshot = parsePlan(row.snapshot, 'corrupt-plan-version');
  if (
    !Number.isSafeInteger(row.versionNumber) ||
    row.versionNumber < 1 ||
    privateIntegrationPlanDigest(snapshot) !== row.snapshotDigest
  )
    throw new PrivateIntegrationRepositoryError('corrupt-plan-version');
  return {
    id: entityId<'private-integration-plan-version'>(row.id),
    integrationId: entityId<'private-integration-plan'>(row.integrationId),
    versionNumber: row.versionNumber,
    snapshot,
    snapshotDigest: row.snapshotDigest,
    createdByUserId: entityId<'user'>(row.createdByUserId),
    createdAt: row.createdAt.toISOString(),
  };
}

function planFromRow(row: PlanRow, version: PrivateIntegrationPlanVersion) {
  const plan = parsePlan(candidateFromPlanRow(row), 'corrupt-plan-head');
  if (
    row.version !== version.versionNumber ||
    row.id !== version.integrationId ||
    !privateIntegrationPlansEqual(plan, version.snapshot)
  )
    throw new PrivateIntegrationRepositoryError('corrupt-plan-head');
  return {
    id: entityId<'private-integration-plan'>(row.id),
    ...plan,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  } satisfies PrivateIntegrationPlan;
}

function pinsForVersion(version: PrivateIntegrationPlanVersion) {
  return {
    integrationPlanVersion: version.versionNumber,
    fixtureVersion: version.snapshot.fixtureVersion,
    checkPolicyVersion: version.snapshot.checkPolicyVersion,
    runnerVersion: version.snapshot.runnerVersion,
  } as const;
}

function runFromRow(row: RunRow, version: PrivateIntegrationPlanVersion) {
  if (row.outcome !== 'passed' && row.outcome !== 'failed')
    throw new PrivateIntegrationRepositoryError('corrupt-run');
  const checkType = parseCheckType(row.checkType);
  const pins = pinsForVersion(version);
  if (
    row.integrationId !== version.integrationId ||
    row.integrationPlanVersion !== pins.integrationPlanVersion ||
    row.fixtureVersion !== pins.fixtureVersion ||
    row.checkPolicyVersion !== pins.checkPolicyVersion ||
    row.runnerVersion !== pins.runnerVersion
  )
    throw new PrivateIntegrationRepositoryError('corrupt-run');
  const expected = executePrivateIntegrationMockCheck(
    checkType,
    version.snapshot,
    pins,
  );
  const digest = privateIntegrationEvidenceDigest({
    integrationId: row.integrationId,
    checkType,
    outcome: expected.outcome,
    attempts: expected.attempts,
    evidenceCode: expected.evidenceCode,
    planSnapshotDigest: version.snapshotDigest,
    pins,
  });
  if (
    row.outcome !== expected.outcome ||
    row.attempts !== expected.attempts ||
    row.evidenceCode !== expected.evidenceCode ||
    row.evidenceDigest !== digest
  )
    throw new PrivateIntegrationRepositoryError('corrupt-run');
  return {
    id: entityId<'private-integration-run'>(row.id),
    integrationId: entityId<'private-integration-plan'>(row.integrationId),
    checkType,
    outcome: row.outcome,
    integrationPlanVersion: row.integrationPlanVersion,
    fixtureVersion: row.fixtureVersion,
    checkPolicyVersion: row.checkPolicyVersion,
    runnerVersion: row.runnerVersion,
    actorUserId: entityId<'user'>(row.actorUserId),
    attempts: row.attempts,
    evidenceCode: row.evidenceCode,
    evidenceDigest: row.evidenceDigest,
    executedAt: row.executedAt.toISOString(),
    completedAt: row.completedAt.toISOString(),
  } satisfies PrivateIntegrationRun;
}

async function addAudit(
  tx: Transaction,
  input: Readonly<{
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    actorUserId: EntityId<'user'>;
    auditEventId: EntityId<'audit-event'>;
    correlationId: string;
    occurredAt: string;
    action: string;
    integrationId: EntityId<'private-integration-plan'>;
    status: string;
    version: number;
  }>,
) {
  await confirmMember(tx, input.workspaceId, input.actorUserId, input.action);
  await tx.insert(auditEvents).values({
    id: input.auditEventId,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    actorId: input.actorUserId,
    actorKind: 'authenticated-member',
    occurredAt: new Date(input.occurredAt),
    action: input.action,
    entityType: 'private-integration-plan',
    entityId: input.integrationId,
    correlationId: input.correlationId,
    source: 'application',
    afterSummary: { status: input.status, version: input.version },
  });
}

async function scopedPrivateProject(
  database: LaunchPathDatabase | Transaction,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
  lock = false,
) {
  const query = database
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
  return (lock ? await query.for('update').limit(1) : await query.limit(1))[0];
}

function versionKey(integrationId: string, version: number) {
  return `${integrationId}:${version}`;
}

function exactRunSet(
  source: PrivateIntegrationRunSource,
  runs: readonly PrivateIntegrationRunRecord[],
) {
  if (
    runs.length !== privateIntegrationCheckTypes.length ||
    new Set(runs.map(({ checkType }) => checkType)).size !==
      privateIntegrationCheckTypes.length
  )
    return false;
  return runs.every((run) => {
    const expected = executePrivateIntegrationMockCheck(
      run.checkType,
      source.plan,
      source.pins,
    );
    return (
      run.outcome === expected.outcome &&
      run.attempts === expected.attempts &&
      run.evidenceCode === expected.evidenceCode &&
      run.evidenceDigest ===
        privateIntegrationEvidenceDigest({
          integrationId: source.integrationId,
          checkType: run.checkType,
          outcome: run.outcome,
          attempts: run.attempts,
          evidenceCode: run.evidenceCode,
          planSnapshotDigest: source.planSnapshotDigest,
          pins: source.pins,
        })
    );
  });
}

export class PostgresPrivateIntegrationReadinessRepository implements PrivateIntegrationReadinessRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    before?: Parameters<PrivateIntegrationReadinessRepository['load']>[2],
  ) {
    const project = await scopedPrivateProject(
      this.database,
      workspaceId,
      projectId,
    );
    if (project === undefined || project.isCanonicalSeed) return null;
    const planRows = await this.database
      .select()
      .from(privateIntegrationPlans)
      .where(
        and(
          eq(privateIntegrationPlans.workspaceId, workspaceId),
          eq(privateIntegrationPlans.projectId, projectId),
        ),
      )
      .orderBy(
        asc(privateIntegrationPlans.name),
        asc(privateIntegrationPlans.id),
      )
      .limit(PRIVATE_INTEGRATION_PLAN_LIMIT + 1);
    if (planRows.length > PRIVATE_INTEGRATION_PLAN_LIMIT)
      throw new PrivateIntegrationRepositoryError('corrupt-plan-head');

    const historyRows = await this.database
      .select()
      .from(privateIntegrationTestRuns)
      .where(
        and(
          eq(privateIntegrationTestRuns.workspaceId, workspaceId),
          eq(privateIntegrationTestRuns.projectId, projectId),
          before
            ? or(
                lt(privateIntegrationTestRuns.executedAt, before.executedAt),
                and(
                  eq(privateIntegrationTestRuns.executedAt, before.executedAt),
                  lt(privateIntegrationTestRuns.id, before.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(
        desc(privateIntegrationTestRuns.executedAt),
        desc(privateIntegrationTestRuns.id),
      )
      .limit(PRIVATE_INTEGRATION_HISTORY_LIMIT + 1);
    const pageRows = historyRows.slice(0, PRIVATE_INTEGRATION_HISTORY_LIMIT);
    const last = pageRows.at(-1);
    const nextHistoryCursor =
      historyRows.length > PRIVATE_INTEGRATION_HISTORY_LIMIT && last
        ? encodePrivateIntegrationHistoryCursor({
            executedAt: last.executedAt,
            id: last.id,
          })
        : null;

    const planIds = planRows.map(({ id }) => id);
    const latestRows =
      planIds.length === 0
        ? []
        : await this.database
            .selectDistinctOn([
              privateIntegrationTestRuns.integrationId,
              privateIntegrationTestRuns.checkType,
            ])
            .from(privateIntegrationTestRuns)
            .where(
              and(
                eq(privateIntegrationTestRuns.workspaceId, workspaceId),
                eq(privateIntegrationTestRuns.projectId, projectId),
                inArray(privateIntegrationTestRuns.integrationId, planIds),
              ),
            )
            .orderBy(
              privateIntegrationTestRuns.integrationId,
              privateIntegrationTestRuns.checkType,
              desc(privateIntegrationTestRuns.executedAt),
              desc(privateIntegrationTestRuns.id),
            )
            .limit(
              PRIVATE_INTEGRATION_PLAN_LIMIT *
                privateIntegrationCheckTypes.length,
            );
    const currentJoined =
      planIds.length === 0
        ? []
        : await this.database
            .selectDistinctOn(
              [
                privateIntegrationTestRuns.integrationId,
                privateIntegrationTestRuns.checkType,
              ],
              { run: privateIntegrationTestRuns },
            )
            .from(privateIntegrationTestRuns)
            .innerJoin(
              privateIntegrationPlans,
              and(
                eq(
                  privateIntegrationPlans.workspaceId,
                  privateIntegrationTestRuns.workspaceId,
                ),
                eq(
                  privateIntegrationPlans.projectId,
                  privateIntegrationTestRuns.projectId,
                ),
                eq(
                  privateIntegrationPlans.id,
                  privateIntegrationTestRuns.integrationId,
                ),
                eq(
                  privateIntegrationPlans.version,
                  privateIntegrationTestRuns.integrationPlanVersion,
                ),
                eq(
                  privateIntegrationPlans.fixtureVersion,
                  privateIntegrationTestRuns.fixtureVersion,
                ),
                eq(
                  privateIntegrationPlans.checkPolicyVersion,
                  privateIntegrationTestRuns.checkPolicyVersion,
                ),
                eq(
                  privateIntegrationPlans.runnerVersion,
                  privateIntegrationTestRuns.runnerVersion,
                ),
              ),
            )
            .where(
              and(
                eq(privateIntegrationTestRuns.workspaceId, workspaceId),
                eq(privateIntegrationTestRuns.projectId, projectId),
              ),
            )
            .orderBy(
              privateIntegrationTestRuns.integrationId,
              privateIntegrationTestRuns.checkType,
              desc(privateIntegrationTestRuns.executedAt),
              desc(privateIntegrationTestRuns.id),
            )
            .limit(
              PRIVATE_INTEGRATION_PLAN_LIMIT *
                privateIntegrationCheckTypes.length,
            );
    const currentRows = currentJoined.map(({ run }) => run);

    const pairs = new Map<string, { integrationId: string; version: number }>();
    for (const plan of planRows)
      pairs.set(versionKey(plan.id, plan.version), {
        integrationId: plan.id,
        version: plan.version,
      });
    for (const run of [...pageRows, ...latestRows, ...currentRows])
      pairs.set(versionKey(run.integrationId, run.integrationPlanVersion), {
        integrationId: run.integrationId,
        version: run.integrationPlanVersion,
      });
    const needed = [...pairs.values()];
    const versionRows =
      needed.length === 0
        ? []
        : await this.database
            .select()
            .from(privateIntegrationPlanVersions)
            .where(
              and(
                eq(privateIntegrationPlanVersions.workspaceId, workspaceId),
                eq(privateIntegrationPlanVersions.projectId, projectId),
                or(
                  ...needed.map(({ integrationId, version }) =>
                    and(
                      eq(
                        privateIntegrationPlanVersions.integrationId,
                        integrationId,
                      ),
                      eq(privateIntegrationPlanVersions.versionNumber, version),
                    ),
                  ),
                ),
              ),
            )
            .limit(needed.length);
    const versions = new Map(
      versionRows.map((row) => {
        const version = versionFromRow(row);
        return [
          versionKey(version.integrationId, version.versionNumber),
          version,
        ] as const;
      }),
    );
    for (const pair of needed)
      if (!versions.has(versionKey(pair.integrationId, pair.version)))
        throw new PrivateIntegrationRepositoryError('corrupt-plan-version');
    const parseRun = (row: RunRow) =>
      runFromRow(
        row,
        versions.get(
          versionKey(row.integrationId, row.integrationPlanVersion),
        )!,
      );
    const historyRuns = pageRows.map(parseRun);
    const evidenceById = new Map<string, PrivateIntegrationRun>();
    for (const row of [...latestRows, ...currentRows]) {
      const parsed = parseRun(row);
      evidenceById.set(parsed.id, parsed);
    }
    const evidenceRuns = [...evidenceById.values()];
    return {
      projectId: entityId<'implementation-project'>(project.id),
      projectName: project.name,
      historyLimit: PRIVATE_INTEGRATION_HISTORY_LIMIT,
      historyCursor: before
        ? encodePrivateIntegrationHistoryCursor(before)
        : null,
      nextHistoryCursor,
      integrations: planRows.map((row) => {
        const currentVersion = versions.get(versionKey(row.id, row.version))!;
        const plan = planFromRow(row, currentVersion);
        const planEvidence = evidenceRuns.filter(
          ({ integrationId }) => integrationId === plan.id,
        );
        const readiness = privateIntegrationReadiness(
          pinsForVersion(currentVersion),
          planEvidence,
        );
        const linkedIds = new Set(
          readiness.items.flatMap(({ runId }) =>
            runId === null ? [] : [runId],
          ),
        );
        return {
          ...plan,
          currentVersion,
          readiness,
          readinessEvidence: planEvidence.filter(({ id }) => linkedIds.has(id)),
          runs: historyRuns.filter(
            ({ integrationId }) => integrationId === plan.id,
          ),
        };
      }),
    };
  }

  async createPlan(
    input: Parameters<PrivateIntegrationReadinessRepository['createPlan']>[0],
  ): Promise<PrivateIntegrationMutationResult> {
    const validation = validatePrivateIntegrationPlan(input.plan);
    if (!validation.ok) return { ok: false, reason: validation.reason };
    try {
      return await this.database.transaction(async (tx) => {
        const project = await scopedPrivateProject(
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
        const [planCountRow] = await tx
          .select({ value: count() })
          .from(privateIntegrationPlans)
          .where(
            and(
              eq(privateIntegrationPlans.workspaceId, input.workspaceId),
              eq(privateIntegrationPlans.projectId, input.projectId),
            ),
          );
        if (
          planCountRow === undefined ||
          planCountRow.value >= PRIVATE_INTEGRATION_PLAN_LIMIT
        )
          return { ok: false, reason: 'plan-limit' };
        const at = new Date(input.occurredAt);
        const snapshot = privateIntegrationPlanProjection(validation.value);
        await tx.insert(privateIntegrationPlans).values({
          id: input.integrationId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          ...snapshot,
          createdByUserId: input.actorUserId,
          createdAt: at,
          updatedAt: at,
        });
        await tx.insert(privateIntegrationPlanVersions).values({
          id: deterministicId<'private-integration-plan-version'>(
            'private-integration-plan-version',
            `${input.workspaceId}:${input.projectId}:${input.integrationId}:1`,
          ),
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          integrationId: input.integrationId,
          versionNumber: 1,
          snapshot,
          snapshotDigest: privateIntegrationPlanDigest(snapshot),
          createdByUserId: input.actorUserId,
          createdAt: at,
        });
        await addAudit(tx, {
          ...input,
          action: 'private-integration-plan.created',
          status: 'configured',
          version: 1,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'version-conflict' };
      throw error;
    }
  }

  async updatePlan(
    input: Parameters<PrivateIntegrationReadinessRepository['updatePlan']>[0],
  ): Promise<PrivateIntegrationMutationResult> {
    const validation = validatePrivateIntegrationPlan(input.plan);
    if (!validation.ok) return { ok: false, reason: validation.reason };
    return this.database.transaction(async (tx) => {
      const project = await scopedPrivateProject(
        tx,
        input.workspaceId,
        input.projectId,
      );
      if (project === undefined) return { ok: false, reason: 'not-found' };
      if (project.isCanonicalSeed)
        return { ok: false, reason: 'canonical-project' };
      const [head] = await tx
        .select()
        .from(privateIntegrationPlans)
        .where(
          and(
            eq(privateIntegrationPlans.workspaceId, input.workspaceId),
            eq(privateIntegrationPlans.projectId, input.projectId),
            eq(privateIntegrationPlans.id, input.integrationId),
          ),
        )
        .for('update')
        .limit(1);
      if (head === undefined) return { ok: false, reason: 'not-found' };
      if (head.version !== input.expectedVersion)
        return { ok: false, reason: 'version-conflict' };
      const version = head.version + 1;
      const at = new Date(input.occurredAt);
      const snapshot = privateIntegrationPlanProjection(validation.value);
      await tx.insert(privateIntegrationPlanVersions).values({
        id: deterministicId<'private-integration-plan-version'>(
          'private-integration-plan-version',
          `${input.workspaceId}:${input.projectId}:${input.integrationId}:${version}`,
        ),
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        integrationId: input.integrationId,
        versionNumber: version,
        snapshot,
        snapshotDigest: privateIntegrationPlanDigest(snapshot),
        createdByUserId: input.actorUserId,
        createdAt: at,
      });
      const [updated] = await tx
        .update(privateIntegrationPlans)
        .set({ ...snapshot, updatedAt: at, version })
        .where(
          and(
            eq(privateIntegrationPlans.workspaceId, input.workspaceId),
            eq(privateIntegrationPlans.projectId, input.projectId),
            eq(privateIntegrationPlans.id, input.integrationId),
            eq(privateIntegrationPlans.version, input.expectedVersion),
          ),
        )
        .returning({ id: privateIntegrationPlans.id });
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(tx, {
        ...input,
        action: 'private-integration-plan.updated',
        status: 'configured',
        version,
      });
      return { ok: true };
    });
  }

  async loadRunSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    integrationId: EntityId<'private-integration-plan'>,
    expectedVersion: number,
  ): Promise<PrivateIntegrationRunSource | null> {
    const [row] = await this.database
      .select({
        plan: privateIntegrationPlans,
        version: privateIntegrationPlanVersions,
      })
      .from(privateIntegrationPlans)
      .innerJoin(
        privateIntegrationPlanVersions,
        and(
          eq(
            privateIntegrationPlanVersions.workspaceId,
            privateIntegrationPlans.workspaceId,
          ),
          eq(
            privateIntegrationPlanVersions.projectId,
            privateIntegrationPlans.projectId,
          ),
          eq(
            privateIntegrationPlanVersions.integrationId,
            privateIntegrationPlans.id,
          ),
          eq(
            privateIntegrationPlanVersions.versionNumber,
            privateIntegrationPlans.version,
          ),
        ),
      )
      .innerJoin(
        implementationProjects,
        and(
          eq(
            implementationProjects.workspaceId,
            privateIntegrationPlans.workspaceId,
          ),
          eq(implementationProjects.id, privateIntegrationPlans.projectId),
        ),
      )
      .where(
        and(
          eq(privateIntegrationPlans.workspaceId, workspaceId),
          eq(privateIntegrationPlans.projectId, projectId),
          eq(privateIntegrationPlans.id, integrationId),
          eq(privateIntegrationPlans.version, expectedVersion),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .limit(1);
    if (row === undefined) return null;
    const version = versionFromRow(row.version);
    const plan = planFromRow(row.plan, version);
    return {
      integrationId,
      plan,
      planSnapshotDigest: version.snapshotDigest,
      pins: pinsForVersion(version),
    };
  }

  async commitRuns(
    input: Parameters<PrivateIntegrationReadinessRepository['commitRuns']>[0],
  ): Promise<PrivateIntegrationMutationResult> {
    if (!exactRunSet(input.source, input.runs))
      return { ok: false, reason: 'invalid-plan' };
    try {
      return await this.database.transaction(async (tx) => {
        const project = await scopedPrivateProject(
          tx,
          input.workspaceId,
          input.projectId,
        );
        if (project === undefined) return { ok: false, reason: 'not-found' };
        if (project.isCanonicalSeed)
          return { ok: false, reason: 'canonical-project' };
        const [row] = await tx
          .select({
            plan: privateIntegrationPlans,
            version: privateIntegrationPlanVersions,
          })
          .from(privateIntegrationPlans)
          .innerJoin(
            privateIntegrationPlanVersions,
            and(
              eq(
                privateIntegrationPlanVersions.workspaceId,
                privateIntegrationPlans.workspaceId,
              ),
              eq(
                privateIntegrationPlanVersions.projectId,
                privateIntegrationPlans.projectId,
              ),
              eq(
                privateIntegrationPlanVersions.integrationId,
                privateIntegrationPlans.id,
              ),
              eq(
                privateIntegrationPlanVersions.versionNumber,
                privateIntegrationPlans.version,
              ),
            ),
          )
          .where(
            and(
              eq(privateIntegrationPlans.workspaceId, input.workspaceId),
              eq(privateIntegrationPlans.projectId, input.projectId),
              eq(privateIntegrationPlans.id, input.source.integrationId),
            ),
          )
          .for('update')
          .limit(1);
        if (row === undefined) return { ok: false, reason: 'not-found' };
        const version = versionFromRow(row.version);
        const plan = planFromRow(row.plan, version);
        if (
          row.plan.version !== input.expectedVersion ||
          version.snapshotDigest !== input.source.planSnapshotDigest ||
          !privateIntegrationPlansEqual(plan, input.source.plan) ||
          JSON.stringify(pinsForVersion(version)) !==
            JSON.stringify(input.source.pins)
        )
          return { ok: false, reason: 'version-conflict' };
        const executedAt = new Date(input.occurredAt);
        const completedAt = new Date(input.completedAt);
        await tx.insert(privateIntegrationTestRuns).values(
          input.runs.map((run) => ({
            ...run,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            integrationId: input.source.integrationId,
            ...input.source.pins,
            actorUserId: input.actorUserId,
            executedAt,
            completedAt,
            createdAt: completedAt,
          })),
        );
        await addAudit(tx, {
          ...input,
          integrationId: input.source.integrationId,
          action: 'private-integration-mock-suite.executed',
          status: 'evidence-recorded',
          version: row.plan.version,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'version-conflict' };
      throw error;
    }
  }
}
