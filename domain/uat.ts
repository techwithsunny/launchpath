import { failure, success, type DomainResult } from './errors';

export type UatCase = Readonly<{
  id: string;
  title: string;
  owner: string;
  testData: string;
  steps: readonly string[];
  expected: string;
  requirementIds: readonly string[];
  coverageException?: Readonly<{ reason: string; approved: boolean }>;
}>;
export type UatResultEvent = Readonly<{
  id: string;
  caseId: string;
  runId: string;
  outcome: 'passed' | 'failed' | 'blocked' | 'skipped';
  recordedAt: string;
  priorResultId: string | null;
}>;

export function validateUatCoverage(
  cases: readonly UatCase[],
): DomainResult<Readonly<{ linked: number; excepted: number }>> {
  const invalid = cases.find(
    ({ requirementIds, coverageException }) =>
      requirementIds.length === 0 &&
      (!coverageException?.approved ||
        coverageException.reason.trim().length === 0),
  );
  if (invalid)
    return failure(
      'missing-evidence',
      `UAT case "${invalid.title}" needs a requirement link or approved exception.`,
    );
  return success({
    linked: cases.filter(({ requirementIds }) => requirementIds.length > 0)
      .length,
    excepted: cases.filter(({ requirementIds }) => requirementIds.length === 0)
      .length,
  });
}

export function recordUatResult(
  input: UatResultEvent,
): Readonly<UatResultEvent> {
  if (!input.id || !input.caseId || !input.runId)
    throw new Error('A UAT result event needs immutable identifiers.');
  return Object.freeze({ ...input });
}

export function requirementCoverage(
  requirementIds: readonly string[],
  cases: readonly UatCase[],
) {
  return requirementIds.map((requirementId) => ({
    requirementId,
    caseCount: cases.filter(({ requirementIds: links }) =>
      links.includes(requirementId),
    ).length,
  }));
}
