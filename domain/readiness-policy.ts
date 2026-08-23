import { policyVersion, type PolicyVersion } from './contracts';
import { failure, success, type DomainResult } from './errors';
import type { ReadinessLabel } from './states';

export type ReadinessDimensionId =
  | 'configuration-decisions'
  | 'data-migration'
  | 'delivery-governance'
  | 'discovery-scope'
  | 'integrations'
  | 'training-adoption'
  | 'uat-defects';

export type ReadinessCheckDefinition = Readonly<{
  id: string;
  label: string;
  points: number;
  critical: boolean;
}>;

export type ReadinessDimensionDefinition = Readonly<{
  id: ReadinessDimensionId;
  weightBasisPoints: number;
  checks: readonly ReadinessCheckDefinition[];
}>;

export type ReadinessGateDefinition = Readonly<{
  id: string;
  severity: 'critical' | 'non-critical';
  scoreCap?: number;
  maximumLabel: ReadinessLabel;
}>;

export type ReadinessPolicyV1 = Readonly<{
  schemaVersion: 1;
  policyVersion: PolicyVersion;
  dimensions: readonly ReadinessDimensionDefinition[];
  gates: readonly ReadinessGateDefinition[];
}>;

export const DEFAULT_READINESS_POLICY_V1: ReadinessPolicyV1 = {
  schemaVersion: 1,
  policyVersion: policyVersion('1.0.0'),
  dimensions: [
    {
      id: 'discovery-scope',
      weightBasisPoints: 1500,
      checks: [
        {
          id: 'confirmed-requirements',
          label: 'Requirements confirmed',
          points: 50,
          critical: false,
        },
        {
          id: 'published-scope',
          label: 'Scope baseline published',
          points: 50,
          critical: false,
        },
      ],
    },
    {
      id: 'configuration-decisions',
      weightBasisPoints: 1500,
      checks: [
        {
          id: 'required-decisions-approved',
          label: 'Required decisions approved',
          points: 45,
          critical: false,
        },
        {
          id: 'decision-requirement-links',
          label: 'Decision links complete',
          points: 45,
          critical: false,
        },
        {
          id: 'optional-automation-note',
          label: 'Optional automation note',
          points: 10,
          critical: false,
        },
      ],
    },
    {
      id: 'data-migration',
      weightBasisPoints: 2000,
      checks: [
        {
          id: 'reconciliation-balanced',
          label: 'Reconciliation balanced',
          points: 50,
          critical: true,
        },
        {
          id: 'preview-approved',
          label: 'Migration preview approved',
          points: 30,
          critical: true,
        },
        {
          id: 'legacy-archive-export',
          label: 'Legacy archive export',
          points: 20,
          critical: false,
        },
      ],
    },
    {
      id: 'integrations',
      weightBasisPoints: 1500,
      checks: [
        {
          id: 'critical-contract-tests',
          label: 'Critical contract tests pass',
          points: 40,
          critical: true,
        },
        {
          id: 'retry-idempotency-evidence',
          label: 'Retry and idempotency evidenced',
          points: 40,
          critical: false,
        },
        {
          id: 'production-observability',
          label: 'Production observability verified',
          points: 20,
          critical: false,
        },
      ],
    },
    {
      id: 'uat-defects',
      weightBasisPoints: 2000,
      checks: [
        {
          id: 'uat-coverage-reconciled',
          label: 'UAT coverage reconciled',
          points: 50,
          critical: false,
        },
        {
          id: 'required-sign-offs-current',
          label: 'Required sign-offs current',
          points: 50,
          critical: true,
        },
      ],
    },
    {
      id: 'training-adoption',
      weightBasisPoints: 1000,
      checks: [
        {
          id: 'training-plan-owned',
          label: 'Training plan owned',
          points: 40,
          critical: false,
        },
        {
          id: 'adoption-measures-defined',
          label: 'Adoption measures defined',
          points: 30,
          critical: false,
        },
        {
          id: 'training-completion-target',
          label: 'Training completion target met',
          points: 30,
          critical: false,
        },
      ],
    },
    {
      id: 'delivery-governance',
      weightBasisPoints: 500,
      checks: [
        {
          id: 'milestone-owners-current',
          label: 'Milestone owners current',
          points: 40,
          critical: false,
        },
        {
          id: 'critical-risks-owned',
          label: 'Critical risks owned',
          points: 30,
          critical: true,
        },
        {
          id: 'customer-actions-current',
          label: 'Customer actions current',
          points: 30,
          critical: false,
        },
      ],
    },
  ],
  gates: [
    {
      id: 'failed-reconciliation-or-unapproved-preview',
      severity: 'critical',
      scoreCap: 59,
      maximumLabel: 'not-ready',
    },
    {
      id: 'open-s1-defect',
      severity: 'critical',
      scoreCap: 59,
      maximumLabel: 'not-ready',
    },
    {
      id: 'missing-required-sign-off',
      severity: 'non-critical',
      scoreCap: 79,
      maximumLabel: 'at-risk',
    },
    {
      id: 'critical-integration-without-passing-contract-tests',
      severity: 'non-critical',
      scoreCap: 69,
      maximumLabel: 'at-risk',
    },
    {
      id: 'unowned-unmitigated-critical-risk',
      severity: 'non-critical',
      maximumLabel: 'at-risk',
    },
  ],
};

