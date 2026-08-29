import { createHash } from 'node:crypto';

import {
  parseBoundedCsvSample,
  type CsvSample,
} from '../../domain/versioned-mapping';

export type PreviewObjectReadResult =
  | Readonly<{ ok: true; sample: CsvSample }>
  | Readonly<{ ok: false; reason: 'storage-unavailable' | 'invalid-content' }>;

export async function readBoundedPreviewObject(
  input: Readonly<{
    storageKey: string;
    expectedChecksum: string;
    maxBytes: number;
    maxCellCharacters: number;
    read: (
      storageKey: string,
      maxBytes: number,
    ) => Promise<Readonly<{ bytes: Uint8Array }> | null>;
  }>,
): Promise<PreviewObjectReadResult> {
  let object: Readonly<{ bytes: Uint8Array }> | null;
  try {
    object = await input.read(input.storageKey, input.maxBytes);
  } catch {
    return { ok: false, reason: 'storage-unavailable' };
  }
  if (object === null) return { ok: false, reason: 'storage-unavailable' };
  const checksum = `sha256:${createHash('sha256').update(object.bytes).digest('hex')}`;
  if (checksum !== input.expectedChecksum)
    return { ok: false, reason: 'invalid-content' };
  const sample = parseBoundedCsvSample(
    object.bytes,
    20,
    input.maxCellCharacters,
  );
  return sample.ok
    ? { ok: true, sample: sample.value }
    : { ok: false, reason: 'invalid-content' };
}
