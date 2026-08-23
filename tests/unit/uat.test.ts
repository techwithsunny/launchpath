import { describe, expect, it } from 'vitest';

import {
  recordUatResult,
  requirementCoverage,
  validateUatCoverage,
} from '../../domain/uat';
import { juniperUatSeed } from '../../fixtures/juniper-uat';

describe('UAT suites and coverage', () => {
  it('ships exactly 18 linked Juniper cases and reconciles requirement coverage', () => {
    expect(juniperUatSeed.cases).toHaveLength(18);
    expect(validateUatCoverage(juniperUatSeed.cases)).toEqual({
      ok: true,
      value: { linked: 18, excepted: 0 },
    });
    const coverage = requirementCoverage(
      juniperUatSeed.requirements.map(({ id }) => id),
      juniperUatSeed.cases,
    );
    expect(coverage.reduce((sum, item) => sum + item.caseCount, 0)).toBe(18);
    expect(coverage.every(({ caseCount }) => caseCount > 0)).toBe(true);
  });

  it('requires an approved reason when a case has no requirement link', () => {
    const testCase = juniperUatSeed.cases[0]!;
    expect(
      validateUatCoverage([{ ...testCase, requirementIds: [] }]),
    ).toMatchObject({ ok: false });
    expect(
      validateUatCoverage([
        {
          ...testCase,
          requirementIds: [],
          coverageException: {
            reason: 'Cross-cutting accessibility regression.',
            approved: true,
          },
        },
      ]),
    ).toMatchObject({ ok: true, value: { excepted: 1 } });
  });

  it('records reruns as new immutable events', () => {
    const prior = juniperUatSeed.results[7]!;
    const rerun = recordUatResult({
      ...prior,
      id: 'uat-result-retest',
      outcome: 'passed',
      priorResultId: prior.id,
      recordedAt: '2026-08-24T08:00:00.000Z',
    });
    expect(rerun.id).not.toBe(prior.id);
    expect(rerun.priorResultId).toBe(prior.id);
    expect(Object.isFrozen(rerun)).toBe(true);
  });
});
