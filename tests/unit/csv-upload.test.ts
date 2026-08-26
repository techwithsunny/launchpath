import { describe, expect, it } from 'vitest';

import { SANDBOX_CSV_LIMITS, validateCsvUpload } from '../../domain/csv-upload';

const encode = (value: string) => new TextEncoder().encode(value);
const valid = {
  filename: '../../Synthetic Contacts.csv',
  mimeType: 'text/csv',
  bytes: encode('id,name\n1,Fictional Person\n'),
  syntheticDataDeclared: true,
  processingAuthorityDeclared: true,
};

describe('CSV upload boundary', () => {
  it('validates UTF-8 shape and strips path components from display names', () => {
    expect(validateCsvUpload(valid)).toEqual({
      ok: true,
      value: {
        safeFilename: 'Synthetic-Contacts.csv',
        byteSize: valid.bytes.byteLength,
        rowCount: 1,
        columnCount: 2,
      },
    });
  });

  it.each([
    [{ ...valid, filename: 'fixture.xlsx' }, 'Only .csv'],
    [{ ...valid, mimeType: 'application/octet-stream' }, 'MIME type'],
    [{ ...valid, syntheticDataDeclared: false }, 'declaration'],
    [{ ...valid, processingAuthorityDeclared: false }, 'processing-authority'],
    [{ ...valid, bytes: new Uint8Array([0xc3, 0x28]) }, 'UTF-8'],
    [{ ...valid, bytes: new Uint8Array([0x1f, 0x8b, 0x08]) }, 'Compressed'],
    [
      {
        ...valid,
        bytes: new Uint8Array([
          0xef, 0xbb, 0xbf, 0x20, 0x09, 0x50, 0x4b, 0x03, 0x04,
        ]),
      },
      'ZIP',
    ],
    [
      {
        ...valid,
        bytes: new Uint8Array([0x0a, 0x0a, 0x25, 0x50, 0x44, 0x46]),
      },
      'PDF',
    ],
    [
      {
        ...valid,
        bytes: new Uint8Array([0x0a, 0xef, 0xbb, 0xbf, 0x25, 0x50, 0x44, 0x46]),
      },
      'BOM',
    ],
    [
      {
        ...valid,
        bytes: new Uint8Array([0x0d, 0x0a, 0x50, 0x4b, 0x03, 0x04]),
      },
      'ZIP',
    ],
    [
      { ...valid, bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]) },
      'Compressed',
    ],
    [{ ...valid, bytes: encode('a,b\n1,evil\0cell\n') }, 'NUL'],
    [{ ...valid, bytes: encode('a,b\n1\n') }, 'consistent column'],
  ])('fails unsafe upload input with a useful error', (input, message) => {
    expect(validateCsvUpload(input as typeof valid)).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining(message) },
    });
  });

  it('enforces configured size, row, column, and cell limits', () => {
    expect(
      validateCsvUpload(valid, { ...SANDBOX_CSV_LIMITS, maxBytes: 4 }),
    ).toMatchObject({ ok: false });
    expect(
      validateCsvUpload(valid, { ...SANDBOX_CSV_LIMITS, maxRows: 0 }),
    ).toMatchObject({ ok: false });
    expect(
      validateCsvUpload(valid, { ...SANDBOX_CSV_LIMITS, maxColumns: 1 }),
    ).toMatchObject({ ok: false });
    expect(
      validateCsvUpload(valid, {
        ...SANDBOX_CSV_LIMITS,
        maxCellCharacters: 3,
      }),
    ).toMatchObject({ ok: false });
  });
});