export function validateReadinessPolicy(
  policy: ReadinessPolicyV1,
): DomainResult<ReadinessPolicyV1> {
  const dimensionIds = policy.dimensions.map(({ id }) => id);
  const gateIds = policy.gates.map(({ id }) => id);
  const totalWeight = policy.dimensions.reduce(
    (total, dimension) => total + dimension.weightBasisPoints,
    0,
  );
  const invalidWeights = policy.dimensions.filter(
    ({ weightBasisPoints }) =>
      !Number.isInteger(weightBasisPoints) || weightBasisPoints <= 0,
  );
  const invalidCaps = policy.gates.filter(
    ({ scoreCap }) =>
      scoreCap !== undefined &&
      (!Number.isInteger(scoreCap) || scoreCap < 0 || scoreCap > 100),
  );

  if (
    policy.schemaVersion !== 1 ||
    totalWeight !== 10_000 ||
    new Set(dimensionIds).size !== dimensionIds.length ||
    new Set(gateIds).size !== gateIds.length ||
    invalidWeights.length > 0 ||
    invalidCaps.length > 0
  ) {
    return failure(
      'invariant-violation',
      'Readiness policy schema is invalid.',
      [
        'schema-version-1',
        'dimension-weights-total-10000',
        'unique-identifiers',
        'valid-score-caps',
      ],
    );
  }

  return success(policy);
}

export type ActiveReadinessGate = Readonly<{
  id: string;
  severity: 'critical' | 'non-critical';
  scoreCap?: number;
}>;

export type ReadinessSnapshot = Readonly<{
  rawScore: number;
  finalScore: number;
  label: ReadinessLabel;
  activeGates: readonly ActiveReadinessGate[];
  displayedScoreCap?: number;
  explainedGateIds: readonly string[];
}>;

export function validateReadinessSnapshot(
  snapshot: ReadinessSnapshot,
): DomainResult<ReadinessSnapshot> {
  const scoresAreValid = [snapshot.rawScore, snapshot.finalScore].every(
    (score) => Number.isInteger(score) && score >= 0 && score <= 100,
  );
  const numericCaps = snapshot.activeGates.flatMap(({ scoreCap }) =>
    scoreCap === undefined ? [] : [scoreCap],
  );
  const activeCap =
    numericCaps.length === 0 ? undefined : Math.min(...numericCaps);
  const explained = new Set(snapshot.explainedGateIds);
  const hiddenGate = snapshot.activeGates.some(({ id }) => !explained.has(id));
  const criticalGateIsHiddenByLabel =
    snapshot.activeGates.some(({ severity }) => severity === 'critical') &&
    snapshot.label !== 'not-ready';
  const nonCriticalGateIsHiddenByLabel =
    snapshot.activeGates.some(({ severity }) => severity === 'non-critical') &&
    (snapshot.label === 'ready' || snapshot.label === 'ready-with-conditions');
  const capIsHidden =
    activeCap === undefined
      ? snapshot.displayedScoreCap !== undefined
      : snapshot.displayedScoreCap !== activeCap ||
        snapshot.finalScore > activeCap;

  if (
    !scoresAreValid ||
    snapshot.finalScore > snapshot.rawScore ||
    hiddenGate ||
    criticalGateIsHiddenByLabel ||
    nonCriticalGateIsHiddenByLabel ||
    capIsHidden
  ) {
    return failure(
      'invariant-violation',
      'Readiness snapshots must expose every active gate and score cap.',
      ['active-gates', 'score-cap', 'final-label', 'explanation'],
    );
  }

  return success(snapshot);
}

