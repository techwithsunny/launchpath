import {
  criticalRiskGate,
  type PlanRisk,
  type PlanTask,
} from './delivery-plan';
import {
  DEFAULT_READINESS_POLICY_V1,
  type ReadinessCheckInput,
} from './readiness-policy';
import { summarizeTraining, type TrainingSession } from './training-adoption';

/** Share of invited people who must finish training before go-live. */
export const TRAINING_COMPLETION_TARGET_PERCENT = 80;

/** Checks with no record behind them: a lead states they are done. */
export const attestableChecks = [
  'optional-automation-note',
  'legacy-archive-export',
  'production-observability',
] as const;

export type ReadinessStatement = Readonly<{
  checkId: string;
  kind: 'attested' | 'not-applicable' | 'withdrawn';
  statement: string;
  auditEventId: string;
}>;

export type ReadinessFacts = Readonly<{
  projectId: string;
  today: string;
  requirements: readonly Readonly<{ id: string; confirmed: boolean }>[];
  publishedScopeVersion: number | null;
  decisions: readonly Readonly<{
    status: string;
    requirementIds: readonly string[];
  }>[];
  dataRecordCount: number;
  mappings: readonly Readonly<{ balanced: boolean; approved: boolean }>[];
  integrations: readonly Readonly<{
    critical: boolean;
    ready: boolean;
    retryProven: boolean;
  }>[];
  uatCases: readonly Readonly<{
    requirementIds: readonly string[];
    outcome: string;
  }>[];
  defects: readonly Readonly<{ severity: string; state: string }>[];
  signOff: Readonly<{ required: number; missing: number }>;
  trainingAssetCount: number;
  trainingSessions: readonly TrainingSession[];
  adoptionMetricCount: number;
  milestones: readonly Readonly<{ ownerId: string | null }>[];
  tasks: readonly PlanTask[];
  risks: readonly PlanRisk[];
  statements: readonly ReadinessStatement[];
}>;

/**
 * Source files are deleted within a day. An unapproved mapping whose file is
 * gone can never be finished, so it stops counting once a newer mapping for the
 * same target replaces it. Without a replacement it still blocks.
 */
export function currentMappings<
  Row extends Readonly<{
    targetObjectId: string;
    uploadStatus: string | null;
    approved: boolean;
    publishedAt: Date | null;
  }>,
>(published: readonly Row[]): readonly Row[] {
  const time = (row: Row) => row.publishedAt?.getTime() ?? 0;
  return published.filter(
    (row) =>
      row.approved ||
      row.uploadStatus === 'validated' ||
      !published.some(
        (other) =>
          other.targetObjectId === row.targetObjectId &&
          time(other) > time(row),
      ),
  );
}

type Finding = Readonly<{
  state: 'satisfied' | 'missing' | 'blocked';
  evidence: string;
  /** Set only where no record exists, so the check may be ruled out. */
  excludable?: boolean;
}>;

function finding(
  satisfied: boolean,
  done: string,
  missing: string,
  options: Readonly<{ blocked?: boolean; excludable?: boolean }> = {},
): Finding {
  if (satisfied) return { state: 'satisfied', evidence: done };
  return {
    state: options.blocked ? 'blocked' : 'missing',
    evidence: missing,
    ...(options.excludable ? { excludable: true } : {}),
  };
}

const some = (total: number, one: string, many = `${one}s`) =>
  `${total} ${total === 1 ? one : many}`;

