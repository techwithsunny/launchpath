import { failure, success, type DomainResult } from './errors';
import type { CsvUploadLimits } from './csv-upload';
import {
  mappingRuleSourceFields,
  transformMappingRule,
  type MappingRow,
  type MappingRule,
} from './mapping-engine';
import {
  validateRows,
  type ValidationIssue,
  type ValidationRule,
} from './validation-engine';
import {
  TARGET_FIELD_VALIDATION_POLICY_VERSION,
  normalizeTargetFieldValidationPolicy,
  type TargetFieldDefinition,
  type VersionedRule,
} from './versioned-mapping';

export const PRIVATE_VALIDATOR_VERSION = 1;

export type PrivateValidationLimits = Readonly<{
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  maxRules: number;
  maxIssues: number;
  previewIssues: number;
  maxCellCharacters: number;
}>;

export const DEFAULT_PRIVATE_VALIDATION_LIMITS: PrivateValidationLimits =
  Object.freeze({
    maxBytes: 5 * 1024 * 1024,
    maxRows: 20_000,
    maxColumns: 100,
    maxRules: 250,
    maxIssues: 20_000,
    previewIssues: 20,
    maxCellCharacters: 10_000,
  });

export function privateValidationLimitsForCsv(
  csvLimits: Pick<
    CsvUploadLimits,
    'maxBytes' | 'maxRows' | 'maxColumns' | 'maxCellCharacters'
  >,
): PrivateValidationLimits {
  return {
    ...DEFAULT_PRIVATE_VALIDATION_LIMITS,
    maxBytes: Math.min(
      DEFAULT_PRIVATE_VALIDATION_LIMITS.maxBytes,
      csvLimits.maxBytes,
    ),
    maxRows: Math.min(
      DEFAULT_PRIVATE_VALIDATION_LIMITS.maxRows,
      csvLimits.maxRows,
    ),
    maxColumns: Math.min(
      DEFAULT_PRIVATE_VALIDATION_LIMITS.maxColumns,
      csvLimits.maxColumns,
    ),
    maxCellCharacters: Math.min(
      DEFAULT_PRIVATE_VALIDATION_LIMITS.maxCellCharacters,
      csvLimits.maxCellCharacters,
    ),
  };
}

export type ValidationEvidencePins = Readonly<{
  uploadId: string;
  uploadChecksum: string;
  uploadVersion: number;
  targetSchemaId: string;
  targetSchemaVersion: number;
  targetSchemaRecordVersion: number;
  mappingSetId: string;
  mappingVersion: number;
  mappingRecordVersion: number;
  transformPolicyVersion: 1;
  validationPolicyVersion: 1;
  validatorVersion: number;
  limits: PrivateValidationLimits;
}>;

export type IntentionalSkip = Readonly<{
  rowNumber: number;
  reason: string;
}>;

export type ReconciliationPartition = Readonly<{
  inputRows: number;
  acceptedRows: number;
  rejectedRows: number;
  intentionallySkippedRows: number;
  duplicateRows: number;
  warningRows: number;
  exceptionRows: number;
  blockingIssueRows: number;
}>;

export type PersistableValidationIssue = ValidationIssue &
  Readonly<{
    disposition: 'open';
  }>;

export type PrivateValidationEvidence = Readonly<{
  pins: ValidationEvidencePins;
  rules: readonly ValidationRule[];
  issues: readonly PersistableValidationIssue[];
  issueCounts: Readonly<{ warning: number; error: number; blocker: number }>;
  reconciliation: ReconciliationPartition;
  skipped: readonly IntentionalSkip[];
}>;

function uniqueStrings(values: readonly string[]): readonly string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function outputsForRule(rule: MappingRule): readonly string[] {
  if (rule.kind === 'enum') return uniqueStrings(Object.values(rule.values));
  if (rule.kind === 'lookup') return uniqueStrings(Object.values(rule.table));
  return [];
}

