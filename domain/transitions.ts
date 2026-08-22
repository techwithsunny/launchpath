import type { EntityId, IsoTimestamp, PolicyVersion } from './contracts';
import { failure, success, type DomainResult } from './errors';
import {
  PROJECT_PHASES,
  type DecisionState,
  type DefectState,
  type IntegrationState,
  type MappingState,
  type ProjectPhase,
  type ReadinessState,
  type ResponseState,
  type SignOffState,
  type UatOutcome,
} from './states';

function hasText(value: string | undefined): boolean {
  return value !== undefined && value.trim().length > 0;
}

function invalidTransition<State extends string>(
  from: State,
  to: State,
): DomainResult<State> {
  return failure(
    'invalid-transition',
    `Transition from ${from} to ${to} is not allowed.`,
  );
}

export type ProjectTransition = Readonly<{
  from: ProjectPhase;
  to: ProjectPhase;
  reason?: string;
  readinessCalculationId?: EntityId<'readiness-calculation'>;
  requiredSignoffsComplete?: boolean;
  goLiveRecordId?: EntityId<'go-live-record'>;
}>;

export function transitionProjectPhase(
  input: ProjectTransition,
): DomainResult<ProjectPhase> {
  const fromIndex = PROJECT_PHASES.indexOf(input.from);
  const toIndex = PROJECT_PHASES.indexOf(input.to);

  if (toIndex === fromIndex) {
    return invalidTransition(input.from, input.to);
  }

  if (toIndex < fromIndex) {
    return hasText(input.reason)
      ? success(input.to)
      : failure(
          'reason-required',
          'Moving a project backward requires a reason.',
        );
  }

  if (toIndex !== fromIndex + 1) {
    return invalidTransition(input.from, input.to);
  }

  if (
    input.to === 'ready-for-go-live' &&
    (input.readinessCalculationId === undefined ||
      input.requiredSignoffsComplete !== true)
  ) {
    return failure(
      'missing-evidence',
      'Ready for go-live requires a current readiness calculation and all required sign-offs.',
      ['readiness-calculation', 'required-sign-offs'],
    );
  }

  if (input.to === 'live' && input.goLiveRecordId === undefined) {
    return failure(
      'missing-evidence',
      'Live requires an explicit go-live record.',
      ['go-live-record'],
    );
  }

  return success(input.to);
}

const responseTransitions: Record<ResponseState, readonly ResponseState[]> = {
  draft: ['submitted'],
  submitted: ['clarification-needed', 'confirmed'],
  'clarification-needed': ['submitted'],
  confirmed: ['superseded'],
  superseded: [],
};

export function transitionResponseState(
  from: ResponseState,
  to: ResponseState,
): DomainResult<ResponseState> {
  return responseTransitions[from].includes(to)
    ? success(to)
    : invalidTransition(from, to);
}

const decisionTransitions: Record<DecisionState, readonly DecisionState[]> = {
  proposed: ['needs-information', 'approved', 'rejected'],
  'needs-information': ['proposed', 'approved', 'rejected'],
  approved: ['superseded'],
  rejected: ['superseded'],
  superseded: [],
};

export type DecisionTransition = Readonly<{
  from: DecisionState;
  to: DecisionState;
  approvalEventId?: EntityId<'approval-event'>;
  replacementDecisionId?: EntityId<'configuration-decision'>;
}>;