function findings(facts: ReadinessFacts): Readonly<Record<string, Finding>> {
  const confirmed = facts.requirements.filter((item) => item.confirmed);
  const decisions = facts.decisions.filter(
    ({ status }) => !['superseded', 'rejected'].includes(status),
  );
  const openDecisions = decisions.filter(({ status }) => status !== 'approved');
  const unlinked = decisions.filter((item) => item.requirementIds.length === 0);
  const noData = facts.dataRecordCount === 0;
  const unbalanced = facts.mappings.filter((item) => !item.balanced);
  const unapproved = facts.mappings.filter((item) => !item.approved);
  const hasMappings = facts.mappings.length > 0;
  const noIntegrations = facts.integrations.length === 0;
  const failingCritical = facts.integrations.filter(
    (item) => item.critical && !item.ready,
  );
  const unproven = facts.integrations.filter((item) => !item.retryProven);
  const covered = new Set(
    facts.uatCases.flatMap((item) => item.requirementIds),
  );
  const uncovered = confirmed.filter(({ id }) => !covered.has(id));
  const notPassed = facts.uatCases.filter(
    ({ outcome }) => outcome !== 'passed',
  );
  const training = summarizeTraining(facts.trainingSessions);
  const noTraining =
    facts.trainingAssetCount === 0 && facts.trainingSessions.length === 0;
  const unowned = facts.milestones.filter(({ ownerId }) => ownerId === null);
  const overdue = facts.tasks.filter(
    ({ kind, status, dueDate }) =>
      kind === 'customer-action' &&
      status !== 'done' &&
      dueDate !== null &&
      dueDate < facts.today,
  );
  const riskGate = criticalRiskGate(facts.risks);

  return {
    'confirmed-requirements': finding(
      confirmed.length > 0 && confirmed.length === facts.requirements.length,
      `${some(confirmed.length, 'requirement is', 'requirements are')} confirmed.`,
      facts.requirements.length === 0
        ? 'No requirement is recorded.'
        : `${some(facts.requirements.length - confirmed.length, 'requirement is', 'requirements are')} not confirmed.`,
    ),
    'published-scope': finding(
      facts.publishedScopeVersion !== null,
      `Scope version ${facts.publishedScopeVersion} is published.`,
      'No scope version is published.',
    ),
    'required-decisions-approved': finding(
      decisions.length > 0 && openDecisions.length === 0,
      `${some(decisions.length, 'decision is', 'decisions are')} approved.`,
      decisions.length === 0
        ? 'No configuration decision is recorded.'
        : `${some(openDecisions.length, 'decision is', 'decisions are')} still open.`,
    ),
    'decision-requirement-links': finding(
      decisions.length > 0 && unlinked.length === 0,
      'Every decision links to a requirement.',
      decisions.length === 0
        ? 'No configuration decision is recorded.'
        : `${some(unlinked.length, 'decision links', 'decisions link')} to no requirement.`,
    ),
    'optional-automation-note': {
      state: 'missing',
      evidence: 'No automation note is recorded.',
      excludable: true,
    },
    'reconciliation-balanced': finding(
      hasMappings && unbalanced.length === 0,
      `${some(facts.mappings.length, 'published mapping reconciles', 'published mappings reconcile')}.`,
      noData
        ? 'No migration data is recorded.'
        : hasMappings
          ? `${some(unbalanced.length, 'published mapping has', 'published mappings have')} no balanced preview.`
          : 'No mapping is published.',
      { blocked: unbalanced.length > 0, excludable: noData },
    ),
    'preview-approved': finding(
      hasMappings && unapproved.length === 0,
      `${some(facts.mappings.length, 'migration preview is', 'migration previews are')} approved.`,
      noData
        ? 'No migration data is recorded.'
        : hasMappings
          ? `${some(unapproved.length, 'published mapping has', 'published mappings have')} no approved preview.`
          : 'No mapping is published.',
      { excludable: noData },
    ),
    'legacy-archive-export': {
      state: 'missing',
      evidence: 'No archive of the old system is confirmed.',
      excludable: noData,
    },
    'critical-contract-tests': finding(
      !noIntegrations && failingCritical.length === 0,
      'Every critical integration passes its contract checks.',
      noIntegrations
        ? 'No integration is recorded.'
        : `${some(failingCritical.length, 'critical integration has', 'critical integrations have')} checks that are missing, stale, or failing.`,
      { blocked: failingCritical.length > 0, excludable: noIntegrations },
    ),
    'retry-idempotency-evidence': finding(
      !noIntegrations && unproven.length === 0,
      'Retry and duplicate delivery pass for every integration.',
      noIntegrations
        ? 'No integration is recorded.'
        : `${some(unproven.length, 'integration has', 'integrations have')} no passing retry and duplicate-delivery check.`,
      { excludable: noIntegrations },
    ),
    'production-observability': {
      state: 'missing',
      evidence: 'Production monitoring is not confirmed.',
      excludable: noIntegrations,
    },
    'uat-coverage-reconciled': finding(
      facts.uatCases.length > 0 &&
        confirmed.length > 0 &&
        uncovered.length === 0 &&
        notPassed.length === 0,
      `${some(facts.uatCases.length, 'UAT case passes and covers', 'UAT cases pass and cover')} every requirement.`,
      facts.uatCases.length === 0
        ? 'No UAT case is recorded.'
        : `${some(uncovered.length, 'requirement has', 'requirements have')} no case, and ${some(notPassed.length, 'case has', 'cases have')} not passed.`,
      { blocked: facts.uatCases.some(({ outcome }) => outcome === 'failed') },
    ),
    'required-sign-offs-current': finding(
      facts.signOff.required > 0 && facts.signOff.missing === 0,
      `${some(facts.signOff.required, 'required sign-off is', 'required sign-offs are')} current.`,
      facts.signOff.required === 0
        ? 'No required signer is named.'
        : `${facts.signOff.missing} of ${facts.signOff.required} required sign-offs are missing or out of date.`,
    ),
    'training-plan-owned': finding(
      facts.trainingAssetCount > 0 && facts.trainingSessions.length > 0,
      `${some(facts.trainingAssetCount, 'training asset')} and ${some(facts.trainingSessions.length, 'session')} have owners.`,
      'Training needs at least one asset and one session.',
      { excludable: noTraining },
    ),
    'adoption-measures-defined': finding(
      facts.adoptionMetricCount > 0,
      `${some(facts.adoptionMetricCount, 'adoption measure is', 'adoption measures are')} defined.`,
      'No adoption measure is defined.',
      { excludable: true },
    ),
    'training-completion-target': finding(
      training.invited > 0 &&
        training.completed * 100 >=
          training.invited * TRAINING_COMPLETION_TARGET_PERCENT,
      `${training.completed} of ${training.invited} invited people finished training.`,
      training.invited === 0
        ? 'No one is invited to training yet.'
        : `${training.completed} of ${training.invited} invited people finished training; the target is ${TRAINING_COMPLETION_TARGET_PERCENT}%.`,
      { excludable: noTraining },
    ),
    'milestone-owners-current': finding(
      facts.milestones.length > 0 && unowned.length === 0,
      `${some(facts.milestones.length, 'milestone has an owner', 'milestones have owners')}.`,
      facts.milestones.length === 0
        ? 'No milestone is recorded.'
        : `${some(unowned.length, 'milestone has', 'milestones have')} no owner.`,
    ),
    'critical-risks-owned': finding(
      facts.risks.length > 0 && !riskGate.active,
      'Every open critical risk has an owner and a mitigation.',
      facts.risks.length === 0
        ? 'The risk register is empty.'
        : `${some(riskGate.risks.length, 'critical risk lacks', 'critical risks lack')} an owner or a mitigation.`,
      { blocked: riskGate.active },
    ),
    'customer-actions-current': finding(
      facts.tasks.length > 0 && overdue.length === 0,
      'No customer action is overdue.',
      facts.tasks.length === 0
        ? 'No task is recorded.'
        : `${some(overdue.length, 'customer action is', 'customer actions are')} overdue.`,
      { blocked: overdue.length > 0 },
    ),
  };
}

