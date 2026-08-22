import type { OptimisticVersion } from './contracts';

export type DomainErrorCode =
  | 'forbidden'
  | 'invalid-transition'
  | 'invariant-violation'
  | 'missing-evidence'
  | 'reason-required'
  | 'version-conflict';

export type DomainError = Readonly<{
  code: DomainErrorCode;
  message: string;
  details?: readonly string[];
  expectedVersion?: OptimisticVersion;
  actualVersion?: OptimisticVersion;
}>;

export type DomainResult<Value> =
  | Readonly<{ ok: true; value: Value }>
  | Readonly<{ ok: false; error: DomainError }>;

export function success<Value>(value: Value): DomainResult<Value> {
  return { ok: true, value };
}

export function failure<Value = never>(
  code: DomainErrorCode,
  message: string,
  details?: readonly string[],
): DomainResult<Value> {
  return details === undefined
    ? { ok: false, error: { code, message } }
    : { ok: false, error: { code, message, details } };
}

export function versionConflict(
  expectedVersion: OptimisticVersion,
  actualVersion: OptimisticVersion,
): DomainResult<never> {
  return {
    ok: false,
    error: {
      code: 'version-conflict',
      message: 'The record changed after it was loaded.',
      expectedVersion,
      actualVersion,
    },
  };
}
