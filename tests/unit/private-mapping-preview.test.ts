import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { entityId } from '../../domain/contracts';
import { readBoundedPreviewObject } from '../../modules/data-migration/private-mapping-preview';
import {
  previewSourcePinsAreCurrent,
  type PrivateMappingPreviewPins,
} from '../../modules/data-migration/private-mapping-repository';

describe('private mapping preview preparation', () => {
  it('fails closed when upload lifecycle or versioned mapping pins change', () => {
    const pins: PrivateMappingPreviewPins = {
      uploadId: entityId<'data-upload'>('upload-synthetic'),
      uploadStatus: 'validated',
      uploadVersion: 3,
      uploadExpiresAt: '2026-08-25T12:00:00.000Z',
      storageKey: 'upl_00000000000000000000000000000000',
      uploadChecksum: `sha256:${'a'.repeat(64)}`,
      mappingSetId: entityId<'mapping-set'>('mapping-synthetic'),
      mappingStatus: 'draft',
      mappingVersion: 2,
      mappingRecordVersion: 4,
      targetObjectId: entityId<'target-object'>('target-synthetic'),
      targetSchemaStatus: 'published',
      targetSchemaVersion: 3,
      targetSchemaRecordVersion: 2,
    };
    const beforeExpiry = new Date('2026-08-25T11:59:59.999Z');
    expect(previewSourcePinsAreCurrent(pins, pins, beforeExpiry)).toBe(true);
    expect(
      previewSourcePinsAreCurrent(
        pins,
        { ...pins, uploadStatus: 'delete-pending', uploadVersion: 4 },
        beforeExpiry,
      ),
    ).toBe(false);
    expect(
      previewSourcePinsAreCurrent(
        pins,
        { ...pins, mappingRecordVersion: 5 },
        beforeExpiry,
      ),
    ).toBe(false);
    expect(
      previewSourcePinsAreCurrent(
        pins,
        { ...pins, targetSchemaStatus: 'superseded' },
        beforeExpiry,
      ),
    ).toBe(false);
    expect(
      previewSourcePinsAreCurrent(pins, pins, new Date(pins.uploadExpiresAt)),
    ).toBe(false);
  });

  it('turns object-store failures into a typed recoverable result', async () => {
    await expect(
      readBoundedPreviewObject({
        storageKey: 'upl_synthetic',
        expectedChecksum: `sha256:${'0'.repeat(64)}`,
        maxBytes: 1_024,
        maxCellCharacters: 100,
        read: () =>
          Promise.reject(new Error('credential detail must not leak')),
      }),
    ).resolves.toEqual({ ok: false, reason: 'storage-unavailable' });
  });

  it('returns only a bounded checksum-verified CSV sample', async () => {
    const bytes = new TextEncoder().encode('id,name\n1,Synthetic\n');
    const checksum = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
    await expect(
      readBoundedPreviewObject({
        storageKey: 'upl_synthetic',
        expectedChecksum: checksum,
        maxBytes: 1_024,
        maxCellCharacters: 100,
        read: async () => ({ bytes }),
      }),
    ).resolves.toMatchObject({
      ok: true,
      sample: {
        fields: ['id', 'name'],
        rows: [{ id: '1', name: 'Synthetic' }],
      },
    });
  });
});