/** Which kinds of statement a lead may make about a check right now. */
export function allowedStatementKinds(
  facts: ReadinessFacts,
  checkId: string,
): readonly ('attested' | 'not-applicable')[] {
  return [
    ...(attestableChecks.some((id) => id === checkId)
      ? (['attested'] as const)
      : []),
    ...(findings(facts)[checkId]?.excludable
      ? (['not-applicable'] as const)
      : []),
  ];
}

/** Works out every readiness check and gate from the project's own records. */
export function deriveReadinessEvidence(facts: ReadinessFacts): Readonly<{
  inputs: readonly ReadinessCheckInput[];
  activeGateIds: readonly string[];
}> {
  const found = findings(facts);
  const statements = new Map(
    facts.statements
      .filter(({ kind }) => kind !== 'withdrawn')
      .map((statement) => [statement.checkId, statement]),
  );
  const inputs = DEFAULT_READINESS_POLICY_V1.dimensions.flatMap((dimension) =>
    dimension.checks.map(({ id }): ReadinessCheckInput => {
      const base = {
        recordId: `${facts.projectId}:${id}`,
        dimensionId: dimension.id,
        checkId: id,
      };
      const current = found[id]!;
      const statement = statements.get(id);
      if (
        statement !== undefined &&
        allowedStatementKinds(facts, id).some((kind) => kind === statement.kind)
      ) {
        return statement.kind === 'attested'
          ? { ...base, state: 'satisfied', evidence: statement.statement }
          : {
              ...base,
              state: 'not-applicable',
              evidence: statement.statement,
              notApplicableReason: statement.statement,
              notApplicableAuditEventId: statement.auditEventId,
            };
      }
      return { ...base, state: current.state, evidence: current.evidence };
    }),
  );
  const settled = (checkId: string) =>
    inputs.some(
      (input) =>
        input.checkId === checkId &&
        ['satisfied', 'not-applicable'].includes(input.state),
    );
  const gates: Readonly<Record<string, boolean>> = {
    'failed-reconciliation-or-unapproved-preview':
      !settled('reconciliation-balanced') || !settled('preview-approved'),
    'open-s1-defect': facts.defects.some(
      ({ severity, state }) => severity === 'S1' && state !== 'closed',
    ),
    'missing-required-sign-off': !settled('required-sign-offs-current'),
    'critical-integration-without-passing-contract-tests':
      facts.integrations.some((item) => item.critical && !item.ready),
    'unowned-unmitigated-critical-risk': criticalRiskGate(facts.risks).active,
  };
  return {
    inputs,
    activeGateIds: DEFAULT_READINESS_POLICY_V1.gates
      .map(({ id }) => id)
      .filter((id) => gates[id]),
  };
}
