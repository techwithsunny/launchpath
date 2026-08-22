import { describe, expect, it } from 'vitest';

import { isReconciled } from '../../domain/reconciliation';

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
