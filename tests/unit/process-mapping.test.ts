import { describe, expect, it } from 'vitest';

import { entityId, isoTimestamp } from '../../domain/contracts';
import {
  logicalProcessOrder,
  reviseProcessStep,
} from '../../domain/process-mapping';

describe('structured process mapping', () => {
  const step = {
    id: entityId<'process-step'>('process_step_1'),
    sortOrder: 2,
    deletedAt: null,
  } as const;

  it('requires an explicit reason and preserves the prior order', () => {
    expect(
      reviseProcessStep({ step, nextSortOrder: 1, reason: '' }),
    ).toMatchObject({ ok: false, error: { code: 'reason-required' } });
    expect(
      reviseProcessStep({
        step,
        nextSortOrder: 1,
        reason: 'Confirmed fictional process order.',
      }),
    ).toEqual({
      ok: true,
      value: {
        stepId: step.id,
        kind: 'reordered',
        previousSortOrder: 2,
        nextSortOrder: 1,
        deletedAt: null,
        reason: 'Confirmed fictional process order.',
      },
    });
  });

  it('marks a deletion without removing the step', () => {
    const deletedAt = isoTimestamp('2026-08-14T10:00:00.000Z');
    expect(
      reviseProcessStep({
        step,
        deleteAt: deletedAt,
        reason: 'Step no longer belongs in the confirmed flow.',
      }),
    ).toMatchObject({
      ok: true,
      value: { kind: 'deleted', previousSortOrder: 2, deletedAt },
    });
  });

  it('orders active steps deterministically and excludes tombstones', () => {
    expect(
      logicalProcessOrder([
        { id: 'b', sortOrder: 2, deletedAt: null },
        { id: 'deleted', sortOrder: 1, deletedAt: '2026-08-14' },
        { id: 'a', sortOrder: 2, deletedAt: null },
      ]).map(({ id }) => id),
    ).toEqual(['a', 'b']);
  });
});
