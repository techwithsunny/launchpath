import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { entityId, isoTimestamp } from '../../domain/contracts';
import {
  DEFAULT_PRIVATE_VALIDATION_LIMITS,
  privateValidationLimitsForCsv,
} from '../../domain/private-validation';
import {
  chunkPrivateValidationIssues,
  decodePrivateValidationHistoryCursor,
  encodePrivateValidationHistoryCursor,
  type PrivateValidationRunSource,
} from '../../modules/data-migration/private-validation-repository';
import { preparePrivateValidationRun } from '../../modules/data-migration/private-validation-service';

const bytes = new TextEncoder().encode(
  'source_id,source_name\nORG-SYNTH-001,Fictional Atlas\n',
);
const source: PrivateValidationRunSource = {
  storageKey: 'upl_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  expectedInputRows: 1,
  mapping: {
    id: entityId<'mapping-set'>('mapping-synthetic'),
    name: 'Synthetic organisation mapping',
    targetObjectId: entityId<'target-object'>('schema-synthetic'),
    targetObjectKey: 'organisation',
    targetSchemaVersion: 1,
    dataUploadId: entityId<'data-upload'>('upload-synthetic'),
    uploadChecksum: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-08-30T10:00:00.000Z',
    rules: [
      {
        id: 'mapping-rule-id',
        targetFieldKey: 'external_id',
        version: 2,
        rule: { kind: 'copy', source: 'source_id' },
      },
    ],
    version: 2,
  },
  schema: {
    id: entityId<'target-object'>('schema-synthetic'),
    key: 'organisation',
    name: 'Synthetic organisation',
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-08-30T09:00:00.000Z',
    fields: [
      {
        key: 'external_id',
        label: 'External ID',
        dataType: 'text',
        required: true,
        referenceObjectKey: null,
      },
    ],
    version: 2,
  },
  pins: {
    uploadId: 'upload-synthetic',
    uploadChecksum: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    uploadVersion: 2,
    targetSchemaId: 'schema-synthetic',
    targetSchemaVersion: 1,
    targetSchemaRecordVersion: 2,
    mappingSetId: 'mapping-synthetic',
    mappingVersion: 1,
    mappingRecordVersion: 2,
    transformPolicyVersion: 1,
    validationPolicyVersion: 1,
    validatorVersion: 1,
    limits: DEFAULT_PRIVATE_VALIDATION_LIMITS,
  },
};

describe('private validation preparation', () => {
  it('pins all configured CSV execution dimensions within application maxima', () => {
    expect(
      privateValidationLimitsForCsv({
        maxBytes: 2_048,
        maxRows: 10,
        maxColumns: 4,
        maxCellCharacters: 256,
      }),
    ).toMatchObject({
      maxBytes: 2_048,
      maxRows: 10,
      maxColumns: 4,
      maxCellCharacters: 256,
    });
  });

  it('revalidates checksum and row count before returning exact evidence', async () => {
    const times = [
      new Date('2026-08-30T10:10:00.000Z'),
      new Date('2026-08-30T10:10:00.008Z'),
    ];
    const result = await preparePrivateValidationRun({
      source,
      intentionallySkipped: [],
      actorUserId: 'fictional-user',
      currentTime: () => times.shift()!,
      read: async () => ({ bytes }),
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        startedAt: isoTimestamp('2026-08-30T10:10:00.000Z'),
        completedAt: isoTimestamp('2026-08-30T10:10:00.008Z'),
        durationMs: 8,
        evidence: {
          reconciliation: { inputRows: 1, acceptedRows: 1 },
        },
      },
    });
  });

  it('fails closed on substituted content and metadata drift', async () => {
    await expect(
      preparePrivateValidationRun({
        source,
        intentionallySkipped: [],
        actorUserId: 'fictional-user',
        read: async () => ({ bytes: new TextEncoder().encode('different') }),
      }),
    ).resolves.toMatchObject({ ok: false, reason: 'invalid-content' });
    await expect(
      preparePrivateValidationRun({
        source: { ...source, expectedInputRows: 2 },
        intentionallySkipped: [],
        actorUserId: 'fictional-user',
        read: async () => ({ bytes }),
      }),
    ).resolves.toMatchObject({ ok: false, reason: 'row-count-mismatch' });
  });

  it('uses pinned byte and column limits for reproducible reads and parsing', async () => {
    let requestedMaxBytes = 0;
    const boundedSource = {
      ...source,
      pins: {
        ...source.pins,
        limits: {
          ...source.pins.limits,
          maxBytes: 1_024,
          maxRows: 1,
          maxColumns: 2,
          maxCellCharacters: 100,
        },
      },
    };
    const result = await preparePrivateValidationRun({
      source: boundedSource,
      intentionallySkipped: [],
      actorUserId: 'fictional-user',
      currentTime: () => new Date('2026-08-30T10:20:00.000Z'),
      read: async (_storageKey, maxBytes) => {
        requestedMaxBytes = maxBytes;
        return { bytes };
      },
    });
    expect(result).toMatchObject({ ok: true });
    expect(requestedMaxBytes).toBe(1_024);
    const differentlyPinned = await preparePrivateValidationRun({
      source: {
        ...boundedSource,
        pins: {
          ...boundedSource.pins,
          limits: { ...boundedSource.pins.limits, maxBytes: 2_048 },
        },
      },
      intentionallySkipped: [],
      actorUserId: 'fictional-user',
      currentTime: () => new Date('2026-08-30T10:20:00.000Z'),
      read: async () => ({ bytes }),
    });
    if (!result.ok || !differentlyPinned.ok)
      throw new Error('Expected bounded validation evidence.');
    expect(result.value.evidenceDigest).not.toBe(
      differentlyPinned.value.evidenceDigest,
    );
    await expect(
      preparePrivateValidationRun({
        source: {
          ...boundedSource,
          pins: {
            ...boundedSource.pins,
            limits: { ...boundedSource.pins.limits, maxColumns: 1 },
          },
        },
        intentionallySkipped: [],
        actorUserId: 'fictional-user',
        read: async () => ({ bytes }),
      }),
    ).resolves.toMatchObject({ ok: false, reason: 'invalid-content' });
  });
});

describe('private validation persistence bounds', () => {
  it('chunks a maximum-size issue fixture below PostgreSQL bind limits', () => {
    const fixture = Array.from({ length: 20_000 }, (_, index) => index);
    const chunks = chunkPrivateValidationIssues(fixture);
    expect(chunks).toHaveLength(80);
    expect(chunks.every((chunk) => chunk.length <= 250)).toBe(true);
    expect(chunks.flat()).toEqual(fixture);
  });

  it('round-trips bounded history cursors and rejects malformed input', () => {
    const cursor = {
      executedAt: new Date('2026-08-30T10:10:00.000Z'),
      id: 'validation-run_synthetic-001',
    };
    expect(
      decodePrivateValidationHistoryCursor(
        encodePrivateValidationHistoryCursor(cursor),
      ),
    ).toEqual(cursor);
    expect(decodePrivateValidationHistoryCursor('not a cursor')).toBeNull();
  });
});
