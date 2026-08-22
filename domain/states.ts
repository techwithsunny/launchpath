export const PROJECT_PHASES = [
  'draft',
  'discovery',
  'design',
  'configure',
  'validate',
  'ready-for-go-live',
  'live',
  'adoption',
  'complete',
] as const;
export type ProjectPhase = (typeof PROJECT_PHASES)[number];

export const RESPONSE_STATES = [
  'draft',
  'submitted',
  'clarification-needed',
  'confirmed',
  'superseded',
] as const;
export type ResponseState = (typeof RESPONSE_STATES)[number];

export const DECISION_STATES = [
  'proposed',
  'needs-information',
  'approved',
  'rejected',
  'superseded',
] as const;
export type DecisionState = (typeof DECISION_STATES)[number];

export const MAPPING_STATES = [
  'draft',
  'validated',
  'approved-for-simulated-import',
  'rejected',
  'superseded',
] as const;
export type MappingState = (typeof MAPPING_STATES)[number];

export const INTEGRATION_STATES = [
  'draft',
  'in-review',
  'blocked',
  'ready',
  'retired',
] as const;
export type IntegrationState = (typeof INTEGRATION_STATES)[number];

export const UAT_OUTCOMES = [
  'not-run',
  'pass',
  'fail',
  'blocked',
  'skipped',
] as const;
export type UatOutcome = (typeof UAT_OUTCOMES)[number];

export const DEFECT_STATES = [
  'open',
  'in-progress',
  'resolved',
  'closed',
] as const;
export type DefectState = (typeof DEFECT_STATES)[number];

export const SIGN_OFF_STATES = [
  'draft',
  'requested',
  'signed',
  'declined',
  'superseded',
] as const;
export type SignOffState = (typeof SIGN_OFF_STATES)[number];

export const READINESS_STATES = ['not-calculated', 'current', 'stale'] as const;
export type ReadinessState = (typeof READINESS_STATES)[number];

export const READINESS_LABELS = [
  'ready',
  'ready-with-conditions',
  'at-risk',
  'not-ready',
] as const;
export type ReadinessLabel = (typeof READINESS_LABELS)[number];
