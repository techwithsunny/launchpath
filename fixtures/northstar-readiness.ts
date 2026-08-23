import { deterministicId } from '../domain/determinism';
import {
  calculateReadiness,
  type ReadinessCheckInput,
} from '../domain/readiness-policy';

const missingChecks = new Set([
  'critical-contract-tests',
  'required-sign-offs-current',
  'training-completion-target',
]);

const evidenceByCheck: Readonly<Record<string, string>> = {
  'critical-contract-tests':
    'The synthetic event webhook signature-failure scenario remains unstable.',
  'required-sign-offs-current':
    'Executive sign-off is incomplete while the S1 access defect remains open.',
  'training-completion-target':
    'The fictional West region is at 54% completion against an 85% target.',
};

const dimensions = [
  ['discovery-scope', ['confirmed-requirements', 'published-scope']],
  [
    'configuration-decisions',
    [
      'required-decisions-approved',
      'decision-requirement-links',
      'optional-automation-note',
    ],
  ],
  [
    'data-migration',
    ['reconciliation-balanced', 'preview-approved', 'legacy-archive-export'],
  ],
  [
    'integrations',
    [
      'critical-contract-tests',
      'retry-idempotency-evidence',
      'production-observability',
    ],
  ],
  ['uat-defects', ['uat-coverage-reconciled', 'required-sign-offs-current']],
  [
    'training-adoption',
    [
      'training-plan-owned',
      'adoption-measures-defined',
      'training-completion-target',
    ],
  ],
  [
    'delivery-governance',
    [
      'milestone-owners-current',
      'critical-risks-owned',
      'customer-actions-current',
    ],
  ],
] as const satisfies readonly (readonly [
  ReadinessCheckInput['dimensionId'],
  readonly string[],
])[];

export const northstarReadinessInputs = dimensions.flatMap(
  ([dimensionId, checkIds]) =>
    checkIds.map((checkId): ReadinessCheckInput => ({
      recordId: deterministicId<'readiness-input'>(
        'readiness-input',
        `Northstar ${dimensionId} ${checkId}`,
      ),
      dimensionId,
      checkId,
      state: missingChecks.has(checkId) ? 'missing' : 'satisfied',
      evidence:
        evidenceByCheck[checkId] ??
        `Northstar synthetic evidence satisfies ${checkId.replaceAll('-', ' ')}.`,
    })),
);

const result = calculateReadiness({
  id: deterministicId<'readiness-calculation'>(
    'readiness-calculation',
    'Northstar readiness capped at 59',
  ),
  calculatedAt: '2026-10-12T17:00:00.000Z',
  inputs: northstarReadinessInputs,
  activeGateIds: [
    'failed-reconciliation-or-unapproved-preview',
    'open-s1-defect',
    'missing-required-sign-off',
    'critical-integration-without-passing-contract-tests',
  ],
});

if (!result.ok) throw new Error(result.error.message);

export const northstarCurrentReadiness = result.value;
