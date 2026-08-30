import { describe, expect, it, vi } from 'vitest';

import { S3CompatiblePrivateObjectStorage } from '../../adapters/storage/s3-private-object-storage';
import type { S3PrivateUploadConfiguration } from '../../adapters/storage/s3-private-upload-configuration';
import {
  DEFAULT_PRIVATE_CSV_LIMITS,
  DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
} from '../../domain/private-csv-upload';
import { INTERIM_EXPORT_BYTE_LIMIT } from '../../domain/import-export-lifecycle';

const configuration: S3PrivateUploadConfiguration = {
  credentials: {
    accessKeyId: 'synthetic-access-key',
    secretAccessKey: 'synthetic-secret-key',
  },
  bucket: 'launchpath-synthetic-private',
  region: 'us-east-1',
  forcePathStyle: false,
  lifecycleDays: 1,
  csvLimits: DEFAULT_PRIVATE_CSV_LIMITS,
  abuseLimits: DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
};
const issuedAt = '2026-08-26T00:00:00.000Z';

describe('S3-compatible private upload adapter', () => {
  it('issues a short exact-size private PUT with signed type and encryption headers', async () => {
    const storage = new S3CompatiblePrivateObjectStorage(configuration);
    const key = `upl_${'a'.repeat(32)}`;
    const grant = await storage.issue({
      key,
      contentType: 'text/csv',
      byteSize: 1_024,
      issuedAt,
      validForSeconds: 300,
    });
    const url = new URL(grant.uploadUrl);
    const signedHeaders = decodeURIComponent(
      url.searchParams.get('X-Amz-SignedHeaders') ?? '',
    ).split(';');

    expect(url.protocol).toBe('https:');
    expect(url.hostname).toContain('launchpath-synthetic-private');
    expect(url.pathname).toBe(`/${key}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(
      [...url.searchParams.keys()].filter((key) =>
        key.toLowerCase().includes('checksum'),
      ),
    ).toEqual([]);
    expect(signedHeaders).toEqual(
      expect.arrayContaining([
        'content-length',
        'content-type',
        'host',
        'if-none-match',
        'x-amz-server-side-encryption',
      ]),
    );
    expect(grant.requiredHeaders).toEqual({
      'content-type': 'text/csv',
      'if-none-match': '*',
      'x-amz-server-side-encryption': 'AES256',
    });
    expect(grant.validUntil).toBe('2026-08-26T00:05:00.000Z');
  });

  it('refuses path-like keys, oversized content, and long-lived grants', async () => {
    const storage = new S3CompatiblePrivateObjectStorage(configuration);
    await expect(
      storage.issue({
        key: '../synthetic.csv',
        contentType: 'text/csv',
        byteSize: 10,
        issuedAt,
        validForSeconds: 300,
      }),
    ).rejects.toThrow('opaque');
    await expect(
      storage.issue({
        key: `upl_${'b'.repeat(32)}`,
        contentType: 'text/csv',
        byteSize: DEFAULT_PRIVATE_CSV_LIMITS.maxBytes + 1,
        issuedAt,
        validForSeconds: 300,
      }),
    ).rejects.toThrow('size');
    await expect(
      storage.issue({
        key: `upl_${'c'.repeat(32)}`,
        contentType: 'text/csv',
        byteSize: 10,
        issuedAt,
        validForSeconds: 301,
      }),
    ).rejects.toThrow('lifetime');
  });

  it('supports the isolated exp_ put/read/delete namespace without widening upload grants', async () => {
    const storage = new S3CompatiblePrivateObjectStorage(configuration);
    const client = (
      storage as unknown as {
        client: { send: (command: unknown) => Promise<unknown> };
      }
    ).client;
    const bytes = new TextEncoder().encode('fictional,evidence\r\n');
    const send = vi
      .spyOn(client, 'send')
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        Body: (async function* () {
          yield bytes;
        })(),
        ContentLength: bytes.byteLength,
        ContentType: 'text/csv',
        ServerSideEncryption: 'AES256',
      })
      .mockResolvedValueOnce({});
    const exportKey = `exp_${'d'.repeat(32)}`;
    await expect(
      storage.put({
        key: exportKey,
        bytes,
        expiresAt: '2026-08-30T16:15:00.000Z',
      }),
    ).resolves.toMatchObject({ key: exportKey, byteSize: bytes.byteLength });
    await expect(
      storage.read(exportKey, INTERIM_EXPORT_BYTE_LIMIT),
    ).resolves.toMatchObject({
      key: exportKey,
      byteSize: bytes.byteLength,
      contentType: 'text/csv',
    });
    await expect(storage.delete(exportKey)).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(3);
    await expect(
      storage.issue({
        key: exportKey,
        contentType: 'text/csv',
        byteSize: bytes.byteLength,
        issuedAt,
        validForSeconds: 300,
      }),
    ).rejects.toThrow('opaque');
  });
});
