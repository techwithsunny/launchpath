import { describe, expect, it } from 'vitest';

import {
  canApprovePreview,
  decidePreview,
  isReconciled,
} from '../../domain/reconciliation';
import { juniperReconciliationSeed } from '../../fixtures/juniper-reconciliation';

describe('isReconciled', () => {
  it('accounts for accepted, rejected, and intentionally skipped rows', () => {
    expect(
      isReconciled({
        inputRows: 120,
        acceptedRows: 104,
        rejectedRows: 11,
        skippedRows: 5,
      }),
    ).toBe(true);
  });
});

describe('migration preview decisions', () => {
  it('approves only a fully reconciled, versioned preview with reasoned exceptions', () => {
    expect(canApprovePreview(juniperReconciliationSeed.preview)).toBe(true);
    const decision = decidePreview(
      juniperReconciliationSeed.preview,
      juniperReconciliationSeed.decision,
    );
    expect(decision).toMatchObject({
      outcome: 'approved',
      evidence: { mappingSetVersion: 2, validatorVersion: 1 },
    });
    expect(Object.isFrozen(decision)).toBe(true);
  });

  it('blocks approval when totals are unbalanced or an exception is not approved', () => {
    const unbalanced = {
      ...juniperReconciliationSeed.preview,
      counts: { ...juniperReconciliationSeed.preview.counts, acceptedRows: 3 },
    };
    expect(() =>
      decidePreview(unbalanced, juniperReconciliationSeed.decision),
    ).toThrow('cannot be approved');
    expect(
      canApprovePreview({
        ...juniperReconciliationSeed.preview,
        exceptions: [{ rows: 1, reason: '', approved: false }],
      }),
    ).toBe(false);
  });

  it('allows explicit rejection even when a preview is unbalanced', () => {
    const evidence = {
      ...juniperReconciliationSeed.preview,
      counts: { ...juniperReconciliationSeed.preview.counts, inputRows: 4 },
    };
    expect(
      decidePreview(evidence, {
        ...juniperReconciliationSeed.decision,
        outcome: 'rejected',
      }),
    ).toMatchObject({ outcome: 'rejected' });
  });
});
