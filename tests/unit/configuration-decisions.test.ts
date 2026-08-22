import { describe, expect, it } from 'vitest';

import { entityId, isoTimestamp } from '../../domain/contracts';
import { approveConfigurationDecision } from '../../domain/configuration-decisions';

const option = {
  id: entityId<'configuration-option'>('option_1'),
  label: 'Fictional shared pipeline',
};

const valid = {
  decisionId: entityId<'configuration-decision'>('decision_1'),
  options: [option],
  selectedOptionId: option.id,
  rationale: 'One pipeline keeps the fictional operating model observable.',
  approvalEventId: entityId<'approval-event'>('approval_1'),
  approvalStatement: 'Approve the fictional shared pipeline.',
  approvedAt: isoTimestamp('2026-08-18T10:00:00.000Z'),
};

describe('configuration decisions', () => {
  it('approves a selected option with rationale and explicit evidence', () => {
    expect(approveConfigurationDecision(valid)).toMatchObject({
      ok: true,
      value: { status: 'approved', selectedOption: option },
    });
  });

  it('rejects an option that is not part of the decision', () => {
    expect(
      approveConfigurationDecision({
        ...valid,
        selectedOptionId: entityId<'configuration-option'>(
          'option_inaccessible',
        ),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: 'invariant-violation' },
    });
  });

  it('requires rationale and an explicit approval statement', () => {
    expect(
      approveConfigurationDecision({ ...valid, rationale: ' ' }),
    ).toMatchObject({ ok: false, error: { code: 'reason-required' } });
    expect(
      approveConfigurationDecision({ ...valid, approvalStatement: '' }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });
});