/** Builds the immutable v1 validator contract from the published schema and mapping. */
export function buildPrivateValidationRules(
  input: Readonly<{
    fields: readonly TargetFieldDefinition[];
    mappingRules: readonly VersionedRule[];
  }>,
): readonly ValidationRule[] {
  const rules: ValidationRule[] = [];
  const add = (
    field: string,
    kind: ValidationRule['kind'],
    severity: ValidationRule['severity'],
    parameter?: ValidationRule['parameter'],
  ) => {
    rules.push({
      id: `validator-v${PRIVATE_VALIDATOR_VERSION}:${field}:${kind}`,
      field,
      kind,
      severity,
      ...(parameter === undefined ? {} : { parameter }),
    });
  };
  for (const field of input.fields) {
    const policy = normalizeTargetFieldValidationPolicy(field.validationPolicy);
    if (policy === null) continue;
    if (field.required) add(field.key, 'required', 'blocker');
    if (['boolean', 'date', 'decimal'].includes(field.dataType))
      add(field.key, 'type', 'error', field.dataType);
    if (field.dataType === 'email') add(field.key, 'format', 'error', 'email');
    const mappingRule = input.mappingRules.find(
      (entry) => entry.targetFieldKey === field.key,
    )?.rule;
    if (mappingRule?.kind === 'enum')
      add(field.key, 'enum', 'error', outputsForRule(mappingRule));
    if (
      field.dataType === 'reference' &&
      field.referenceObjectKey !== null &&
      mappingRule?.kind === 'lookup' &&
      mappingRule.syntheticReference
    )
      add(field.key, 'reference', 'blocker', outputsForRule(mappingRule));
    if (policy.unique) add(field.key, 'uniqueness', 'blocker');
    if (policy.relationshipRequiredField !== null)
      add(field.key, 'relationship', 'error', policy.relationshipRequiredField);
    if (policy.notEqualField !== null)
      add(field.key, 'business-rule', 'error', {
        operation: 'not-equal',
        otherField: policy.notEqualField,
      });
  }
  return rules;
}

function transformFailureRule(
  rules: readonly ValidationRule[],
  field: string,
  mappingRule: MappingRule,
): ValidationRule {
  const preferredKind =
    mappingRule.kind === 'date'
      ? 'type'
      : mappingRule.kind === 'enum'
        ? 'enum'
        : mappingRule.kind === 'lookup'
          ? 'reference'
          : 'transform';
  return (
    rules.find(
      (rule) => rule.field === field && rule.kind === preferredKind,
    ) ?? {
      id: `validator-v${PRIVATE_VALIDATOR_VERSION}:${field}:transform`,
      field,
      kind: 'transform',
      severity: 'blocker',
    }
  );
}

export function privateValidationLimitsAreValid(
  limits: PrivateValidationLimits,
): boolean {
  return (
    Number.isSafeInteger(limits.maxBytes) &&
    limits.maxBytes >= 1 &&
    limits.maxBytes <= 5 * 1024 * 1024 &&
    Number.isSafeInteger(limits.maxRows) &&
    limits.maxRows >= 1 &&
    limits.maxRows <= 20_000 &&
    Number.isSafeInteger(limits.maxColumns) &&
    limits.maxColumns >= 1 &&
    limits.maxColumns <= 100 &&
    Number.isSafeInteger(limits.maxRules) &&
    limits.maxRules >= 1 &&
    limits.maxRules <= 250 &&
    Number.isSafeInteger(limits.maxIssues) &&
    limits.maxIssues >= 1 &&
    limits.maxIssues <= 20_000 &&
    Number.isSafeInteger(limits.previewIssues) &&
    limits.previewIssues >= 1 &&
    limits.previewIssues <= 20 &&
    Number.isSafeInteger(limits.maxCellCharacters) &&
    limits.maxCellCharacters >= 1 &&
    limits.maxCellCharacters <= 10_000
  );
}

function validateSkips(
  skips: readonly IntentionalSkip[],
  inputRows: number,
): DomainResult<ReadonlyMap<number, IntentionalSkip>> {
  if (skips.length > Math.min(inputRows, 1_000))
    return failure(
      'invariant-violation',
      'Intentional skips exceed the configured evidence bound.',
    );
  const byRow = new Map<number, IntentionalSkip>();
  for (const skip of skips) {
    if (
      !Number.isSafeInteger(skip.rowNumber) ||
      skip.rowNumber < 1 ||
      skip.rowNumber > inputRows ||
      skip.reason.trim().length < 4 ||
      skip.reason.length > 240 ||
      byRow.has(skip.rowNumber)
    )
      return failure(
        'invariant-violation',
        'Every intentional skip needs one in-range row and a bounded reason.',
      );
    byRow.set(skip.rowNumber, {
      rowNumber: skip.rowNumber,
      reason: skip.reason.trim(),
    });
  }
  return success(byRow);
}

