import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  type AnyColumn,
} from 'drizzle-orm';

import {
  privateIntegrationReadiness,
  type PrivateIntegrationCheckType,
  type PrivateIntegrationRunPins,
} from '../../domain/integration-readiness';
import {
  currentMappings,
  type ReadinessFacts,
} from '../../domain/readiness-evidence';
import {
  requiredSignOffGate,
  type MaterialScopeChange,
  type RequiredSigner,
  type SignOffEvent,
} from '../../domain/sign-off';
import type { LaunchPathDatabase } from '../client';
import {
  adoptionMeasurements,
  adoptionMetrics,
  approvalEvents,
  auditEvents,
  configurationDecisionOptions,
  configurationDecisionRequirements,
  configurationDecisions,
  dataUploads,
  defectRetestEvents,
  defects,
  goLiveRecords,
  handoverVersions,
  implementationProjects,
  knownIssueExceptions,
  mappingSets,
  migrationPreviewDecisions,
  migrationPreviews,
  milestoneDependencies,
  milestones,
  privateIntegrationPlans,
  privateIntegrationTestRuns,
  readinessCalculations,
  readinessCheckStatements,
  requirements,
  risks,
  scopeBaselines,
  scopeItems,
  signOffEvents,
  signOffPolicies,
  stakeholders,
  targetObjects,
  taskDependencies,
  tasks,
  trainingAssetRequirements,
  trainingAssets,
  trainingCohorts,
  trainingSessions,
  uatCaseRequirements,
  uatCases,
  uatResultEvents,
  users,
  validationRuns,
  workspaceMemberships,
} from '../schema';

export type Reader = Pick<LaunchPathDatabase, 'select'>;

export type AssignedSigner = RequiredSigner &
  Readonly<{ userId: string; memberName: string }>;

export type ProjectScope = Readonly<{ workspaceId: string; projectId: string }>;

function linksBy<Row, Key extends keyof Row, Value extends keyof Row>(
  rows: readonly Row[],
  key: Key,
  value: Value,
): (id: string) => string[] {
  return (id) =>
    rows.filter((row) => row[key] === id).map((row) => String(row[value]));
}

