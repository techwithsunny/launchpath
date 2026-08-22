import type { AuditScalar, RedactedAuditSummary } from './contracts';

export const publicAuditSummaryFields = [
  'actualDate',
  'approved',
  'blocking',
  'decision',
  'dueDate',
  'forecastDate',
  'impact',
  'outcome',
  'owner',
  'phase',
  'probability',
  'readiness',
  'retest',
  'score',
  'status',
  'targetDate',
  'version',
] as const;

const allowedFields = new Set<string>(publicAuditSummaryFields);
const sensitiveValue =
  /(?:bearer\s+|password\s*[:=]|token\s*[:=]|secret\s*[:=]|api[_-]?key\s*[:=]|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i;

function isSafePublicString(value: string): boolean {
  return value.length <= 240 && !sensitiveValue.test(value);
}

function isAuditScalar(value: unknown): value is AuditScalar {
  return (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    (typeof value === 'string' && isSafePublicString(value))
  );
}

function isAuditValue(
  value: unknown,
): value is AuditScalar | readonly AuditScalar[] {
  return (
    isAuditScalar(value) || (Array.isArray(value) && value.every(isAuditScalar))
  );
}

/**
 * Converts an untrusted summary into the small public audit vocabulary.
 * Unknown fields are omitted and nested values fail closed.
 */
export function redactAuditSummary(
  input: unknown,
): RedactedAuditSummary | undefined {
  if (input === undefined || input === null) return undefined;
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Audit summaries must be objects.');
  }

  const redacted: Record<string, AuditScalar | readonly AuditScalar[]> = {};

  for (const [key, value] of Object.entries(input)) {
    if (!allowedFields.has(key)) continue;
    if (!isAuditValue(value)) {
      throw new TypeError(
        `Audit summary field ${key} must be a safe public scalar.`,
      );
    }
    redacted[key] = value;
  }

  return Object.keys(redacted).length === 0 ? undefined : redacted;
}
