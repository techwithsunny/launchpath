import { describe, expect, it } from 'vitest';

import { entityId, isoTimestamp, policyVersion } from '../../domain/contracts';
import type { DomainResult } from '../../domain/errors';
import {
  transitionDecisionState,
  transitionDefectState,
  transitionIntegrationState,
  transitionMappingState,
  transitionProjectPhase,
  transitionReadinessState,
  transitionResponseState,
  transitionSignOffState,
  transitionUatOutcome,
} from '../../domain/transitions';

function errorCode(result: DomainResult<unknown>): string | undefined {
  return result.ok ? undefined : result.error.code;
}

describe('project phase transitions', () => {
  it('rejects skipped phases and backward movement without a reason', () => {
    expect(
      errorCode(transitionProjectPhase({ from: 'draft', to: 'design' })),
    ).toBe('invalid-transition');
    expect(
      errorCode(transitionProjectPhase({ from: 'configure', to: 'discovery' })),
    ).toBe('reason-required');
  });

  it('allows backward movement with a recorded reason', () => {
    expect(
      transitionProjectPhase({
        from: 'configure',
        to: 'discovery',
        reason: 'A fictional stakeholder changed the approved process.',
      }),
    ).toEqual({ ok: true, value: 'discovery' });
  });

  it('requires readiness evidence and sign-offs before ready for go-live', () => {
    expect(
      errorCode(
        transitionProjectPhase({
          from: 'validate',
          to: 'ready-for-go-live',
          requiredSignoffsComplete: true,
        }),
      ),
    ).toBe('missing-evidence');

    expect(
      transitionProjectPhase({
        from: 'validate',
        to: 'ready-for-go-live',
        readinessCalculationId: entityId<'readiness-calculation'>('ready_1'),
        requiredSignoffsComplete: true,
      }),
    ).toEqual({ ok: true, value: 'ready-for-go-live' });
  });

  it('requires an explicit go-live record instead of a passing date', () => {
    expect(
      errorCode(
        transitionProjectPhase({
          from: 'ready-for-go-live',
          to: 'live',
        }),
      ),
    ).toBe('missing-evidence');

    expect(
      transitionProjectPhase({
        from: 'ready-for-go-live',
        to: 'live',
        goLiveRecordId: entityId<'go-live-record'>('go_live_1'),
      }),
    ).toEqual({ ok: true, value: 'live' });
  });
});

describe('evidence-controlled transitions', () => {
  it('keeps response transitions deterministic', () => {
    expect(transitionResponseState('draft', 'submitted')).toEqual({
      ok: true,
      value: 'submitted',
    });
    expect(errorCode(transitionResponseState('draft', 'confirmed'))).toBe(
      'invalid-transition',
    );
  });

  it('does not approve a decision without an approval event', () => {
    expect(
      errorCode(transitionDecisionState({ from: 'proposed', to: 'approved' })),
    ).toBe('missing-evidence');

    expect(
      transitionDecisionState({
        from: 'proposed',
        to: 'approved',
        approvalEventId: entityId<'approval-event'>('approval_1'),
      }),
    ).toEqual({ ok: true, value: 'approved' });
  });

  it('requires validation, reconciliation, and approval for a mapping', () => {
    expect(
      errorCode(transitionMappingState({ from: 'draft', to: 'validated' })),
    ).toBe('missing-evidence');

    expect(
      errorCode(
        transitionMappingState({
          from: 'validated',
          to: 'approved-for-simulated-import',
          reconciliationBalanced: false,
          approvalEventId: entityId<'approval-event'>('approval_2'),
        }),
      ),
    ).toBe('invariant-violation');

    expect(
      transitionMappingState({
        from: 'validated',
        to: 'approved-for-simulated-import',
        reconciliationBalanced: true,
        approvalEventId: entityId<'approval-event'>('approval_2'),
      }),
    ).toEqual({ ok: true, value: 'approved-for-simulated-import' });
  });

  it('keeps an integration unready until every required check passes', () => {
    expect(
      errorCode(
        transitionIntegrationState({
          from: 'in-review',
          to: 'ready',
          requiredCheckCount: 3,
          passingEvidenceCount: 2,
        }),
      ),
    ).toBe('missing-evidence');

    expect(
      transitionIntegrationState({
        from: 'in-review',
        to: 'ready',
        requiredCheckCount: 3,
        passingEvidenceCount: 3,
      }),
    ).toEqual({ ok: true, value: 'ready' });
  });

  it('requires a distinct retest before a failed UAT case passes', () => {
    const failedRunId = entityId<'uat-run'>('uat_run_failed');

    expect(
      errorCode(
        transitionUatOutcome({
          from: 'fail',
          to: 'pass',
          previousRunId: failedRunId,
          nextRunId: failedRunId,
        }),
      ),
    ).toBe('invariant-violation');

    expect(
      transitionUatOutcome({
        from: 'fail',
        to: 'pass',
        previousRunId: failedRunId,
        nextRunId: entityId<'uat-run'>('uat_run_retest'),
      }),
    ).toEqual({ ok: true, value: 'pass' });
  });

  it('requires a reason when a UAT result is skipped', () => {
    expect(
      errorCode(
        transitionUatOutcome({
          from: 'not-run',
          to: 'skipped',
          nextRunId: entityId<'uat-run'>('uat_run_skipped'),
        }),
      ),
    ).toBe('reason-required');
  });

  it('does not close a defect without resolution and retest or exception', () => {
    expect(
      errorCode(
        transitionDefectState({
          from: 'resolved',
          to: 'closed',
          resolutionText: 'Corrected the fictional role fixture.',
        }),
      ),
    ).toBe('invariant-violation');

    expect(
      transitionDefectState({
        from: 'resolved',
        to: 'closed',
        resolutionText: 'Corrected the fictional role fixture.',
        passingRetestId: entityId<'defect-retest'>('retest_1'),
      }),
    ).toEqual({ ok: true, value: 'closed' });
  });

  it('requires the complete approval record before sign-off', () => {
    expect(
      errorCode(transitionSignOffState({ from: 'requested', to: 'signed' })),
    ).toBe('missing-evidence');

    expect(
      transitionSignOffState({
        from: 'requested',
        to: 'signed',
        approvalEventId: entityId<'approval-event'>('approval_signoff'),
        signerRole: 'Fictional customer project owner',
        statement: 'The synthetic UAT scope is accepted.',
        signedAt: isoTimestamp('2026-08-22T11:00:00.000Z'),
        readinessPolicyVersion: policyVersion('1.0.0'),
      }),
    ).toEqual({ ok: true, value: 'signed' });
  });

  it('requires a stored calculation for current readiness', () => {
    expect(
      errorCode(
        transitionReadinessState({
          from: 'not-calculated',
          to: 'current',
        }),
      ),
    ).toBe('missing-evidence');
  });
});
