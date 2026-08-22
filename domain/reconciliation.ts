export type ReconciliationCounts = Readonly<{
  inputRows: number;
  acceptedRows: number;
  rejectedRows: number;
  skippedRows: number;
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
