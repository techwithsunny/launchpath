import { describe, expect, it } from 'vitest';

import {
  DEFAULT_READINESS_POLICY_V1,
  validateReadinessPolicy,
  validateReadinessSnapshot,
} from '../../domain/readiness-policy';

describe('readiness policy schema', () => {
  it('pins the default policy schema, version, weights, and gates', () => {
    const result = validateReadinessPolicy(DEFAULT_READINESS_POLICY_V1);
    const totalWeight = DEFAULT_READINESS_POLICY_V1.dimensions.reduce(
      (total, dimension) => total + dimension.weightBasisPoints,
      0,
    );

    expect(result.ok).toBe(true);
    expect(DEFAULT_READINESS_POLICY_V1.schemaVersion).toBe(1);
    expect(DEFAULT_READINESS_POLICY_V1.policyVersion).toBe('1.0.0');
    expect(totalWeight).toBe(10_000);
    expect(DEFAULT_READINESS_POLICY_V1.gates).toHaveLength(5);
  });

  it('rejects a policy whose dimension weights do not total 100 percent', () => {
    const invalidPolicy = {
      ...DEFAULT_READINESS_POLICY_V1,
      dimensions: DEFAULT_READINESS_POLICY_V1.dimensions.map(
        (dimension, index) =>
          index === 0 ? { ...dimension, weightBasisPoints: 1400 } : dimension,
      ),
    };

    expect(validateReadinessPolicy(invalidPolicy).ok).toBe(false);
  });
});

describe('readiness snapshot invariants', () => {
  it('rejects a snapshot that hides an active critical cap', () => {
    const result = validateReadinessSnapshot({
      rawScore: 92,
      finalScore: 92,
      label: 'ready',
      activeGates: [
        { id: 'open-s1-defect', severity: 'critical', scoreCap: 59 },
      ],
      explainedGateIds: [],
    });

    expect(result.ok).toBe(false);
  });

  it('accepts a capped snapshot that exposes its gate and explanation', () => {
    const result = validateReadinessSnapshot({
      rawScore: 92,
      finalScore: 59,
      label: 'not-ready',
      activeGates: [
        { id: 'open-s1-defect', severity: 'critical', scoreCap: 59 },
      ],
      displayedScoreCap: 59,
      explainedGateIds: ['open-s1-defect'],
    });

    expect(result.ok).toBe(true);
  });
});
