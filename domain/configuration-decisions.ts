import type { EntityId, IsoTimestamp } from './contracts';
import { failure, success, type DomainResult } from './errors';
import { transitionDecisionState } from './transitions';

export type ConfigurationOption = Readonly<{
  id: EntityId<'configuration-option'>;
  label: string;
}>;

export function approveConfigurationDecision(
  input: Readonly<{
    decisionId: EntityId<'configuration-decision'>;
    options: readonly ConfigurationOption[];
    selectedOptionId: EntityId<'configuration-option'>;
    rationale: string;
    approvalEventId: EntityId<'approval-event'>;
    approvalStatement: string;
    approvedAt: IsoTimestamp;
  }>,
): DomainResult<
  Readonly<{
    status: 'approved';
    selectedOption: ConfigurationOption;
    approvedAt: IsoTimestamp;
  }>
> {
  const selected = input.options.find(
    (option) => option.id === input.selectedOptionId,
  );
  if (selected === undefined) {
    return failure(
      'invariant-violation',
      'The selected option must belong to the decision.',
      ['selected-option'],
    );
  }
  if (input.rationale.trim().length === 0) {
    return failure('reason-required', 'An approved decision needs rationale.');
  }
  if (input.approvalStatement.trim().length === 0) {
    return failure(
      'missing-evidence',
      'An explicit approval statement is required.',
      ['approval-statement'],
    );
  }
  const transition = transitionDecisionState({
    from: 'proposed',
    to: 'approved',
    approvalEventId: input.approvalEventId,
  });
  if (!transition.ok) return transition;
  return success({
    status: 'approved',
    selectedOption: selected,
    approvedAt: input.approvedAt,
  });
}
