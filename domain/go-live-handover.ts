export type GoLiveRecommendation = 'go' | 'go-with-conditions' | 'no-go';
export type GoLiveDecision =
  'approved' | 'approved-with-conditions' | 'deferred';

export type GoLiveRecord = Readonly<{
  id: string;
  readinessCalculationId: string;
  readinessPolicyVersion: string;
  recommendation: GoLiveRecommendation;
  conditions: readonly string[];
  decision: GoLiveDecision;
  decisionStatement: string;
  decidedAt: string;
  actualGoLiveAt: string | null;
  rollbackReference: string;
}>;

export type HandoverExportRow = Readonly<{
  section: string;
  item: string;
  value: string;
  version: string;
}>;

export function projectPhaseFromGoLive(
  currentPhase: string,
  record: GoLiveRecord | null,
): string {
  if (!record?.actualGoLiveAt) return currentPhase;
  if (
    record.decision !== 'approved' &&
    record.decision !== 'approved-with-conditions'
  )
    return currentPhase;
  return 'Live';
}

export function assertHandoverVersionMatch(
  record: GoLiveRecord,
  readiness: Readonly<{ id: string; policyVersion: string }>,
): void {
  if (record.readinessCalculationId !== readiness.id)
    throw new Error(
      'Handover readiness calculation does not match the record.',
    );
  if (record.readinessPolicyVersion !== readiness.policyVersion)
    throw new Error('Handover readiness policy version does not match.');
}

function escapeFormula(value: string): string {
  return /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function csvCell(value: string): string {
  const safe = escapeFormula(value);
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildSafeHandoverCsv(
  rows: readonly HandoverExportRow[],
  fictionalNotice: string,
): string {
  const records: readonly HandoverExportRow[] = [
    {
      section: 'Data notice',
      item: 'Fictional demonstration data',
      value: fictionalNotice,
      version: 'export-v1',
    },
    ...rows,
  ];
  return [
    ['Section', 'Item', 'Value', 'Stored version'].map(csvCell).join(','),
    ...records.map((row) =>
      [row.section, row.item, row.value, row.version].map(csvCell).join(','),
    ),
  ].join('\n');
}