/** Loads one private project's assurance records. Canonical projects give null. */
export async function loadAssuranceRecords(
  database: Reader,
  scope: ProjectScope,
) {
  const inProject = (table: { workspaceId: AnyColumn; projectId: AnyColumn }) =>
    and(
      eq(table.workspaceId, scope.workspaceId),
      eq(table.projectId, scope.projectId),
    );
  const [project] = await database
    .select()
    .from(implementationProjects)
    .where(
      and(
        eq(implementationProjects.workspaceId, scope.workspaceId),
        eq(implementationProjects.id, scope.projectId),
        eq(implementationProjects.isCanonicalSeed, false),
      ),
    )
    .limit(1);
  if (project === undefined) return null;

  const [
    memberRows,
    stakeholderRows,
    requirementRows,
    baselineRows,
    scopeItemRows,
    decisionRows,
    optionRows,
    decisionLinks,
    approvalRows,
    informationRequests,
    caseRows,
    caseLinks,
    resultRows,
    defectRows,
    retestRows,
    exceptionRows,
    milestoneRows,
    milestoneLinks,
    taskRows,
    taskLinks,
    riskRows,
    assetRows,
    assetLinks,
    cohortRows,
    sessionRows,
    metricRows,
    measurementRows,
  ] = await Promise.all([
    database
      .select({
        userId: users.id,
        name: users.displayName,
        role: workspaceMemberships.role,
        status: workspaceMemberships.status,
      })
      .from(workspaceMemberships)
      .innerJoin(users, eq(users.id, workspaceMemberships.userId))
      .where(eq(workspaceMemberships.workspaceId, scope.workspaceId))
      .orderBy(asc(users.displayName)),
    database
      .select()
      .from(stakeholders)
      .where(inProject(stakeholders))
      .orderBy(asc(stakeholders.name)),
    database
      .select()
      .from(requirements)
      .where(inProject(requirements))
      .orderBy(asc(requirements.key)),
    database
      .select()
      .from(scopeBaselines)
      .where(inProject(scopeBaselines))
      .orderBy(asc(scopeBaselines.versionNumber)),
    database
      .select()
      .from(scopeItems)
      .where(inProject(scopeItems))
      .orderBy(asc(scopeItems.key)),
    database
      .select()
      .from(configurationDecisions)
      .where(inProject(configurationDecisions))
      .orderBy(asc(configurationDecisions.key)),
    database
      .select()
      .from(configurationDecisionOptions)
      .where(inProject(configurationDecisionOptions))
      .orderBy(asc(configurationDecisionOptions.sortOrder)),
    database
      .select()
      .from(configurationDecisionRequirements)
      .where(inProject(configurationDecisionRequirements)),
    database
      .select({
        subjectId: approvalEvents.subjectId,
        outcome: approvalEvents.outcome,
        statement: approvalEvents.statement,
        occurredAt: approvalEvents.occurredAt,
        actorName: users.displayName,
      })
      .from(approvalEvents)
      .leftJoin(users, eq(users.id, approvalEvents.actorUserId))
      .where(inProject(approvalEvents))
      .orderBy(asc(approvalEvents.occurredAt)),
    database
      .select({
        entityId: auditEvents.entityId,
        reason: auditEvents.reason,
      })
      .from(auditEvents)
      .where(
        and(
          inProject(auditEvents),
          eq(auditEvents.action, 'decision.needs-information'),
        ),
      )
      .orderBy(asc(auditEvents.occurredAt)),
    database
      .select()
      .from(uatCases)
      .where(inProject(uatCases))
      .orderBy(asc(uatCases.sortOrder)),
    database
      .select()
      .from(uatCaseRequirements)
      .where(inProject(uatCaseRequirements)),
    database
      .select({
        id: uatResultEvents.id,
        caseId: uatResultEvents.caseId,
        runId: uatResultEvents.runId,
        outcome: uatResultEvents.outcome,
        note: uatResultEvents.note,
        priorResultId: uatResultEvents.priorResultId,
        recordedAt: uatResultEvents.recordedAt,
        actorName: users.displayName,
      })
      .from(uatResultEvents)
      .leftJoin(users, eq(users.id, uatResultEvents.actorUserId))
      .where(inProject(uatResultEvents))
      .orderBy(asc(uatResultEvents.recordedAt)),
    database
      .select()
      .from(defects)
      .where(inProject(defects))
      .orderBy(asc(defects.severity), asc(defects.createdAt)),
    database
      .select({
        id: defectRetestEvents.id,
        defectId: defectRetestEvents.defectId,
        outcome: defectRetestEvents.outcome,
        evidence: defectRetestEvents.evidence,
        fixCycle: defectRetestEvents.fixCycle,
        recordedAt: defectRetestEvents.recordedAt,
        actorName: users.displayName,
      })
      .from(defectRetestEvents)
      .leftJoin(users, eq(users.id, defectRetestEvents.actorUserId))
      .where(inProject(defectRetestEvents))
      .orderBy(asc(defectRetestEvents.recordedAt)),
    database
      .select({
        id: knownIssueExceptions.id,
        defectId: knownIssueExceptions.defectId,
        reason: knownIssueExceptions.reason,
        fixCycle: knownIssueExceptions.fixCycle,
        approvedByRole: knownIssueExceptions.approvedByRole,
        approvedAt: knownIssueExceptions.approvedAt,
        actorName: users.displayName,
      })
      .from(knownIssueExceptions)
      .leftJoin(users, eq(users.id, knownIssueExceptions.approvedByUserId))
      .where(inProject(knownIssueExceptions)),
    database
      .select()
      .from(milestones)
      .where(inProject(milestones))
      .orderBy(asc(milestones.targetDate), asc(milestones.name)),
    database
      .select()
      .from(milestoneDependencies)
      .where(inProject(milestoneDependencies)),
    database
      .select()
      .from(tasks)
      .where(inProject(tasks))
      .orderBy(asc(tasks.dueDate), asc(tasks.title)),
    database.select().from(taskDependencies).where(inProject(taskDependencies)),
    database
      .select()
      .from(risks)
      .where(inProject(risks))
      .orderBy(asc(risks.title)),
    database
      .select()
      .from(trainingAssets)
      .where(inProject(trainingAssets))
      .orderBy(asc(trainingAssets.title)),
    database
      .select()
      .from(trainingAssetRequirements)
      .where(inProject(trainingAssetRequirements)),
    database
      .select()
      .from(trainingCohorts)
      .where(inProject(trainingCohorts))
      .orderBy(asc(trainingCohorts.name)),
    database
      .select()
      .from(trainingSessions)
      .where(inProject(trainingSessions))
      .orderBy(asc(trainingSessions.scheduledDate)),
    database
      .select()
      .from(adoptionMetrics)
      .where(inProject(adoptionMetrics))
      .orderBy(asc(adoptionMetrics.name)),
    database
      .select()
      .from(adoptionMeasurements)
      .where(inProject(adoptionMeasurements))
      .orderBy(asc(adoptionMeasurements.measuredAt)),
  ]);

  const [
    uploadRows,
    mappingRows,
    previewRows,
    integrationRows,
    integrationRuns,
    policyRows,
    signOffRows,
    statementRows,
    calculationRows,
    goLiveRows,
    handoverRows,
  ] = await Promise.all([
    database
      .select({ id: dataUploads.id })
      .from(dataUploads)
      .where(inProject(dataUploads)),
    database
      .select({
        id: mappingSets.id,
        name: mappingSets.name,
        versionNumber: mappingSets.versionNumber,
        status: mappingSets.status,
        publishedAt: mappingSets.publishedAt,
        targetObjectId: mappingSets.targetObjectId,
        targetStatus: targetObjects.status,
        uploadStatus: dataUploads.status,
      })
      .from(mappingSets)
      .innerJoin(
        targetObjects,
        eq(targetObjects.id, mappingSets.targetObjectId),
      )
      .leftJoin(dataUploads, eq(dataUploads.id, mappingSets.dataUploadId))
      .where(inProject(mappingSets))
      .orderBy(asc(mappingSets.name), asc(mappingSets.versionNumber)),
    database
      .select({
        id: migrationPreviews.id,
        mappingSetId: validationRuns.mappingSetId,
        inputRows: migrationPreviews.inputRows,
        acceptedRows: migrationPreviews.acceptedRows,
        rejectedRows: migrationPreviews.rejectedRows,
        skippedRows: migrationPreviews.skippedRows,
        exceptionRows: migrationPreviews.exceptionRows,
        blockingIssueRows: migrationPreviews.blockingIssueRows,
        decisionId: migrationPreviewDecisions.id,
        outcome: migrationPreviewDecisions.outcome,
      })
      .from(migrationPreviews)
      .innerJoin(
        validationRuns,
        eq(validationRuns.id, migrationPreviews.validationRunId),
      )
      .leftJoin(
        migrationPreviewDecisions,
        eq(migrationPreviewDecisions.previewId, migrationPreviews.id),
      )
      .where(inProject(migrationPreviews))
      .orderBy(
        desc(validationRuns.executedAt),
        desc(migrationPreviews.id),
        desc(migrationPreviewDecisions.decidedAt),
      ),
    database
      .select()
      .from(privateIntegrationPlans)
      .where(inProject(privateIntegrationPlans))
      .orderBy(asc(privateIntegrationPlans.name)),
    database
      .select({
        id: privateIntegrationTestRuns.id,
        integrationId: privateIntegrationTestRuns.integrationId,
        checkType: privateIntegrationTestRuns.checkType,
        outcome: privateIntegrationTestRuns.outcome,
        integrationPlanVersion:
          privateIntegrationTestRuns.integrationPlanVersion,
        fixtureVersion: privateIntegrationTestRuns.fixtureVersion,
        checkPolicyVersion: privateIntegrationTestRuns.checkPolicyVersion,
        runnerVersion: privateIntegrationTestRuns.runnerVersion,
        executedAt: privateIntegrationTestRuns.executedAt,
      })
      .from(privateIntegrationTestRuns)
      .innerJoin(
        privateIntegrationPlans,
        and(
          eq(
            privateIntegrationPlans.id,
            privateIntegrationTestRuns.integrationId,
          ),
          eq(
            privateIntegrationPlans.version,
            privateIntegrationTestRuns.integrationPlanVersion,
          ),
        ),
      )
      .where(inProject(privateIntegrationTestRuns)),
    database
      .select()
      .from(signOffPolicies)
      .where(inProject(signOffPolicies))
      .orderBy(asc(signOffPolicies.createdAt)),
    database
      .select()
      .from(signOffEvents)
      .where(inProject(signOffEvents))
      .orderBy(asc(signOffEvents.occurredAt)),
    database
      .select()
      .from(readinessCheckStatements)
      .where(inProject(readinessCheckStatements))
      .orderBy(asc(readinessCheckStatements.sequence)),
    database
      .select()
      .from(readinessCalculations)
      .where(inProject(readinessCalculations))
      .orderBy(asc(readinessCalculations.calculatedAt)),
    database
      .select()
      .from(goLiveRecords)
      .where(inProject(goLiveRecords))
      .orderBy(asc(goLiveRecords.decidedAt)),
    database
      .select({
        id: handoverVersions.id,
        versionNumber: handoverVersions.versionNumber,
        issuedAt: handoverVersions.issuedAt,
        contentDigest: handoverVersions.contentDigest,
      })
      .from(handoverVersions)
      .where(inProject(handoverVersions))
      .orderBy(asc(handoverVersions.versionNumber)),
  ]);

  const stakeholderName = (id: string | null) =>
    stakeholderRows.find((row) => row.id === id)?.name ?? null;
  const publishedBaselines = baselineRows.filter(
    ({ status }) => status !== 'draft',
  );
  const publishedScope = publishedBaselines.at(-1) ?? null;

  const cases = caseRows.map((row) => {
    const results = resultRows.filter(({ caseId }) => caseId === row.id);
    const superseded = new Set(
      results.map(({ priorResultId }) => priorResultId),
    );
    const latest = results.find(({ id }) => !superseded.has(id)) ?? null;
    return {
      ...row,
      steps: row.steps as readonly string[],
      coverageException: row.coverageException as {
        reason: string;
        approved: boolean;
      } | null,
      requirementIds: linksBy(caseLinks, 'caseId', 'requirementId')(row.id),
      results,
      latest,
      outcome: latest?.outcome ?? 'not run',
      exceptionApprovals: approvalRows.filter(
        ({ subjectId }) => subjectId === row.id,
      ),
    };
  });

  // A mapping to a replaced schema no longer counts.
  const publishedMappings = mappingRows
    .filter(
      ({ status, targetStatus }) =>
        status === 'published' && targetStatus === 'published',
    )
    .map((mapping) => {
      const preview = previewRows.find(
        ({ mappingSetId }) => mappingSetId === mapping.id,
      );
      return {
        ...mapping,
        balanced:
          preview !== undefined &&
          preview.inputRows ===
            preview.acceptedRows + preview.rejectedRows + preview.skippedRows &&
          preview.exceptionRows === 0 &&
          preview.blockingIssueRows === 0,
        approved: preview?.outcome === 'approved',
        acceptedRows: preview?.acceptedRows ?? 0,
        previewId: preview?.id ?? null,
        previewDecisionId: preview?.decisionId ?? null,
      };
    });
  const mappings = currentMappings(publishedMappings);

  const integrations = integrationRows.map((plan) => {
    const readiness = privateIntegrationReadiness(
      {
        integrationPlanVersion: plan.version,
        fixtureVersion: plan.fixtureVersion,
        checkPolicyVersion: plan.checkPolicyVersion,
        runnerVersion: plan.runnerVersion,
      } as PrivateIntegrationRunPins,
      integrationRuns
        .filter(({ integrationId }) => integrationId === plan.id)
        .map((run) => ({
          ...run,
          checkType: run.checkType as PrivateIntegrationCheckType,
          outcome: run.outcome as 'passed' | 'failed',
          executedAt: run.executedAt.toISOString(),
        })),
    );
    const passing = new Set(
      readiness.items
        .filter(({ state }) => state === 'passing')
        .map(({ checkType }) => checkType),
    );
    return {
      id: plan.id,
      name: plan.name,
      version: plan.version,
      critical: plan.critical,
      ready: readiness.status === 'ready',
      retryProven: passing.has('retry') && passing.has('duplicate-delivery'),
      evidenceRunIds: readiness.items.map(({ runId }) => runId),
    };
  });

  const policy = policyRows.at(-1) ?? null;
  const assigned = (policy?.requiredSigners ?? []) as readonly AssignedSigner[];
  const deleted = new Set(
    assigned.length === 0
      ? []
      : (
          await database
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                inArray(
                  users.id,
                  assigned.map(({ userId }) => userId),
                ),
                isNull(users.authSubject),
              ),
            )
        ).map((row) => row.id),
  );
  // A signature carries the name it was signed with. Without one, a deleted
  // account has no name left to show.
  const signers = assigned.map((signer) => {
    const signature = signOffRows
      .filter(
        (row) => row.requirementId === signer.id && row.outcome === 'signed',
      )
      .at(-1);
    return {
      ...signer,
      memberName:
        signature?.signerName ??
        (deleted.has(signer.userId) ? 'Former member' : signer.memberName),
    };
  });
  const allScopes = [...new Set(signers.flatMap(({ scope: names }) => names))];
  // Every newer published baseline is treated as a material change.
  const scopeChanges: readonly MaterialScopeChange[] = publishedBaselines.map(
    (baseline) => ({
      id: baseline.id,
      scopeVersion: baseline.versionNumber,
      affectedScopes: allScopes,
      reason: `Scope version ${baseline.versionNumber} was published.`,
      occurredAt: (baseline.publishedAt ?? baseline.createdAt).toISOString(),
    }),
  );
  const events = signOffRows.map((row) => ({
    ...row,
    outcome: row.outcome as SignOffEvent['outcome'],
    knownIssueIds: row.knownIssueIds as readonly string[],
    occurredAt: row.occurredAt.toISOString(),
  }));
  const signOffGate = requiredSignOffGate(signers, events, scopeChanges);

  return {
    project,
    members: memberRows,
    stakeholders: stakeholderRows,
    requirements: requirementRows,
    publishedScope,
    scopeItems: scopeItemRows.filter(
      ({ baselineId }) => baselineId === publishedScope?.id,
    ),
    decisions: decisionRows.map((row) => ({
      ...row,
      ownerName: stakeholderName(row.ownerStakeholderId),
      options: optionRows.filter(({ decisionId }) => decisionId === row.id),
      requirementIds: linksBy(
        decisionLinks,
        'decisionId',
        'requirementId',
      )(row.id),
      approvals: approvalRows.filter(({ subjectId }) => subjectId === row.id),
      openQuestion:
        row.status === 'needs-information'
          ? (informationRequests
              .filter(({ entityId }) => entityId === row.id)
              .at(-1)?.reason ?? null)
          : null,
    })),
    cases,
    defects: defectRows.map((row) => ({
      ...row,
      retests: retestRows.filter(({ defectId }) => defectId === row.id),
      exceptions: exceptionRows.filter(({ defectId }) => defectId === row.id),
    })),
    milestones: milestoneRows.map((row) => ({
      ...row,
      ownerId: row.ownerStakeholderId,
      ownerName: stakeholderName(row.ownerStakeholderId),
      dependencyIds: linksBy(
        milestoneLinks,
        'milestoneId',
        'dependsOnMilestoneId',
      )(row.id),
    })),
    tasks: taskRows.map((row) => ({
      ...row,
      ownerId: row.ownerStakeholderId,
      ownerName: stakeholderName(row.ownerStakeholderId),
      dependencyIds: linksBy(taskLinks, 'taskId', 'dependsOnTaskId')(row.id),
    })),
    risks: riskRows.map((row) => ({
      ...row,
      ownerId: row.ownerStakeholderId,
      ownerName: stakeholderName(row.ownerStakeholderId),
    })),
    trainingAssets: assetRows.map((row) => ({
      ...row,
      version: row.versionNumber,
      requirementIds: linksBy(assetLinks, 'assetId', 'requirementId')(row.id),
    })),
    cohorts: cohortRows,
    trainingSessions: sessionRows.map((row) => ({
      ...row,
      assetIds: row.assetIds as readonly string[],
      feedbackAverage: row.feedbackAverage / 100,
    })),
    metrics: metricRows.map((row) => ({
      ...row,
      unit: row.unit as '%',
      direction: row.direction as 'increase' | 'decrease',
      definedAt: row.definedAt.toISOString(),
      measurements: measurementRows.filter(
        ({ metricId }) => metricId === row.id,
      ),
    })),
    dataRecordCount: uploadRows.length + mappingRows.length,
    mappings,
    integrations,
    signOffPolicy: policy,
    signOffEvents: events,
    signOffGate: {
      ...signOffGate,
      complete: signers.length > 0 && signOffGate.complete,
      signers: signOffGate.signers.map((signer) => ({
        ...signer,
        requirement: signer.requirement as AssignedSigner,
      })),
    },
    statements: [
      ...new Map(statementRows.map((row) => [row.checkId, row])).values(),
    ].map((row) => ({
      ...row,
      kind: row.kind as 'attested' | 'not-applicable' | 'withdrawn',
    })),
    calculations: calculationRows,
    goLiveRecords: goLiveRows,
    handovers: handoverRows,
  } as const;
}

export type AssuranceRecords = NonNullable<
  Awaited<ReturnType<typeof loadAssuranceRecords>>
>;

export function readinessFacts(
  records: AssuranceRecords,
  today: string,
): ReadinessFacts {
  return {
    projectId: records.project.id,
    today,
    requirements: records.requirements
      .filter(({ status }) => status !== 'superseded')
      .map(({ id, status }) => ({ id, confirmed: status === 'confirmed' })),
    publishedScopeVersion: records.publishedScope?.versionNumber ?? null,
    decisions: records.decisions,
    dataRecordCount: records.dataRecordCount,
    mappings: records.mappings,
    integrations: records.integrations,
    uatCases: records.cases.filter(({ retiredAt }) => retiredAt === null),
    defects: records.defects,
    signOff: {
      required: records.signOffGate.signers.length,
      missing: records.signOffGate.missing.length,
    },
    trainingAssetCount: records.trainingAssets.length,
    trainingSessions: records.trainingSessions,
    adoptionMetricCount: records.metrics.length,
    milestones: records.milestones,
    tasks: records.tasks,
    risks: records.risks,
    statements: records.statements,
  };
}
