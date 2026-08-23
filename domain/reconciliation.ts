export type ReconciliationCounts = Readonly<{
  inputRows: number;
  acceptedRows: number;
  rejectedRows: number;
  skippedRows: number;
  duplicateRows?: number;
  warningRows?: number;
}>;

/**
 * Reports whether a migration preview accounts for every input row exactly once.
 */
export function isReconciled(counts: ReconciliationCounts): boolean {
  return (
    counts.inputRows ===
    counts.acceptedRows + counts.rejectedRows + counts.skippedRows
  );
}

export type MigrationPreviewEvidence = Readonly<{
  previewId: string;
  sourceChecksum: string;
  targetSchemaVersion: number;
  mappingSetVersion: number;
  validatorVersion: number;
  counts: ReconciliationCounts;
  exceptions: readonly Readonly<{
    rows: number;
    reason: string;
    approved: boolean;
  }>[];
}>;

export type PreviewDecision = Readonly<{
  previewId: string;
  outcome: 'approved' | 'rejected';
  decidedAt: string;
  actorRole: string;
  evidence: MigrationPreviewEvidence;
}>;

export function canApprovePreview(evidence: MigrationPreviewEvidence): boolean {
  const reasonedExceptions = evidence.exceptions.every(
    ({ rows, reason, approved }) =>
      rows > 0 && reason.trim().length > 0 && approved,
  );
  return (
    isReconciled(evidence.counts) &&
    reasonedExceptions &&
    evidence.sourceChecksum.startsWith('sha256:') &&
    evidence.targetSchemaVersion > 0 &&
    evidence.mappingSetVersion > 0 &&
    evidence.validatorVersion > 0
  );
}

export function decidePreview(
  evidence: MigrationPreviewEvidence,
  input: Readonly<{
    outcome: 'approved' | 'rejected';
    decidedAt: string;
    actorRole: string;
  }>,
): PreviewDecision {
  if (input.outcome === 'approved' && !canApprovePreview(evidence))
    throw new Error(
      'An unbalanced or incomplete migration preview cannot be approved.',
    );
  return Object.freeze({
    previewId: evidence.previewId,
    outcome: input.outcome,
    decidedAt: input.decidedAt,
    actorRole: input.actorRole,
    evidence: Object.freeze({ ...evidence }),
  });
}
