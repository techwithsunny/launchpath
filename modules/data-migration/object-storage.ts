export type StoredObjectMetadata = Readonly<{
  key: string;
  checksum: string;
  byteSize: number;
  expiresAt: string;
}>;

export type StoredObjectContent = Readonly<{
  key: string;
  bytes: Uint8Array;
  byteSize: number;
  contentType: string;
}>;

export interface ExpiringObjectStorage {
  put(
    input: Readonly<{ key: string; bytes: Uint8Array; expiresAt: string }>,
  ): Promise<StoredObjectMetadata>;
  read(key: string, maximumBytes?: number): Promise<StoredObjectContent | null>;
  delete(key: string): Promise<void>;
}

export type DirectUploadGrant = Readonly<{
  uploadUrl: string;
  requiredHeaders: Readonly<Record<string, string>>;
  validUntil: string;
}>;

export interface HostedDirectUploadIssuer {
  issue(
    input: Readonly<{
      key: string;
      contentType: 'text/csv' | 'application/csv';
      byteSize: number;
      issuedAt: string;
      validForSeconds: number;
    }>,
  ): Promise<DirectUploadGrant>;
}