export function parseIntentionalSkipInput(
  rows: string | undefined,
  reason: string | undefined,
): DomainResult<readonly IntentionalSkip[]> {
  if (rows === undefined || rows.trim().length === 0) return success([]);
  const tokens = rows.split(',').map((value) => value.trim());
  if (
    reason === undefined ||
    reason.trim().length < 4 ||
    reason.length > 240 ||
    tokens.length < 1 ||
    tokens.length > 1_000 ||
    tokens.some((value) => !/^[1-9]\d*$/u.test(value))
  )
    return failure(
      'invariant-violation',
      'Intentional skips need unique positive row numbers and one bounded reason.',
    );
  const values = tokens.map(Number);
  if (
    values.some((value) => !Number.isSafeInteger(value)) ||
    new Set(values).size !== values.length
  )
    return failure(
      'invariant-violation',
      'Intentional skips need unique positive row numbers and one bounded reason.',
    );
  return success(
    values.map((rowNumber) => ({ rowNumber, reason: reason.trim() })),
  );
}

export function runPrivateValidation(
  input: Readonly<{
    pins: ValidationEvidencePins;
    objectKey: string;
    fields: readonly TargetFieldDefinition[];
    mappingRules: readonly VersionedRule[];
    sourceRows: readonly MappingRow[];
    intentionallySkipped?: readonly IntentionalSkip[];
  }>,
): DomainResult<PrivateValidationEvidence> {
  if (
    input.pins.validatorVersion !== PRIVATE_VALIDATOR_VERSION ||
    input.pins.validationPolicyVersion !==
      TARGET_FIELD_VALIDATION_POLICY_VERSION ||
    !privateValidationLimitsAreValid(input.pins.limits) ||
    input.sourceRows.length < 1 ||
    input.sourceRows.length > input.pins.limits.maxRows
  )
    return failure(
      'invariant-violation',
      'Validation pins or input rows are outside the approved bounds.',
    );
  const skips = validateSkips(
    input.intentionallySkipped ?? [],
    input.sourceRows.length,
  );
  if (!skips.ok) return skips;
  const fieldKeys = new Set(input.fields.map((field) => field.key));
  for (const field of input.fields) {
    const policy = normalizeTargetFieldValidationPolicy(field.validationPolicy);
    if (
      policy === null ||
      [policy.relationshipRequiredField, policy.notEqualField].some(
        (related) =>
          related !== null &&
          (related === field.key || !fieldKeys.has(related)),
      )
    )
      return failure(
        'invariant-violation',
        'Published validation policy metadata is invalid or incomplete.',
      );
  }
  const rules = [
    ...buildPrivateValidationRules({
      fields: input.fields,
      mappingRules: input.mappingRules,
    }),
  ];
  if (rules.length > input.pins.limits.maxRules)
    return failure(
      'invariant-violation',
      'The immutable validator contract has an invalid rule count.',
    );
  const transformedRows: MappingRow[] = [];
  const originalRowNumbers: number[] = [];
  const excludedFieldsByRow = new Map<number, Set<string>>();
  const transformIssues: PersistableValidationIssue[] = [];
  const fieldsByKey = new Map(input.fields.map((field) => [field.key, field]));
  for (const [index, source] of input.sourceRows.entries()) {
    const rowNumber = index + 1;
    if (skips.value.has(rowNumber)) continue;
    const transformed: Record<string, string> = {};
    const localRowNumber = transformedRows.length + 1;
    for (const mapping of input.mappingRules) {
      const field = fieldsByKey.get(mapping.targetFieldKey);
      const sources = mappingRuleSourceFields(mapping.rule);
      const optionalEmpty =
        field?.required === false &&
        sources.length > 0 &&
        sources.every(
          (sourceField) => (source[sourceField] ?? '').trim().length === 0,
        );
      const result = optionalEmpty
        ? success('')
        : transformMappingRule(mapping.rule, source);
      if (result.ok) {
        transformed[mapping.targetFieldKey] = result.value;
        continue;
      }
      let rule = transformFailureRule(
        rules,
        mapping.targetFieldKey,
        mapping.rule,
      );
      if (!rules.some((entry) => entry.id === rule.id)) {
        if (rules.length >= input.pins.limits.maxRules)
          return failure(
            'invariant-violation',
            'The immutable validator contract has an invalid rule count.',
          );
        rules.push(rule);
      } else {
        rule = rules.find((entry) => entry.id === rule.id) ?? rule;
      }
      if (transformIssues.length >= input.pins.limits.maxIssues)
        return failure(
          'invariant-violation',
          'Validation issue evidence exceeds the configured bound.',
        );
      transformIssues.push({
        ruleId: rule.id,
        rowNumber,
        field: mapping.targetFieldKey,
        severity: rule.severity,
        message: `${rule.kind} validation failed for ${rule.field}.`,
        safeValue: optionalEmpty ? '[empty]' : '[redacted]',
        disposition: 'open',
      });
      const excluded = excludedFieldsByRow.get(localRowNumber) ?? new Set();
      excluded.add(mapping.targetFieldKey);
      excludedFieldsByRow.set(localRowNumber, excluded);
      transformed[mapping.targetFieldKey] = '';
    }
    transformedRows.push(transformed);
    originalRowNumbers.push(rowNumber);
  }
  const optionalEmptyFields = new Set(
    input.fields.filter((field) => !field.required).map((field) => field.key),
  );
  const validated = validateRows(
    transformedRows,
    rules,
    input.pins.limits.maxRows,
    {
      maxIssues: input.pins.limits.maxIssues - transformIssues.length,
      redactValues: true,
      optionalEmptyFields,
      excludedFieldsByRow,
    },
  );
  if (!validated.ok) return validated;
  const issues: PersistableValidationIssue[] = [...transformIssues];
  for (const issue of validated.value.issues) {
    const originalRow = originalRowNumbers[issue.rowNumber - 1];
    if (originalRow === undefined)
      return failure(
        'invariant-violation',
        'Validation row lineage could not be reconciled.',
      );
    issues.push({ ...issue, rowNumber: originalRow, disposition: 'open' });
  }
  const blockingRows = new Set(
    issues
      .filter((issue) => issue.severity !== 'warning')
      .map((issue) => issue.rowNumber),
  );
  const warningRows = new Set(
    issues
      .filter((issue) => issue.severity === 'warning')
      .map((issue) => issue.rowNumber),
  );
  const duplicateRows = new Set(
    issues
      .filter((issue) =>
        rules.some(
          (rule) => rule.id === issue.ruleId && rule.kind === 'uniqueness',
        ),
      )
      .map((issue) => issue.rowNumber),
  );
  const intentionallySkippedRows = skips.value.size;
  const rejectedRows = blockingRows.size;
  const acceptedRows =
    input.sourceRows.length - intentionallySkippedRows - rejectedRows;
  if (acceptedRows < 0)
    return failure(
      'invariant-violation',
      'Validation partitions overlap and cannot be reconciled.',
    );
  return success({
    pins: input.pins,
    rules,
    issues,
    issueCounts: {
      warning: issues.filter((issue) => issue.severity === 'warning').length,
      error: issues.filter((issue) => issue.severity === 'error').length,
      blocker: issues.filter((issue) => issue.severity === 'blocker').length,
    },
    reconciliation: {
      inputRows: input.sourceRows.length,
      acceptedRows,
      rejectedRows,
      intentionallySkippedRows,
      duplicateRows: duplicateRows.size,
      warningRows: warningRows.size,
      exceptionRows: 0,
      blockingIssueRows: blockingRows.size,
    },
    skipped: [...skips.value.values()],
  });
}

