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
    | 'business-rule';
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
  previewRows: 20,
});

function safeCell(value: string): string {
  const clipped = value.replace(/[\r\n\t]+/g, ' ').slice(0, 120);
  return /^[=+\-@]/.test(clipped) ? `'${clipped}` : clipped;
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
  rows: readonly Readonly<Record<string, string>>[],
) {
  if (rule.kind === 'required') return value.trim().length > 0;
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
    return (
      rows.filter((candidate) => candidate[rule.field] === value).length === 1
    );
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
  return true;
}

export function validateRows(
  rows: readonly Readonly<Record<string, string>>[],
  rules: readonly ValidationRule[],
  maxRows: number = VALIDATION_EXECUTION_LIMITS.maxRows,
): DomainResult<
  Readonly<{
    issues: readonly ValidationIssue[];
    counts: Readonly<Record<ValidationSeverity, number>>;
  }>
> {
  if (rows.length > maxRows)
    return failure(
      'invariant-violation',
      `Validation is bounded to ${maxRows} rows per run.`,
    );
  const issues: ValidationIssue[] = [];
  rows.forEach((row, index) => {
    rules.forEach((rule) => {
      const value = row[rule.field] ?? '';
      if (!valid(rule, value, row, rows))
        issues.push({
          ruleId: rule.id,
          rowNumber: index + 1,
          field: rule.field,
          severity: rule.severity,
          message: `${rule.kind} validation failed for ${rule.field}.`,
          safeValue: safeCell(value),
        });
    });
  });
  return success({
    issues,
    counts: {
      warning: issues.filter(({ severity }) => severity === 'warning').length,
      error: issues.filter(({ severity }) => severity === 'error').length,
      blocker: issues.filter(({ severity }) => severity === 'blocker').length,
    },
  });
}
