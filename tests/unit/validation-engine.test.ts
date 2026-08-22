import { describe, expect, it } from 'vitest';

import {
  escapeFormulaLikeCell,
  validateRows,
} from '../../domain/validation-engine';
import { juniperValidationSeed } from '../../fixtures/juniper-validation';

describe('bounded validation engine', () => {
  it('reproduces aggregated issue counts from deterministic rules', () => {
    const rows = [
      {
        external_id: 'D-1',
        amount: '100',
        close_date: '2026-09-30',
        email: 'owner@example.test',
        stage: 'Qualified',
        organisation_id: 'ORG-001',
        owner_id: 'U-1',
        reviewer_id: 'U-2',
      },
      {
        external_id: 'D-2',
        amount: 'bad',
        close_date: '2026-09-31',
        email: 'bad',
        stage: 'Unknown',
        organisation_id: 'ORG-999',
        owner_id: 'U-1',
        reviewer_id: 'U-1',
      },
    ];
    const first = validateRows(rows, juniperValidationSeed.rules);
    expect(first).toEqual(validateRows(rows, juniperValidationSeed.rules));
    expect(first).toMatchObject({
      ok: true,
      value: { counts: { blocker: 1, error: 3, warning: 2 } },
    });
  });

  it('bounds execution before accepting an oversized run', () => {
    expect(validateRows([{}, {}], [], 1)).toMatchObject({
      ok: false,
      error: { code: 'invariant-violation' },
    });
  });

  it.each(['=2+2', '+SUM(A1)', '-1+1', '@cmd'])(
    'escapes formula-like export cell %s',
    (value) => {
      expect(escapeFormulaLikeCell(value)).toBe(`'${value}`);
    },
  );
});