export type ReadinessCheckInput = Readonly<{
  recordId: string;
  dimensionId: ReadinessDimensionId;
  checkId: string;
  state: 'satisfied' | 'missing' | 'blocked' | 'not-applicable';
  evidence: string;
  notApplicableReason?: string;
  notApplicableAuditEventId?: string;
}>;

export type ReadinessDimensionResult = Readonly<{
  id: ReadinessDimensionId;
  weightBasisPoints: number;
  earnedPoints: number;
  availablePoints: number;
  blockedPoints: number;
  score: number;
  weightedContribution: number;
  checks: readonly (ReadinessCheckInput & ReadinessCheckDefinition)[];
}>;

export type ReadinessCalculation = Readonly<{
  id: string;
  calculatedAt: string;
  policyVersion: PolicyVersion;
  inputs: readonly ReadinessCheckInput[];
  dimensions: readonly ReadinessDimensionResult[];
  rawWeightedScore: number;
  activeCaps: readonly ActiveReadinessGate[];
  finalScore: number;
  label: ReadinessLabel;
  explanation: readonly string[];
  changedRecordIds: readonly string[];
}>;

export type CalculateReadinessInput = Readonly<{
  id: string;
  calculatedAt: string;
  inputs: readonly ReadinessCheckInput[];
  activeGateIds: readonly string[];
  previous?: ReadinessCalculation;
  policy?: ReadinessPolicyV1;
}>;

export function readinessLabel(
  score: number,
  activeGates: readonly ActiveReadinessGate[] = [],
): ReadinessLabel {
  if (activeGates.some(({ severity }) => severity === 'critical'))
    return 'not-ready';
  if (activeGates.length > 0 || score < 75) return 'at-risk';
  if (score < 90) return 'ready-with-conditions';
  return 'ready';
}

function changedRecordIds(
  current: readonly ReadinessCheckInput[],
  previous?: ReadinessCalculation,
) {
  if (!previous) return [];
  const serialize = (input: ReadinessCheckInput) =>
    JSON.stringify({
      state: input.state,
      evidence: input.evidence,
      reason: input.notApplicableReason ?? null,
      auditEventId: input.notApplicableAuditEventId ?? null,
    });
  const before = new Map(
    previous.inputs.map((input) => [input.recordId, serialize(input)]),
  );
  const after = new Map(
    current.map((input) => [input.recordId, serialize(input)]),
  );
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter((recordId) => before.get(recordId) !== after.get(recordId))
    .sort();
}

