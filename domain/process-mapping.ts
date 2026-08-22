import type { EntityId, IsoTimestamp } from './contracts';
import { failure, success, type DomainResult } from './errors';

export type ProcessStepState = Readonly<{
  id: EntityId<'process-step'>;
  sortOrder: number;
  deletedAt: IsoTimestamp | null;
}>;

export type ProcessStepRevision = Readonly<{
  stepId: EntityId<'process-step'>;
  kind: 'reordered' | 'deleted';
  previousSortOrder: number;
  nextSortOrder: number;
  deletedAt: IsoTimestamp | null;
  reason: string;
}>;

export function reviseProcessStep(
  input: Readonly<{
    step: ProcessStepState;
    nextSortOrder?: number;
    deleteAt?: IsoTimestamp;
    reason: string;
  }>,
): DomainResult<ProcessStepRevision> {
  if (input.reason.trim().length === 0) {
    return failure(
      'reason-required',
      'Reordering or deleting a process step requires an audit reason.',
    );
  }
  if (input.step.deletedAt !== null) {
    return failure(
      'invalid-transition',
      'A deleted process step is immutable.',
    );
  }
  if (input.deleteAt === undefined && input.nextSortOrder === undefined) {
    return failure(
      'invariant-violation',
      'A process revision must reorder or mark a step deleted.',
    );
  }
  const nextSortOrder = input.nextSortOrder ?? input.step.sortOrder;
  if (!Number.isSafeInteger(nextSortOrder) || nextSortOrder < 1) {
    return failure(
      'invariant-violation',
      'Process step order must be a positive integer.',
    );
  }

  return success({
    stepId: input.step.id,
    kind: input.deleteAt === undefined ? 'reordered' : 'deleted',
    previousSortOrder: input.step.sortOrder,
    nextSortOrder,
    deletedAt: input.deleteAt ?? null,
    reason: input.reason.trim(),
  });
}

export function logicalProcessOrder<
  Step extends Readonly<{
    sortOrder: number;
    id: string;
    deletedAt: string | null;
  }>,
>(steps: readonly Step[]): readonly Step[] {
  return steps
    .filter((step) => step.deletedAt === null)
    .sort(
      (left, right) =>
        left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
    );
}
