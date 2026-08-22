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
    { id: 'discovery-scope', weightBasisPoints: 1500, checks: [] },
    {
      id: 'configuration-decisions',
      weightBasisPoints: 1500,
      checks: [],
    },
    { id: 'data-migration', weightBasisPoints: 2000, checks: [] },
    { id: 'integrations', weightBasisPoints: 1500, checks: [] },
    { id: 'uat-defects', weightBasisPoints: 2000, checks: [] },
    { id: 'training-adoption', weightBasisPoints: 1000, checks: [] },
    { id: 'delivery-governance', weightBasisPoints: 500, checks: [] },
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