export function validationEvidenceIsBalanced(
  evidence: Pick<PrivateValidationEvidence, 'reconciliation'>,
): boolean {
  const counts = evidence.reconciliation;
  return (
    counts.inputRows ===
      counts.acceptedRows +
        counts.rejectedRows +
        counts.intentionallySkippedRows &&
    counts.duplicateRows <= counts.inputRows &&
    counts.warningRows <= counts.inputRows &&
    counts.exceptionRows <= counts.inputRows &&
    counts.blockingIssueRows <= counts.rejectedRows
  );
}

export function validationEvidenceIsInternallyConsistent(
  evidence: PrivateValidationEvidence,
): boolean {
  if (
    !privateValidationLimitsAreValid(evidence.pins.limits) ||
    evidence.rules.length > evidence.pins.limits.maxRules ||
    evidence.issues.length > evidence.pins.limits.maxIssues ||
    evidence.reconciliation.inputRows < 1 ||
    evidence.reconciliation.inputRows > evidence.pins.limits.maxRows ||
    !validationEvidenceIsBalanced(evidence)
  )
    return false;
  const rules = new Map(evidence.rules.map((rule) => [rule.id, rule]));
  if (rules.size !== evidence.rules.length) return false;
  const skippedRows = new Set<number>();
  for (const skip of evidence.skipped) {
    if (
      !Number.isSafeInteger(skip.rowNumber) ||
      skip.rowNumber < 1 ||
      skip.rowNumber > evidence.reconciliation.inputRows ||
      skip.reason.trim().length < 4 ||
      skip.reason.length > 240 ||
      skippedRows.has(skip.rowNumber)
    )
      return false;
    skippedRows.add(skip.rowNumber);
  }
  if (skippedRows.size !== evidence.reconciliation.intentionallySkippedRows)
    return false;
  const issueCounts = { warning: 0, error: 0, blocker: 0 };
  const blockingRows = new Set<number>();
  const warningRows = new Set<number>();
  const duplicateRows = new Set<number>();
  const issueKeys = new Set<string>();
  for (const issue of evidence.issues) {
    const rule = rules.get(issue.ruleId);
    const issueKey = `${issue.ruleId}:${issue.rowNumber}:${issue.field}`;
    if (
      rule === undefined ||
      rule.field !== issue.field ||
      rule.severity !== issue.severity ||
      issue.disposition !== 'open' ||
      !['[empty]', '[redacted]'].includes(issue.safeValue) ||
      issue.message !== `${rule.kind} validation failed for ${rule.field}.` ||
      !Number.isSafeInteger(issue.rowNumber) ||
      issue.rowNumber < 1 ||
      issue.rowNumber > evidence.reconciliation.inputRows ||
      skippedRows.has(issue.rowNumber) ||
      issueKeys.has(issueKey)
    )
      return false;
    issueKeys.add(issueKey);
    issueCounts[issue.severity] += 1;
    if (issue.severity === 'warning') warningRows.add(issue.rowNumber);
    else blockingRows.add(issue.rowNumber);
    if (rule.kind === 'uniqueness') duplicateRows.add(issue.rowNumber);
  }
  const counts = evidence.reconciliation;
  return (
    issueCounts.warning === evidence.issueCounts.warning &&
    issueCounts.error === evidence.issueCounts.error &&
    issueCounts.blocker === evidence.issueCounts.blocker &&
    blockingRows.size === counts.rejectedRows &&
    blockingRows.size === counts.blockingIssueRows &&
    warningRows.size === counts.warningRows &&
    duplicateRows.size === counts.duplicateRows &&
    counts.exceptionRows === 0 &&
    counts.acceptedRows ===
      counts.inputRows - blockingRows.size - skippedRows.size
  );
}

