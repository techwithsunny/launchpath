import { describe, expect, it } from 'vitest';

import { entityId, isoTimestamp } from '../../domain/contracts';
import {
  approveScopeChange,
  validateScopeOwnership,
  type ScopeItemDraft,
} from '../../domain/scope-control';

const ownedItem: ScopeItemDraft = {
  id: entityId<'scope-item'>('scope_item_1'),
  type: 'in-scope',
  statement: 'Configure the fictional lifecycle.',
  ownerStakeholderId: entityId<'stakeholder'>('stakeholder_1'),
  ownerException: null,
};

describe('scope baseline control', () => {
  it('requires an owner or documented exception for in-scope work', () => {
    expect(
      validateScopeOwnership([
        { ...ownedItem, ownerStakeholderId: null, ownerException: null },
      ]),
    ).toMatchObject({ ok: false, error: { code: 'invariant-violation' } });
    expect(
      validateScopeOwnership([
        {
          ...ownedItem,
          ownerStakeholderId: null,
          ownerException: 'Assigned after the synthetic design review.',
        },
      ]).ok,
    ).toBe(true);
  });

  it('approves a change by producing the next baseline and audit summary', () => {
    expect(
      approveScopeChange({
        changeRequestId: entityId<'change-request'>('change_1'),
        currentBaselineId: entityId<'scope-baseline'>('baseline_1'),
        currentVersion: 1,
        nextBaselineId: entityId<'scope-baseline'>('baseline_2'),
        approvedAt: isoTimestamp('2026-08-20T10:00:00.000Z'),
        approvalStatement: 'Approve the fictional scope change.',
        nextItems: [ownedItem],
      }),
    ).toMatchObject({
      ok: true,
      value: {
        nextVersion: 2,
        audit: { beforeVersion: 1, afterVersion: 2 },
      },
    });
  });

  it('does not approve without an explicit statement', () => {
    expect(
      approveScopeChange({
        changeRequestId: entityId<'change-request'>('change_1'),
        currentBaselineId: entityId<'scope-baseline'>('baseline_1'),
        currentVersion: 1,
        nextBaselineId: entityId<'scope-baseline'>('baseline_2'),
        approvedAt: isoTimestamp('2026-08-20T10:00:00.000Z'),
        approvalStatement: '',
        nextItems: [ownedItem],
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });
});