export function transitionDecisionState(
  input: DecisionTransition,
): DomainResult<DecisionState> {
  if (!decisionTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (input.to === 'approved' && input.approvalEventId === undefined) {
    return failure(
      'missing-evidence',
      'An approval event is required before a decision is approved.',
      ['approval-event'],
    );
  }

  if (input.to === 'superseded' && input.replacementDecisionId === undefined) {
    return failure(
      'missing-evidence',
      'A superseded decision must reference its replacement.',
      ['replacement-decision'],
    );
  }

  return success(input.to);
}

const mappingTransitions: Record<MappingState, readonly MappingState[]> = {
  draft: ['validated', 'rejected'],
  validated: ['approved-for-simulated-import', 'rejected', 'superseded'],
  'approved-for-simulated-import': ['superseded'],
  rejected: ['superseded'],
  superseded: [],
};

export type MappingTransition = Readonly<{
  from: MappingState;
  to: MappingState;
  validationRunId?: EntityId<'validation-run'>;
  reconciliationBalanced?: boolean;
  approvalEventId?: EntityId<'approval-event'>;
}>;

export function transitionMappingState(
  input: MappingTransition,
): DomainResult<MappingState> {
  if (!mappingTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (input.to === 'validated' && input.validationRunId === undefined) {
    return failure(
      'missing-evidence',
      'A validated mapping requires a validation run.',
      ['validation-run'],
    );
  }

  if (
    input.to === 'approved-for-simulated-import' &&
    (input.reconciliationBalanced !== true ||
      input.approvalEventId === undefined)
  ) {
    return failure(
      'invariant-violation',
      'A simulated migration approval requires balanced reconciliation and an approval event.',
      ['balanced-reconciliation', 'approval-event'],
    );
  }

  return success(input.to);
}

const integrationTransitions: Record<
  IntegrationState,
  readonly IntegrationState[]
> = {
  draft: ['in-review', 'blocked'],
  'in-review': ['ready', 'blocked'],
  blocked: ['in-review', 'retired'],
  ready: ['blocked', 'retired'],
  retired: [],
};

export type IntegrationTransition = Readonly<{
  from: IntegrationState;
  to: IntegrationState;
  requiredCheckCount?: number;
  passingEvidenceCount?: number;
}>;

export function transitionIntegrationState(
  input: IntegrationTransition,
): DomainResult<IntegrationState> {
  if (!integrationTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (
    input.to === 'ready' &&
    (input.requiredCheckCount === undefined ||
      input.passingEvidenceCount === undefined ||
      input.requiredCheckCount < 1 ||
      input.passingEvidenceCount !== input.requiredCheckCount)
  ) {
    return failure(
      'missing-evidence',
      'Every required integration check needs passing evidence.',
      ['required-integration-checks'],
    );
  }

  return success(input.to);
}

export type UatTransition = Readonly<{
  from: UatOutcome;
  to: UatOutcome;
  previousRunId?: EntityId<'uat-run'>;
  nextRunId?: EntityId<'uat-run'>;
  skippedReason?: string;
}>;

export function transitionUatOutcome(
  input: UatTransition,
): DomainResult<UatOutcome> {
  if (input.from === input.to || input.to === 'not-run') {
    return invalidTransition(input.from, input.to);
  }

  if (input.nextRunId === undefined) {
    return failure(
      'missing-evidence',
      'A UAT outcome requires a new test-run result.',
      ['uat-run'],
    );
  }

  if (
    input.from === 'fail' &&
    input.to === 'pass' &&
    (input.previousRunId === undefined ||
      input.previousRunId === input.nextRunId)
  ) {
    return failure(
      'invariant-violation',
      'A failed UAT case can pass only through a distinct retest run.',
      ['distinct-retest-run'],
    );
  }

  if (input.to === 'skipped' && !hasText(input.skippedReason)) {
    return failure(
      'reason-required',
      'A skipped UAT result requires a reason.',
    );
  }

  return success(input.to);
}

const defectTransitions: Record<DefectState, readonly DefectState[]> = {
  open: ['in-progress', 'resolved'],
  'in-progress': ['resolved'],
  resolved: ['in-progress', 'closed'],
  closed: ['in-progress'],
};

export type DefectTransition = Readonly<{
  from: DefectState;
  to: DefectState;
  resolutionText?: string;
  passingRetestId?: EntityId<'defect-retest'>;
  approvedExceptionId?: EntityId<'approval-event'>;
  reopenReason?: string;
}>;

export function transitionDefectState(
  input: DefectTransition,
): DomainResult<DefectState> {
  if (!defectTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (
    input.to === 'closed' &&
    (!hasText(input.resolutionText) ||
      (input.passingRetestId === undefined &&
        input.approvedExceptionId === undefined))
  ) {
    return failure(
      'invariant-violation',
      'Closing a defect requires resolution text and a passing retest or approved exception.',
      ['resolution-text', 'retest-or-exception'],
    );
  }

  if (
    input.from === 'closed' &&
    input.to === 'in-progress' &&
    !hasText(input.reopenReason)
  ) {
    return failure('reason-required', 'Reopening a defect requires a reason.');
  }

  return success(input.to);
}

const signOffTransitions: Record<SignOffState, readonly SignOffState[]> = {
  draft: ['requested'],
  requested: ['signed', 'declined'],
  signed: ['superseded'],
  declined: ['requested', 'superseded'],
  superseded: [],
};

export type SignOffTransition = Readonly<{
  from: SignOffState;
  to: SignOffState;
  approvalEventId?: EntityId<'approval-event'>;
  signerRole?: string;
  statement?: string;
  signedAt?: IsoTimestamp;
  readinessPolicyVersion?: PolicyVersion;
}>;

export function transitionSignOffState(
  input: SignOffTransition,
): DomainResult<SignOffState> {
  if (!signOffTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (
    input.to === 'signed' &&
    (input.approvalEventId === undefined ||
      !hasText(input.signerRole) ||
      !hasText(input.statement) ||
      input.signedAt === undefined ||
      input.readinessPolicyVersion === undefined)
  ) {
    return failure(
      'missing-evidence',
      'Sign-off requires an approval event, signer role, statement, timestamp, and readiness policy version.',
      [
        'approval-event',
        'signer-role',
        'statement',
        'signed-at',
        'readiness-policy-version',
      ],
    );
  }

  return success(input.to);
}

const readinessTransitions: Record<ReadinessState, readonly ReadinessState[]> =
  {
    'not-calculated': ['current'],
    current: ['stale'],
    stale: ['current'],
  };

export type ReadinessTransition = Readonly<{
  from: ReadinessState;
  to: ReadinessState;
  calculationId?: EntityId<'readiness-calculation'>;
}>;

export function transitionReadinessState(
  input: ReadinessTransition,
): DomainResult<ReadinessState> {
  if (!readinessTransitions[input.from].includes(input.to)) {
    return invalidTransition(input.from, input.to);
  }

  if (input.to === 'current' && input.calculationId === undefined) {
    return failure(
      'missing-evidence',
      'Current readiness requires a stored calculation.',
      ['readiness-calculation'],
    );
  }

  return success(input.to);
}
