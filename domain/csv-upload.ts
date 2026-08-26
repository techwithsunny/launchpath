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

export type ValidatedCsvUploadClaim = Readonly<{
  safeFilename: string;
  byteSize: number;
  mimeType: 'text/csv' | 'application/csv';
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
  let rowCount = 0;
  let currentColumns = 0;
  let expectedColumns: number | null = null;
  let cellCharacters = 0;
  let quoted = false;
  let closedQuote = false;
  let inconsistentColumns = false;

  const pushCell = () => {
    if (cellCharacters > limits.maxCellCharacters) return false;
    currentColumns += 1;
    cellCharacters = 0;
    closedQuote = false;
    return currentColumns <= limits.maxColumns;
  };
  const pushRow = () => {
    if (expectedColumns === null) expectedColumns = currentColumns;
    if (expectedColumns === 0 || currentColumns !== expectedColumns) {
      inconsistentColumns = true;
      return false;
    }
    rowCount += 1;
    currentColumns = 0;
    return rowCount <= limits.maxRows + 1;
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cellCharacters += 1;
        index += 1;
      } else if (character === '"') {
        quoted = false;
        closedQuote = true;
      } else cellCharacters += 1;
    } else if (character === '"' && cellCharacters === 0 && !closedQuote)
      quoted = true;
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
          inconsistentColumns
            ? 'CSV rows must have a consistent column count.'
            : 'CSV exceeds a configured row, column, or cell limit.',
        );
    } else if (character === '\r') {
      if (text[index + 1] !== '\n')
        return failure(
          'invariant-violation',
          'CSV must use LF or CRLF line endings.',
        );
    } else {
      if (closedQuote)
        return failure(
          'invariant-violation',
          'CSV contains characters after a closing quote.',
        );
      cellCharacters += 1;
      if (cellCharacters > limits.maxCellCharacters)
        return failure(
          'invariant-violation',
          'CSV exceeds a configured column or cell limit.',
        );
    }
  }
  if (quoted)
    return failure(
      'invariant-violation',
      'CSV contains an unterminated quoted field.',
    );
  if (cellCharacters > 0 || currentColumns > 0 || closedQuote) {
    if (!pushCell() || !pushRow())
      return failure(
        'invariant-violation',
        inconsistentColumns
          ? 'CSV rows must have a consistent column count.'
          : 'CSV exceeds a configured row, column, or cell limit.',
      );
  }
  if (rowCount < 2)
    return failure(
      'missing-evidence',
      'CSV needs a header and at least one data row.',
    );
  return success({
    rowCount: rowCount - 1,
    columnCount: expectedColumns ?? 0,
  });
}

const archiveOrBinarySignatures: readonly Readonly<{
  bytes: readonly number[];
  label: string;
}>[] = [
  { bytes: [0x1f, 0x8b], label: 'gzip' },
  { bytes: [0x50, 0x4b], label: 'ZIP' },
  { bytes: [0x52, 0x61, 0x72, 0x21], label: 'RAR' },
  { bytes: [0x37, 0x7a, 0xbc, 0xaf], label: '7-Zip' },
  { bytes: [0x42, 0x5a, 0x68], label: 'bzip2' },
  { bytes: [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00], label: 'XZ' },
  { bytes: [0x25, 0x50, 0x44, 0x46], label: 'PDF' },
  { bytes: [0x89, 0x50, 0x4e, 0x47], label: 'PNG' },
  { bytes: [0xff, 0xd8, 0xff], label: 'JPEG' },
];

function detectedNonCsvSignature(bytes: Uint8Array): string | null {
  const startsWithUtf8Bom = (offset: number) =>
    bytes[offset] === 0xef &&
    bytes[offset + 1] === 0xbb &&
    bytes[offset + 2] === 0xbf;
  let offset = startsWithUtf8Bom(0) ? 3 : 0;
  let leadingWhitespace = 0;
  while (true) {
    const byte = bytes[offset];
    if (byte === undefined || (byte !== 0x20 && (byte < 0x09 || byte > 0x0d)))
      break;
    if (leadingWhitespace >= 64) return 'excessive leading whitespace';
    offset += 1;
    leadingWhitespace += 1;
  }
  if (startsWithUtf8Bom(offset)) return 'misplaced UTF-8 BOM';
  for (const signature of archiveOrBinarySignatures) {
    if (signature.bytes.every((byte, index) => bytes[offset + index] === byte))
      return signature.label;
  }
  return null;
}

function containsUnsupportedControlCharacter(text: string): boolean {
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (
      codePoint <= 8 ||
      (codePoint >= 11 && codePoint <= 12) ||
      (codePoint >= 14 && codePoint <= 31) ||
      (codePoint >= 127 && codePoint <= 159)
    )
      return true;
  }
  return false;
}

export function validateCsvUpload(
  input: Readonly<{
    filename: string;
    mimeType: string;
    bytes: Uint8Array;
    syntheticDataDeclared: boolean;
    processingAuthorityDeclared: boolean;
  }>,
  limits: CsvUploadLimits = SANDBOX_CSV_LIMITS,
): DomainResult<ValidatedCsvUpload> {
  const claim = validateCsvUploadClaim({
    ...input,
    byteSize: input.bytes.byteLength,
  });
  if (!claim.ok) return claim;
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > limits.maxBytes)
    return failure(
      'invariant-violation',
      'CSV size is outside the configured limit.',
    );
  const detectedSignature = detectedNonCsvSignature(input.bytes);
  if (detectedSignature !== null)
    return failure(
      'invariant-violation',
      detectedSignature === 'excessive leading whitespace'
        ? 'CSV has excessive leading whitespace before its first field.'
        : detectedSignature === 'misplaced UTF-8 BOM'
          ? 'A CSV UTF-8 BOM is only allowed as the first byte sequence.'
          : `Compressed or ${detectedSignature} uploads are not accepted; provide an uncompressed CSV.`,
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
  if (containsUnsupportedControlCharacter(text))
    return failure(
      'invariant-violation',
      'CSV contains unsupported binary control characters.',
    );
  const shape = parseBoundedCsv(text, limits);
  if (!shape.ok) return shape;
  return success({
    safeFilename: claim.value.safeFilename,
    byteSize: input.bytes.byteLength,
    rowCount: shape.value.rowCount,
    columnCount: shape.value.columnCount,
  });
}

export function validateCsvUploadClaim(
  input: Readonly<{
    filename: string;
    mimeType: string;
    byteSize: number;
    syntheticDataDeclared: boolean;
    processingAuthorityDeclared: boolean;
  }>,
): DomainResult<ValidatedCsvUploadClaim> {
  if (!input.syntheticDataDeclared)
    return failure(
      'missing-evidence',
      'A synthetic-data declaration is required.',
    );
  if (!input.processingAuthorityDeclared)
    return failure(
      'missing-evidence',
      'A processing-authority declaration is required.',
    );
  if (!input.filename.toLowerCase().endsWith('.csv'))
    return failure('invariant-violation', 'Only .csv files are accepted.');
  if (!['text/csv', 'application/csv'].includes(input.mimeType.toLowerCase()))
    return failure('invariant-violation', 'The upload MIME type must be CSV.');
  return success({
    safeFilename: safeFilename(input.filename),
    byteSize: input.byteSize,
    mimeType: input.mimeType.toLowerCase() as 'text/csv' | 'application/csv',
  });
}
