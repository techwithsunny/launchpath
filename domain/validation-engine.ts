import { failure, success, type DomainResult } from './errors';

export type ValidationSeverity = 'warning' | 'error' | 'blocker';
export type ValidationRule = Readonly<{
  id: string;
  field: string;
  kind:
    | 'required'
    | 'type'
    | 'format'
    | 'enum'
    | 'uniqueness'
    | 'reference'
    | 'relationship'
    | 'business-rule'
    | 'transform';
  severity: ValidationSeverity;
  parameter?: string | readonly string[] | Readonly<Record<string, string>>;
}>;
export type ValidationIssue = Readonly<{
  ruleId: string;
  rowNumber: number;
  field: string;
  severity: ValidationSeverity;
  message: string;
  safeValue: string;
}>;

export const VALIDATION_EXECUTION_LIMITS = Object.freeze({
  maxRows: 20_000,
  maxIssues: 20_000,
  previewRows: 20,
});

function safeCell(value: string): string {
  const clipped = value.replace(/[\r\n\t]+/g, ' ').slice(0, 120);
  return /^[=+\-@]/.test(clipped) ? `'${clipped}` : clipped;
}

function redactedCell(value: string): string {
  return value.trim().length === 0 ? '[empty]' : '[redacted]';
}

function isStringRecord(
  value: ValidationRule['parameter'],
): value is Readonly<Record<string, string>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function escapeFormulaLikeCell(value: string): string {
  return safeCell(value);
}

function valid(
  rule: ValidationRule,
  value: string,
  row: Readonly<Record<string, string>>,
  uniquenessCounts: ReadonlyMap<string, ReadonlyMap<string, number>>,
  optionalEmpty: boolean,
) {
  if (rule.kind === 'required') return value.trim().length > 0;
  if (optionalEmpty && value.trim().length === 0) return true;
  if (rule.kind === 'type') {
    if (rule.parameter === 'decimal') return /^-?\d+(\.\d+)?$/.test(value);
    if (rule.parameter === 'date') {
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return (
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(parsed.valueOf()) &&
        parsed.toISOString().slice(0, 10) === value
      );
    }
    if (rule.parameter === 'boolean') return /^(true|false)$/.test(value);
    return true;
  }
  if (rule.kind === 'format')
    return rule.parameter === 'email'
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      : true;
  if (rule.kind === 'enum')
    return Array.isArray(rule.parameter) && rule.parameter.includes(value);
  if (rule.kind === 'uniqueness')
    return uniquenessCounts.get(rule.field)?.get(value) === 1;
  if (rule.kind === 'reference')
    return Array.isArray(rule.parameter) && rule.parameter.includes(value);
  if (rule.kind === 'relationship') {
    const related =
      typeof rule.parameter === 'string' ? row[rule.parameter] : undefined;
    return value.length === 0 || Boolean(related);
  }
  if (rule.kind === 'business-rule') {
    const configuration = isStringRecord(rule.parameter) ? rule.parameter : {};
    const other = configuration.otherField
      ? row[configuration.otherField]
      : undefined;
    return configuration.operation === 'not-equal' ? value !== other : true;
  }
  if (rule.kind === 'transform') return false;
  return true;
}

export function validateRows(
  rows: readonly Readonly<Record<string, string>>[],
  rules: readonly ValidationRule[],
  maxRows: number = VALIDATION_EXECUTION_LIMITS.maxRows,
  options: Readonly<{
    maxIssues?: number;
    redactValues?: boolean;
    optionalEmptyFields?: ReadonlySet<string>;
    excludedFieldsByRow?: ReadonlyMap<number, ReadonlySet<string>>;
  }> = {},
): DomainResult<
  Readonly<{
    issues: readonly ValidationIssue[];
    counts: Readonly<Record<ValidationSeverity, number>>;
  }>
> {
  const maxIssues = options.maxIssues ?? VALIDATION_EXECUTION_LIMITS.maxIssues;
  if (
    !Number.isSafeInteger(maxRows) ||
    maxRows < 1 ||
    maxRows > VALIDATION_EXECUTION_LIMITS.maxRows ||
    rows.length > maxRows ||
    !Number.isSafeInteger(maxIssues) ||
    maxIssues < 0 ||
    maxIssues > VALIDATION_EXECUTION_LIMITS.maxIssues
  )
    return failure(
      'invariant-violation',
      `Validation is bounded to ${maxRows} rows and ${VALIDATION_EXECUTION_LIMITS.maxIssues} issues per run.`,
    );
  const uniquenessCounts = new Map<string, Map<string, number>>();
  for (const rule of rules) {
    if (rule.kind !== 'uniqueness' || uniquenessCounts.has(rule.field))
      continue;
    const counts = new Map<string, number>();
    for (const [index, row] of rows.entries()) {
      if (options.excludedFieldsByRow?.get(index + 1)?.has(rule.field))
        continue;
      const value = row[rule.field] ?? '';
      if (value.trim().length === 0) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    uniquenessCounts.set(rule.field, counts);
  }
  const issues: ValidationIssue[] = [];
  const counts: Record<ValidationSeverity, number> = {
    warning: 0,
    error: 0,
    blocker: 0,
  };
  for (const [index, row] of rows.entries()) {
    for (const rule of rules) {
      if (options.excludedFieldsByRow?.get(index + 1)?.has(rule.field))
        continue;
      const value = row[rule.field] ?? '';
      if (
        valid(
          rule,
          value,
          row,
          uniquenessCounts,
          options.optionalEmptyFields?.has(rule.field) ?? false,
        )
      )
        continue;
      if (issues.length >= maxIssues)
        return failure(
          'invariant-violation',
          'Validation issue evidence exceeds the configured bound.',
        );
      issues.push({
        ruleId: rule.id,
        rowNumber: index + 1,
        field: rule.field,
        severity: rule.severity,
        message: `${rule.kind} validation failed for ${rule.field}.`,
        safeValue: options.redactValues ? redactedCell(value) : safeCell(value),
      });
      counts[rule.severity] += 1;
    }
  }
  return success({
    issues,
    counts,
  });
}
