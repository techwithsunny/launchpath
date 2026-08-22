export type StoredObjectMetadata = Readonly<{
  key: string;
  checksum: string;
  byteSize: number;
  expiresAt: string;
}>;

export interface ExpiringObjectStorage {
  put(
    input: Readonly<{ key: string; bytes: Uint8Array; expiresAt: string }>,
  ): Promise<StoredObjectMetadata>;
  read(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

export interface HostedObjectStorageFactory {
  create(
    config: Readonly<{ bucket: string; region: string; endpoint?: string }>,
  ): ExpiringObjectStorage;
}
