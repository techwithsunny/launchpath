import { deterministicId } from '../domain/determinism';
import {
  calculateReadiness,
  type ReadinessCalculation,
  type ReadinessCheckInput,
} from '../domain/readiness-policy';

function input(
  dimensionId: ReadinessCheckInput['dimensionId'],
  checkId: string,
  state: ReadinessCheckInput['state'],
  evidence: string,
  notApplicable?: Readonly<{ reason: string; auditEventId: string }>,
): ReadinessCheckInput {
  return {
    recordId: deterministicId<'readiness-input'>(
      'readiness-input',
      `Juniper ${dimensionId} ${checkId}`,
    ),
    dimensionId,
    checkId,
    state,
    evidence,
    ...(notApplicable
      ? {
          notApplicableReason: notApplicable.reason,
          notApplicableAuditEventId: notApplicable.auditEventId,
        }
      : {}),
  };
}

export const juniperReadinessInputs = [
  input(
    'discovery-scope',
    'confirmed-requirements',
    'satisfied',
    'Four confirmed requirements retain source and acceptance evidence.',
  ),
  input(
    'discovery-scope',
    'published-scope',
    'satisfied',
    'Published scope baseline v2 is immutable.',
  ),
  input(
    'configuration-decisions',
    'required-decisions-approved',
    'satisfied',
    'All required configuration decisions have explicit approval events.',
  ),
  input(
    'configuration-decisions',
    'decision-requirement-links',
    'satisfied',
    'Decision-to-requirement links reconcile.',
  ),
  input(
    'configuration-decisions',
    'optional-automation-note',
    'missing',
    'Optional lifecycle automation note remains open.',
  ),
  input(
    'data-migration',
    'reconciliation-balanced',
    'satisfied',
    '11,800 inputs reconcile to accepted, rejected, and skipped totals.',
  ),
  input(
    'data-migration',
    'preview-approved',
    'satisfied',
    'Migration preview approval is recorded.',
  ),
  input(
    'data-migration',
    'legacy-archive-export',
    'not-applicable',
    'No archive export is required for the replacement rollout.',
    {
      reason:
        'Juniper retains its source CSVs under its separate fictional retention policy.',
      auditEventId: deterministicId<'audit-event'>(
        'audit-event',
        'Juniper archive export not applicable',
      ),
    },
  ),
  input(
    'integrations',
    'critical-contract-tests',
    'satisfied',
    'All required billing API contract checks pass.',
  ),
  input(
    'integrations',
    'retry-idempotency-evidence',
    'satisfied',
    'Webhook retry and duplicate-delivery evidence passes.',
  ),
  input(
    'integrations',
    'production-observability',
    'missing',
    'Production monitoring confirmation is scheduled before go-live.',
  ),
  input(
    'uat-defects',
    'uat-coverage-reconciled',
    'satisfied',
    'All 18 UAT cases link to confirmed requirements.',
  ),
  input(
    'uat-defects',
    'required-sign-offs-current',
    'satisfied',
    'Customer and implementation signatures are current at scope v3.',
  ),
  input(
    'training-adoption',
    'training-plan-owned',
    'satisfied',
    'Sales and customer-success training have named owners.',
  ),
  input(
    'training-adoption',
    'adoption-measures-defined',
    'satisfied',
    'Activation and weekly-use measures have definitions and sources.',
  ),
  input(
    'training-adoption',
    'training-completion-target',
    'missing',
    'Cohort completion is not yet due.',
  ),
  input(
    'delivery-governance',
    'milestone-owners-current',
    'satisfied',
    'Every active milestone has a current owner.',
  ),
  input(
    'delivery-governance',
    'critical-risks-owned',
    'satisfied',
    'Critical-risk ownership and mitigation are current.',
  ),
  input(
    'delivery-governance',
    'customer-actions-current',
    'missing',
    'One customer roster action is still in progress.',
  ),
] as const satisfies readonly ReadinessCheckInput[];

const earlyMissing = new Set([
  'confirmed-requirements',
  'required-decisions-approved',
  'decision-requirement-links',
  'critical-contract-tests',
]);

export const juniperPreviousReadinessInputs = juniperReadinessInputs.map(
  (record) =>
    earlyMissing.has(record.checkId)
      ? {
          ...record,
          state: 'missing' as const,
          evidence: `Earlier snapshot lacked: ${record.evidence}`,
        }
      : record,
);

function unwrap(
  calculation: ReturnType<typeof calculateReadiness>,
): ReadinessCalculation {
  if (!calculation.ok) throw new Error(calculation.error.message);
  return calculation.value;
}

export const juniperPreviousReadiness = unwrap(
  calculateReadiness({
    id: deterministicId<'readiness-calculation'>(
      'readiness-calculation',
      'Juniper readiness 64',
    ),
    calculatedAt: '2026-08-20T12:00:00.000Z',
    inputs: juniperPreviousReadinessInputs,
    activeGateIds: [],
  }),
);

export const juniperCurrentReadiness = unwrap(
  calculateReadiness({
    id: deterministicId<'readiness-calculation'>(
      'readiness-calculation',
      'Juniper readiness 91',
    ),
    calculatedAt: '2026-08-23T18:00:00.000Z',
    inputs: juniperReadinessInputs,
    activeGateIds: [],
    previous: juniperPreviousReadiness,
  }),
);
