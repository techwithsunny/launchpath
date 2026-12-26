import { failure, success, type DomainResult } from './errors';

export type RequiredSigner = Readonly<{
  id: string;
  role: string;
  scope: readonly string[];
}>;

export type SignOffEvent = Readonly<{
  id: string;
  requirementId: string;
  outcome: 'signed' | 'rejected' | 'superseded';
  signerRole: string;
  statement: string;
  knownIssueIds: readonly string[];
  readinessPolicyVersion: string;
  scopeVersion: number;
  occurredAt: string;
  supersedesEventId: string | null;
}>;

export type MaterialScopeChange = Readonly<{
  id: string;
  scopeVersion: number;
  affectedScopes: readonly string[];
  reason: string;
  occurredAt: string;
}>;

export function recordSignOff(
  event: SignOffEvent,
  requirement: RequiredSigner,
): DomainResult<SignOffEvent> {
  if (
    event.requirementId !== requirement.id ||
    event.signerRole !== requirement.role
  ) {
    return failure(
      'forbidden',
      'The signer does not match the configured role.',
    );
  }

  if (
    event.statement.trim().length === 0 ||
    event.readinessPolicyVersion.trim().length === 0 ||
    event.occurredAt.trim().length === 0 ||
    event.scopeVersion < 1
  ) {
    return failure(
      'missing-evidence',
      'Sign-off needs an explicit statement, role, timestamp, scope version, known issues, and readiness-policy version.',
    );
  }

  return success(event);
}

export function currentSignOff(
  requirement: RequiredSigner,
  events: readonly SignOffEvent[],
  changes: readonly MaterialScopeChange[],
) {
  const event = [...events]
    .filter(({ requirementId }) => requirementId === requirement.id)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))[0];

  if (!event || event.outcome !== 'signed') {
    return {
      current: false,
      event: event ?? null,
      invalidatedBy: null,
      reason: event?.outcome === 'rejected' ? 'rejected' : 'missing',
    } as const;
  }

  const invalidatedBy = changes
    .filter(
      (change) =>
        change.scopeVersion > event.scopeVersion &&
        change.affectedScopes.some((scope) =>
          requirement.scope.includes(scope),
        ),
    )
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))[0];

  if (invalidatedBy) {
    return {
      current: false,
      event,
      invalidatedBy,
      reason: 'material-scope-change',
    } as const;
  }

  return { current: true, event, invalidatedBy: null, reason: null } as const;
}

export function requiredSignOffGate<Signer extends RequiredSigner>(
  requirements: readonly Signer[],
  events: readonly SignOffEvent[],
  changes: readonly MaterialScopeChange[],
) {
  const signers = requirements.map((requirement) => ({
    requirement,
    ...currentSignOff(requirement, events, changes),
  }));
  const missing = signers.filter(({ current }) => !current);
  return { complete: missing.length === 0, signers, missing } as const;
}
