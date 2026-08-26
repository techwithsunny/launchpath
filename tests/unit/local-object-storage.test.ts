import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { LocalExpiringObjectStorage } from '../../adapters/storage/local-expiring-object-storage';

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe('local expiring object storage', () => {
  it('stores bytes under an opaque key and returns checksum metadata', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'launchpath-storage-'));
    roots.push(root);
    const storage = new LocalExpiringObjectStorage(root);
    const bytes = new TextEncoder().encode('id,name\n1,Fictional\n');
    const result = await storage.put({
      key: 'upload_12345678',
      bytes,
      expiresAt: '2026-08-23T08:00:00.000Z',
    });
    expect(result).toMatchObject({
      key: 'upload_12345678',
      byteSize: bytes.byteLength,
      checksum: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
    });
    await expect(storage.read('upload_12345678')).resolves.toMatchObject({
      key: 'upload_12345678',
      bytes,
      byteSize: bytes.byteLength,
    });
    await storage.delete('upload_12345678');
    await expect(storage.read('upload_12345678')).resolves.toBeNull();
  });

  it('never accepts a filename or path as an object key', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'launchpath-storage-'));
    roots.push(root);
    const storage = new LocalExpiringObjectStorage(root);
    await expect(
      storage.put({
        key: '../fixture.csv',
        bytes: new Uint8Array([1]),
        expiresAt: '2026-08-23T08:00:00.000Z',
      }),
    ).rejects.toThrow('opaque');
  });
});
