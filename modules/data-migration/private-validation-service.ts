import { createHash } from 'node:crypto';

import { isoTimestamp, type IsoTimestamp } from '../../domain/contracts';
import {
  runPrivateValidation,
  type IntentionalSkip,
  type PrivateValidationEvidence,
} from '../../domain/private-validation';
import { parseBoundedCsvDocument } from '../../domain/versioned-mapping';
import { privateValidationEvidenceDigest } from './private-validation-digest';
import type { PrivateValidationRunSource } from './private-validation-repository';

export type PreparedPrivateValidationRun = Readonly<{
  evidence: PrivateValidationEvidence;
  evidenceDigest: string;
  startedAt: IsoTimestamp;
  completedAt: IsoTimestamp;
  durationMs: number;
}>;

export type PreparePrivateValidationResult =
  | Readonly<{ ok: true; value: PreparedPrivateValidationRun }>
  | Readonly<{
      ok: false;
      reason:
        | 'invalid-content'
        | 'row-count-mismatch'
        | 'storage-unavailable'
        | 'validation-failed';
      message: string;
    }>;

function checksum(bytes: Uint8Array): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

export async function preparePrivateValidationRun(
  input: Readonly<{
    source: PrivateValidationRunSource;
    intentionallySkipped: readonly IntentionalSkip[];
    actorUserId: string;
    currentTime?: () => Date;
    read: (
      storageKey: string,
      maxBytes: number,
    ) => Promise<Readonly<{ bytes: Uint8Array }> | null>;
  }>,
): Promise<PreparePrivateValidationResult> {
  const currentTime = input.currentTime ?? (() => new Date());
  const startedAt = isoTimestamp(currentTime().toISOString());
  let object: Readonly<{ bytes: Uint8Array }> | null;
  try {
    object = await input.read(
      input.source.storageKey,
      input.source.pins.limits.maxBytes,
    );
  } catch {
    return {
      ok: false,
      reason: 'storage-unavailable',
      message: 'Private upload storage is temporarily unavailable.',
    };
  }
  if (object === null)
    return {
      ok: false,
      reason: 'storage-unavailable',
      message: 'The exact upload object is unavailable.',
    };
  if (checksum(object.bytes) !== input.source.pins.uploadChecksum)
    return {
      ok: false,
      reason: 'invalid-content',
      message: 'The upload checksum no longer matches its immutable lineage.',
    };
  const document = parseBoundedCsvDocument(object.bytes, {
    maxRows: input.source.pins.limits.maxRows,
    maxColumns: input.source.pins.limits.maxColumns,
    maxCellCharacters: input.source.pins.limits.maxCellCharacters,
  });
  if (!document.ok)
    return {
      ok: false,
      reason: 'invalid-content',
      message: document.error.message,
    };
  if (document.value.rowCount !== input.source.expectedInputRows)
    return {
      ok: false,
      reason: 'row-count-mismatch',
      message: 'The parsed input row count does not match upload evidence.',
    };
  const evidence = runPrivateValidation({
    pins: input.source.pins,
    objectKey: input.source.mapping.targetObjectKey,
    fields: input.source.schema.fields,
    mappingRules: input.source.mapping.rules,
    sourceRows: document.value.rows,
    intentionallySkipped: input.intentionallySkipped,
  });
  if (!evidence.ok)
    return {
      ok: false,
      reason: 'validation-failed',
      message: evidence.error.message,
    };
  const completedAt = isoTimestamp(currentTime().toISOString());
  const durationMs = Math.max(
    0,
    new Date(completedAt).getTime() - new Date(startedAt).getTime(),
  );
  const evidenceDigest = privateValidationEvidenceDigest({
    evidence: evidence.value,
    actorUserId: input.actorUserId,
    startedAt,
    completedAt,
  });
  return {
    ok: true,
    value: {
      evidence: evidence.value,
      evidenceDigest,
      startedAt,
      completedAt,
      durationMs,
    },
  };
}
