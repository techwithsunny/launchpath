import { describe, expect, it } from 'vitest';

import {
  calculateReadiness,
  readinessLabel,
} from '../../domain/readiness-policy';
import {
  juniperCurrentReadiness,
  juniperPreviousReadiness,
  juniperReadinessInputs,
} from '../../fixtures/juniper-readiness';

describe('versioned readiness engine', () => {
  it('applies the exact label boundaries', () => {
    expect(readinessLabel(90)).toBe('ready');
    expect(readinessLabel(89)).toBe('ready-with-conditions');
    expect(readinessLabel(75)).toBe('ready-with-conditions');
    expect(readinessLabel(74)).toBe('at-risk');
  });

  it('removes an audited not-applicable check from its denominator', () => {
    const data = juniperCurrentReadiness.dimensions.find(
      ({ id }) => id === 'data-migration',
    );
    expect(data).toMatchObject({
      earnedPoints: 80,
      availablePoints: 80,
      score: 100,
    });
  });

  it('fails closed for missing inputs or unaudited not-applicable evidence', () => {
    expect(
      calculateReadiness({
        id: 'missing',
        calculatedAt: '2026-08-23T18:00:00.000Z',
        inputs: juniperReadinessInputs.slice(1),
        activeGateIds: [],
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
    const unaudited = juniperReadinessInputs.map((record) =>
      record.state === 'not-applicable'
        ? { ...record, notApplicableAuditEventId: '' }
        : record,
    );
    expect(
      calculateReadiness({
        id: 'unaudited',
        calculatedAt: '2026-08-23T18:00:00.000Z',
        inputs: unaudited,
        activeGateIds: [],
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });

  it('uses the strictest cap and label when gates conflict', () => {
    const result = calculateReadiness({
      id: 'capped',
      calculatedAt: '2026-08-23T18:00:00.000Z',
      inputs: juniperReadinessInputs,
      activeGateIds: [
        'missing-required-sign-off',
        'critical-integration-without-passing-contract-tests',
        'open-s1-defect',
      ],
    });
    expect(result).toMatchObject({
      ok: true,
      value: { rawWeightedScore: 91, finalScore: 59, label: 'not-ready' },
    });
  });

  it('stores the capped final score, immutable inputs, and changed records', () => {
    expect(juniperPreviousReadiness.finalScore).toBe(64);
    expect(juniperCurrentReadiness).toMatchObject({
      rawWeightedScore: 91,
      finalScore: 91,
      label: 'ready',
    });
    expect(juniperCurrentReadiness.changedRecordIds).toHaveLength(4);
    expect(juniperCurrentReadiness.inputs).not.toBe(juniperReadinessInputs);
  });
});
