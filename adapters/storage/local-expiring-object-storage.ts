import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type {
  ExpiringObjectStorage,
  StoredObjectMetadata,
} from '../../modules/data-migration/object-storage';

const opaqueKey = /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,159}$/;

export class LocalExpiringObjectStorage implements ExpiringObjectStorage {
  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    if (!opaqueKey.test(key))
      throw new Error('Object key must be opaque and safe.');
    return path.join(this.root, key);
  }

  async put(
    input: Readonly<{ key: string; bytes: Uint8Array; expiresAt: string }>,
  ): Promise<StoredObjectMetadata> {
    const location = this.resolve(input.key);
    await mkdir(this.root, { recursive: true });
    await writeFile(location, input.bytes, { flag: 'wx' });
    return {
      key: input.key,
      checksum: `sha256:${createHash('sha256').update(input.bytes).digest('hex')}`,
      byteSize: input.bytes.byteLength,
      expiresAt: input.expiresAt,
    };
  }

  async read(key: string, maximumBytes?: number) {
    try {
      const bytes = new Uint8Array(await readFile(this.resolve(key)));
      if (maximumBytes !== undefined && bytes.byteLength > maximumBytes)
        throw new Error('Stored object exceeds the configured read limit.');
      return {
        key,
        bytes,
        byteSize: bytes.byteLength,
        contentType: 'text/csv',
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }
}
