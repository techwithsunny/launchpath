import type { EntityId, IsoTimestamp } from './contracts';
import { failure, success, type DomainResult } from './errors';

export type ScopeItemType =
  'in-scope' | 'out-of-scope' | 'assumption' | 'dependency' | 'constraint';

export type ScopeItemDraft = Readonly<{
  id: EntityId<'scope-item'>;
  type: ScopeItemType;
  statement: string;
  ownerStakeholderId: EntityId<'stakeholder'> | null;
  ownerException: string | null;
}>;

export function validateScopeOwnership(
  items: readonly ScopeItemDraft[],
): DomainResult<readonly ScopeItemDraft[]> {
  const invalid = items.filter(
    (item) =>
      item.type === 'in-scope' &&
      item.ownerStakeholderId === null &&
      (item.ownerException === null || item.ownerException.trim().length === 0),
  );
  return invalid.length === 0
    ? success(items)
    : failure(
        'invariant-violation',
        'Every in-scope item needs an owner or a documented exception.',
        invalid.map((item) => item.id),
      );
}

export type ApprovedScopeChange = Readonly<{
  changeRequestId: EntityId<'change-request'>;
  previousBaselineId: EntityId<'scope-baseline'>;
  nextBaselineId: EntityId<'scope-baseline'>;
  nextVersion: number;
  approvedAt: IsoTimestamp;
  audit: Readonly<{
    action: 'scope.change.approved';
    beforeVersion: number;
    afterVersion: number;
  }>;
}>;

export function approveScopeChange(
  input: Readonly<{
    changeRequestId: EntityId<'change-request'>;
    currentBaselineId: EntityId<'scope-baseline'>;
    currentVersion: number;
    nextBaselineId: EntityId<'scope-baseline'>;
    approvedAt: IsoTimestamp;
    approvalStatement: string;
    nextItems: readonly ScopeItemDraft[];
  }>,
): DomainResult<ApprovedScopeChange> {
  if (input.approvalStatement.trim().length === 0) {
    return failure(
      'missing-evidence',
      'Scope approval requires an explicit approval statement.',
      ['approval-statement'],
    );
  }
  const ownership = validateScopeOwnership(input.nextItems);
  if (!ownership.ok) return ownership;
  if (!Number.isSafeInteger(input.currentVersion) || input.currentVersion < 1) {
    return failure('invariant-violation', 'Baseline version must be positive.');
  }

  return success({
    changeRequestId: input.changeRequestId,
    previousBaselineId: input.currentBaselineId,
    nextBaselineId: input.nextBaselineId,
    nextVersion: input.currentVersion + 1,
    approvedAt: input.approvedAt,
    audit: {
      action: 'scope.change.approved',
      beforeVersion: input.currentVersion,
      afterVersion: input.currentVersion + 1,
    },
  });
}