export type PreviewDecisionInput = Readonly<{
  outcome: 'approved' | 'rejected';
  statement: string;
  evidencePins: ValidationEvidencePins;
  currentPins: ValidationEvidencePins;
  balanced: boolean;
  blockingIssueRows: number;
  sourceAccessible: boolean;
  priorDecision: boolean;
}>;

export function evaluatePrivatePreviewDecision(
  input: PreviewDecisionInput,
): DomainResult<Readonly<{ eligibleForSimulatedImport: boolean }>> {
  if (input.statement.trim().length < 12 || input.statement.length > 1_000)
    return failure(
      'reason-required',
      'A bounded, explicit preview decision statement is required.',
    );
  if (input.priorDecision)
    return failure(
      'invalid-transition',
      'This immutable preview already has a decision event.',
    );
  const pinsCurrent =
    JSON.stringify(input.evidencePins) === JSON.stringify(input.currentPins);
  if (
    input.outcome === 'approved' &&
    (!pinsCurrent ||
      !input.sourceAccessible ||
      !input.balanced ||
      input.blockingIssueRows > 0)
  )
    return failure(
      'missing-evidence',
      'Only the exact current, accessible, balanced preview without blocking issues can be approved.',
    );
  return success({ eligibleForSimulatedImport: input.outcome === 'approved' });
}
