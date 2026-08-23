import { failure, success, type DomainResult } from './errors';

export type CsvUploadLimits = Readonly<{
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  maxCellCharacters: number;
  retentionHours: number;
}>;

export const SANDBOX_CSV_LIMITS: CsvUploadLimits = Object.freeze({
  maxBytes: 5 * 1024 * 1024,
  maxRows: 20_000,
  maxColumns: 100,
  maxCellCharacters: 10_000,
  retentionHours: 24,
});

export type ValidatedCsvUpload = Readonly<{
  safeFilename: string;
  byteSize: number;
  rowCount: number;
  columnCount: number;
}>;

function safeFilename(value: string): string {
  const basename = value.split(/[\\/]/).at(-1) ?? '';
  const normalised = basename
    .normalize('NFKC')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return normalised.length > 0 ? normalised : 'synthetic-upload.csv';
}

function parseBoundedCsv(
  text: string,
  limits: CsvUploadLimits,
): DomainResult<Readonly<{ rowCount: number; columnCount: number }>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const pushCell = () => {
    if (cell.length > limits.maxCellCharacters) return false;
    row.push(cell);
    cell = '';
    return row.length <= limits.maxColumns;
  };
  const pushRow = () => {
    rows.push(row);
    row = [];
    return rows.length <= limits.maxRows + 1;
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"' && cell.length === 0) quoted = true;
    else if (character === ',') {
      if (!pushCell())
        return failure(
          'invariant-violation',
          'CSV exceeds a configured column or cell limit.',
        );
    } else if (character === '\n') {
      if (!pushCell() || !pushRow())
        return failure(
          'invariant-violation',
          'CSV exceeds a configured row, column, or cell limit.',
        );
    } else if (character !== '\r') cell += character;
  }
  if (quoted)
    return failure(
      'invariant-violation',
      'CSV contains an unterminated quoted field.',
    );
  if (cell.length > 0 || row.length > 0) {
    if (!pushCell() || !pushRow())
      return failure(
        'invariant-violation',
        'CSV exceeds a configured row, column, or cell limit.',
      );
  }
  if (rows.length < 2)
    return failure(
      'missing-evidence',
      'CSV needs a header and at least one data row.',
    );
  const columnCount = rows[0]?.length ?? 0;
  if (columnCount === 0 || rows.some((record) => record.length !== columnCount))
    return failure(
      'invariant-violation',
      'CSV rows must have a consistent column count.',
    );
  return success({ rowCount: rows.length - 1, columnCount });
}

export function validateCsvUpload(
  input: Readonly<{
    filename: string;
    mimeType: string;
    bytes: Uint8Array;
    syntheticDataDeclared: boolean;
  }>,
  limits: CsvUploadLimits = SANDBOX_CSV_LIMITS,
): DomainResult<ValidatedCsvUpload> {
  if (!input.syntheticDataDeclared)
    return failure(
      'missing-evidence',
      'A synthetic-data declaration is required.',
    );
  if (!input.filename.toLowerCase().endsWith('.csv'))
    return failure('invariant-violation', 'Only .csv files are accepted.');
  if (!['text/csv', 'application/csv'].includes(input.mimeType.toLowerCase()))
    return failure('invariant-violation', 'The upload MIME type must be CSV.');
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > limits.maxBytes)
    return failure(
      'invariant-violation',
      'CSV size is outside the configured limit.',
    );
  const isGzip = input.bytes[0] === 0x1f && input.bytes[1] === 0x8b;
  const isZip = input.bytes[0] === 0x50 && input.bytes[1] === 0x4b;
  if (isGzip || isZip)
    return failure(
      'invariant-violation',
      'Compressed uploads are not accepted; provide an uncompressed CSV.',
    );
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(input.bytes);
  } catch {
    return failure('invariant-violation', 'CSV must use valid UTF-8 encoding.');
  }
  if (text.includes('\0'))
    return failure(
      'invariant-violation',
      'CSV must not contain binary NUL characters.',
    );
  const shape = parseBoundedCsv(text, limits);
  if (!shape.ok) return shape;
  return success({
    safeFilename: safeFilename(input.filename),
    byteSize: input.bytes.byteLength,
    rowCount: shape.value.rowCount,
    columnCount: shape.value.columnCount,
  });
}
