export const SIMULATED_IMPORT_POLICY_VERSION = 1 as const;
export const SIMULATED_IMPORT_RESULT_VERSION = 1 as const;
export const INTERIM_EXPORT_FORMAT_VERSION = 1 as const;
export const INTERIM_EXPORT_RECORD_LIMIT = 500;
export const INTERIM_EXPORT_BYTE_LIMIT = 512 * 1024;
export const INTERIM_EXPORT_REQUESTS_PER_HOUR = 10;
export const INTERIM_EXPORT_RETENTION_SECONDS = 15 * 60;
export const INTERIM_EXPORT_HISTORY_LIMIT = 25;

export const interimExportKinds = [
  'data-evidence',
  'integration-evidence',
] as const;
export type InterimExportKind = (typeof interimExportKinds)[number];

export const interimExportStatuses = [
  'reserved',
  'available',
  'revoked',
  'delete-pending',
  'deleted',
  'expired',
  'cleanup-failed',
] as const;
export type InterimExportStatus = (typeof interimExportStatuses)[number];

export type SimulatedImportReconciliation = Readonly<{
  inputRows: number;
  acceptedRows: number;
  rejectedRows: number;
  skippedRows: number;
  blockingIssueRows: number;
}>;

export function isBalancedApprovedReconciliation(
  value: SimulatedImportReconciliation,
): boolean {
  return (
    Object.values(value).every(
      (count) => Number.isSafeInteger(count) && count >= 0,
    ) &&
    value.inputRows ===
      value.acceptedRows + value.rejectedRows + value.skippedRows &&
    value.rejectedRows === 0 &&
    value.blockingIssueRows === 0
  );
}

export function simulatedImportResult(value: SimulatedImportReconciliation) {
  if (!isBalancedApprovedReconciliation(value))
    throw new Error('Simulated import requires balanced approved evidence.');
  return {
    outcome: 'completed' as const,
    simulatedRows: value.acceptedRows,
    skippedRows: value.skippedRows,
    policyVersion: SIMULATED_IMPORT_POLICY_VERSION,
    resultVersion: SIMULATED_IMPORT_RESULT_VERSION,
  };
}

export function neutralizeSpreadsheetFormula(value: string): string {
  let index = 0;
  while (index < value.length && (value.codePointAt(index) ?? 33) <= 32)
    index += 1;
  return ['=', '+', '-', '@'].includes(value[index] ?? '')
    ? `'${value}`
    : value;
}

function csvCell(value: string | number | boolean | null): string {
  const text = neutralizeSpreadsheetFormula(
    value === null ? '' : String(value),
  );
  return /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export type InterimExportRow = Readonly<
  Record<string, string | number | boolean | null>
>;

export function safeInterimExportFilename(
  kind: InterimExportKind,
  generatedAt: Date,
): string {
  if (!Number.isFinite(generatedAt.getTime()))
    throw new Error('Export generation time is invalid.');
  const stamp = generatedAt
    .toISOString()
    .replace(/[-:]/gu, '')
    .replace(/\.\d{3}Z$/u, 'Z');
  return `launchpath-fictional-${kind}-${stamp}.csv`;
}

export function buildInterimExportCsv(
  input: Readonly<{
    kind: InterimExportKind;
    generatedAt: Date;
    projectSlug: string;
    projectVersion: number;
    columns: readonly string[];
    rows: readonly InterimExportRow[];
  }>,
): Readonly<{
  bytes: Uint8Array;
  filename: string;
  recordCount: number;
}> {
  if (
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(input.projectSlug) ||
    input.projectSlug.length > 80
  )
    throw new Error('Export project identifier is unsafe.');
  if (!Number.isSafeInteger(input.projectVersion) || input.projectVersion < 1)
    throw new Error('Export project version is invalid.');
  if (
    input.rows.length > INTERIM_EXPORT_RECORD_LIMIT ||
    input.columns.length === 0 ||
    input.columns.length > 40 ||
    new Set(input.columns).size !== input.columns.length ||
    input.columns.some((column) => !/^[a-z][a-z0-9_]{0,63}$/u.test(column))
  )
    throw new Error('Export shape is outside the fixed allowlist bounds.');
  for (const row of input.rows) {
    const keys = Object.keys(row);
    if (
      keys.some((key) => !input.columns.includes(key)) ||
      input.columns.some((key) => !(key in row))
    )
      throw new Error('Export row contains a non-allowlisted field.');
  }
  const lines = [
    ['notice', 'FICTIONAL DATA ONLY — FOR IMPLEMENTATION PLANNING.']
      .map(csvCell)
      .join(','),
    [
      'limitations',
      'Interim allowlisted evidence only. Not a production import and not an M11 implementation handover brief.',
    ]
      .map(csvCell)
      .join(','),
    ['generated_at', input.generatedAt.toISOString()].map(csvCell).join(','),
    ['project_slug', input.projectSlug].map(csvCell).join(','),
    ['project_version', input.projectVersion].map(csvCell).join(','),
    ['export_format_version', INTERIM_EXPORT_FORMAT_VERSION]
      .map(csvCell)
      .join(','),
    ['export_kind', input.kind].map(csvCell).join(','),
    '',
    input.columns.map(csvCell).join(','),
    ...input.rows.map((row) =>
      input.columns.map((column) => csvCell(row[column] ?? null)).join(','),
    ),
  ];
  const bytes = new TextEncoder().encode(`${lines.join('\r\n')}\r\n`);
  if (bytes.byteLength > INTERIM_EXPORT_BYTE_LIMIT)
    throw new Error('Export exceeds the fixed byte limit.');
  return {
    bytes,
    filename: safeInterimExportFilename(input.kind, input.generatedAt),
    recordCount: input.rows.length,
  };
}

export function isOpaqueExportObjectKey(value: string): boolean {
  return /^exp_[a-f0-9]{32}$/u.test(value);
}

export function isOpaqueDownloadReference(value: string): boolean {
  return /^dl_[A-Za-z0-9_-]{43}$/u.test(value);
}
