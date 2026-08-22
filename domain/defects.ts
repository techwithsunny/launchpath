import { failure, success, type DomainResult } from './errors';

export type DefectSeverity = 'S1' | 'S2' | 'S3' | 'S4';
export type RetestEvent = Readonly<{
  id: string;
  outcome: 'passed' | 'failed';
  recordedAt: string;
  evidence: string;
}>;
export type KnownIssueException = Readonly<{
  id: string;
  reason: string;
  approvedByRole: string;
  approvedAt: string;
}>;
export type Defect = Readonly<{
  id: string;
  title: string;
  severity: DefectSeverity;
  state: 'open' | 'fixed-awaiting-retest' | 'closed' | 'accepted-known-issue';
  owner: string;
  fixTarget: string;
  evidence: string;
  resolution: string | null;
  retests: readonly RetestEvent[];
  exception: KnownIssueException | null;
}>;

export function canCloseDefect(defect: Defect): boolean {
  return (
    defect.retests.some(({ outcome }) => outcome === 'passed') ||
    Boolean(defect.exception?.reason.trim())
  );
}

export function closeDefect(defect: Defect): DomainResult<Defect> {
  if (!canCloseDefect(defect))
    return failure(
      'missing-evidence',
      'A defect needs a passing retest or approved known-issue exception before closure.',
    );
  return success({
    ...defect,
    state: defect.exception ? 'accepted-known-issue' : 'closed',
  });
}

export function defectGate(defects: readonly Defect[]) {
  const openS1 = defects.filter(
    ({ severity, state }) =>
      severity === 'S1' && !['closed', 'accepted-known-issue'].includes(state),
  );
  return { blocked: openS1.length > 0, openS1 } as const;
}
