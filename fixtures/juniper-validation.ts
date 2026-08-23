import { deterministicId } from '../domain/determinism';
import type {
  ValidationIssue,
  ValidationRule,
} from '../domain/validation-engine';
import { juniperMappingSeed } from './juniper-mappings';

const rule = (
  field: string,
  kind: ValidationRule['kind'],
  severity: ValidationRule['severity'],
  parameter?: ValidationRule['parameter'],
): ValidationRule => ({
  id: deterministicId<'validation-rule'>(
    'validation-rule',
    `Juniper deal ${field} ${kind}`,
  ),
  field,
  kind,
  severity,
  ...(parameter === undefined ? {} : { parameter }),
});

export const juniperValidationSeed = {
  projectId: juniperMappingSeed.projectId,
  run: {
    id: deterministicId<'validation-run'>(
      'validation-run',
      'Juniper deal validation v1',
    ),
    objectKey: 'deal',
    mappingSetVersion: 1,
    validatorVersion: 1,
    executedAt: '2026-08-23T09:20:00.000Z',
    inputRows: 3,
    durationMs: 8,
  },
  rules: [
    rule('external_id', 'required', 'blocker'),
    rule('amount', 'type', 'error', 'decimal'),
    rule('close_date', 'type', 'error', 'date'),
    rule('email', 'format', 'warning', 'email'),
    rule('stage', 'enum', 'error', ['Discovery', 'Qualified', 'Committed']),
    rule('external_id', 'uniqueness', 'blocker'),
    rule('organisation_id', 'reference', 'blocker', [
      'ORG-001',
      'ORG-002',
      'ORG-003',
    ]),
    rule('organisation_id', 'relationship', 'error', 'external_id'),
    rule('owner_id', 'business-rule', 'warning', {
      operation: 'not-equal',
      otherField: 'reviewer_id',
    }),
  ],
  issues: [
    {
      ruleKind: 'type',
      field: 'amount',
      rowNumber: 3,
      severity: 'error',
      safeValue: 'not-a-number',
      message: 'Expected a decimal amount.',
      disposition: 'open',
    },
    {
      ruleKind: 'type',
      field: 'close_date',
      rowNumber: 2,
      severity: 'error',
      safeValue: '31/09/2026',
      message: 'Expected an ISO date.',
      disposition: 'mapping-fix',
    },
    {
      ruleKind: 'business-rule',
      field: 'owner_id',
      rowNumber: 3,
      severity: 'warning',
      safeValue: "'=cmd|synthetic",
      message: 'Owner and reviewer must differ.',
      disposition: 'accepted-exception',
    },
  ] as const satisfies readonly (Omit<ValidationIssue, 'ruleId'> & {
    ruleKind: string;
    disposition: string;
  })[],
  memoryNote:
    'O(columns + rules) per row; rows are streamed or capped at 20,000 and only 20 safe previews are retained.',
} as const;