export function calculateReadiness(
  input: CalculateReadinessInput,
): DomainResult<ReadinessCalculation> {
  const policy = input.policy ?? DEFAULT_READINESS_POLICY_V1;
  const policyResult = validateReadinessPolicy(policy);
  if (!policyResult.ok) return policyResult;

  const definitions = policy.dimensions.flatMap((dimension) =>
    dimension.checks.map((check) => ({ dimension, check })),
  );
  const keyedInputs = new Map(
    input.inputs.map((check) => [
      `${check.dimensionId}:${check.checkId}`,
      check,
    ]),
  );
  const missingDefinitions = definitions.filter(
    ({ dimension, check }) => !keyedInputs.has(`${dimension.id}:${check.id}`),
  );
  const duplicateInputs = input.inputs.length !== keyedInputs.size;
  const unknownInputs = input.inputs.filter(
    (check) =>
      !definitions.some(
        ({ dimension, check: definition }) =>
          dimension.id === check.dimensionId && definition.id === check.checkId,
      ),
  );
  const invalidNotApplicable = input.inputs.filter(
    ({ state, notApplicableReason, notApplicableAuditEventId }) =>
      state === 'not-applicable' &&
      (!notApplicableReason?.trim() || !notApplicableAuditEventId?.trim()),
  );

  if (
    missingDefinitions.length > 0 ||
    duplicateInputs ||
    unknownInputs.length > 0 ||
    invalidNotApplicable.length > 0
  ) {
    return failure(
      'missing-evidence',
      'Every readiness check needs one valid, auditable input.',
      [
        'complete-check-set',
        'unique-check-inputs',
        'not-applicable-reason-and-audit-event',
      ],
    );
  }

  const unknownGates = input.activeGateIds.filter(
    (gateId) => !policy.gates.some(({ id }) => id === gateId),
  );
  if (unknownGates.length > 0)
    return failure(
      'invariant-violation',
      'An active readiness gate is not defined by the policy.',
    );

  const dimensions = policy.dimensions.map((dimension) => {
    const checks = dimension.checks.map((definition) => ({
      ...keyedInputs.get(`${dimension.id}:${definition.id}`)!,
      ...definition,
    }));
    const availablePoints = checks
      .filter(({ state }) => state !== 'not-applicable')
      .reduce((total, { points }) => total + points, 0);
    const earnedPoints = checks
      .filter(({ state }) => state === 'satisfied')
      .reduce((total, { points }) => total + points, 0);
    const blockedPoints = checks
      .filter(({ state }) => state === 'blocked')
      .reduce((total, { points }) => total + points, 0);
    const score =
      availablePoints === 0
        ? 0
        : Math.round((earnedPoints / availablePoints) * 100);
    const weightedContribution = Number(
      ((score * dimension.weightBasisPoints) / 10_000).toFixed(2),
    );
    return {
      id: dimension.id,
      weightBasisPoints: dimension.weightBasisPoints,
      earnedPoints,
      availablePoints,
      blockedPoints,
      score,
      weightedContribution,
      checks,
    };
  });

  const rawWeightedScore = Math.round(
    dimensions.reduce(
      (total, dimension) => total + dimension.weightedContribution,
      0,
    ),
  );
  const activeCaps = input.activeGateIds.map((gateId) => {
    const gate = policy.gates.find(({ id }) => id === gateId)!;
    return {
      id: gate.id,
      severity: gate.severity,
      ...(gate.scoreCap === undefined ? {} : { scoreCap: gate.scoreCap }),
    };
  });
  const numericCaps = activeCaps.flatMap(({ scoreCap }) =>
    scoreCap === undefined ? [] : [scoreCap],
  );
  const finalScore = Math.min(
    rawWeightedScore,
    ...(numericCaps.length > 0 ? numericCaps : [100]),
  );
  const label = readinessLabel(finalScore, activeCaps);
  const explanation = [
    `Raw weighted score ${rawWeightedScore}; final displayed score ${finalScore}.`,
    ...(activeCaps.length === 0
      ? ['No readiness gate is active.']
      : activeCaps.map(
          ({ id, scoreCap }) =>
            `${id}${scoreCap === undefined ? '' : ` caps the score at ${scoreCap}`}.`,
        )),
  ];

  const calculation: ReadinessCalculation = {
    id: input.id,
    calculatedAt: input.calculatedAt,
    policyVersion: policy.policyVersion,
    inputs: input.inputs.map((record) => ({ ...record })),
    dimensions,
    rawWeightedScore,
    activeCaps,
    finalScore,
    label,
    explanation,
    changedRecordIds: changedRecordIds(input.inputs, input.previous),
  };
  const snapshotResult = validateReadinessSnapshot({
    rawScore: calculation.rawWeightedScore,
    finalScore: calculation.finalScore,
    label: calculation.label,
    activeGates: calculation.activeCaps,
    ...(numericCaps.length > 0
      ? { displayedScoreCap: Math.min(...numericCaps) }
      : {}),
    explainedGateIds: calculation.activeCaps.map(({ id }) => id),
  });
  return snapshotResult.ok ? success(calculation) : snapshotResult;
}
