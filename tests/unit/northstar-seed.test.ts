import { describe, expect, it } from 'vitest';

import { northstarFreightSeed } from '../../fixtures/northstar-freight';
import { northstarCurrentReadiness } from '../../fixtures/northstar-readiness';

describe('Northstar Freight complex seed', () => {
  it('keeps the bounded 47,000-row story and critical records visible', () => {
    const evidence = northstarFreightSeed.evidence
      .map(({ proof }) => proof)
      .join(' ');
    expect(evidence).toContain('47,000');
    expect(evidence).toContain('1,842');
    expect(evidence).toContain('one S1');
    expect(evidence).toContain('54%');
  });

  it('reconciles raw score, caps, final score, and label', () => {
    expect(northstarCurrentReadiness.rawWeightedScore).toBe(81);
    expect(northstarCurrentReadiness.activeCaps).toHaveLength(4);
    expect(northstarCurrentReadiness.finalScore).toBe(59);
    expect(northstarCurrentReadiness.label).toBe('not-ready');
  });

  it('contains no raw regional rows or non-fictional identity', () => {
    expect(northstarFreightSeed.project.fictionalNotice).toContain('fictional');
    expect(northstarFreightSeed.evidence).toHaveLength(6);
    expect('rawRows' in northstarFreightSeed).toBe(false);
  });
});
