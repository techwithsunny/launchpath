import { createHash } from 'node:crypto';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  type GetObjectOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { isOpaqueUploadKey } from '../../domain/private-csv-upload';
import {
  INTERIM_EXPORT_BYTE_LIMIT,
  isOpaqueExportObjectKey,
} from '../../domain/import-export-lifecycle';
import type {
  ExpiringObjectStorage,
  HostedDirectUploadIssuer,
} from '../../modules/data-migration/object-storage';
import type { S3PrivateUploadConfiguration } from './s3-private-upload-configuration';

const S3_VALIDATION_READ_TIMEOUT_MS = 60_000;

function createClient(configuration: S3PrivateUploadConfiguration): S3Client {
  return new S3Client({
    region: configuration.region,
    credentials: configuration.credentials,
    ...(configuration.endpoint ? { endpoint: configuration.endpoint } : {}),
    forcePathStyle: configuration.forcePathStyle,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
}

function isOpaquePrivateObjectKey(value: string): boolean {
  return isOpaqueUploadKey(value) || isOpaqueExportObjectKey(value);
}

async function boundedBytes(
  body: NonNullable<GetObjectOutput['Body']>,
  maximumBytes: number,
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  if (!(Symbol.asyncIterator in body))
    throw new Error('Stored object did not provide a bounded server stream.');
  for await (const value of body as AsyncIterable<string | Uint8Array>) {
    const chunk =
      typeof value === 'string' ? new TextEncoder().encode(value) : value;
    length += chunk.byteLength;
    if (length > maximumBytes)
      throw new Error('Stored object exceeds the configured read limit.');
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function isMissingObject(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  return (
    ('name' in error &&
      ['NoSuchKey', 'NotFound'].includes(String(error.name))) ||
    ('$metadata' in error &&
      typeof error.$metadata === 'object' &&
      error.$metadata !== null &&
      'httpStatusCode' in error.$metadata &&
      error.$metadata.httpStatusCode === 404)
  );
}

export class S3CompatiblePrivateObjectStorage
  implements ExpiringObjectStorage, HostedDirectUploadIssuer
{
  private readonly client: S3Client;

  constructor(private readonly configuration: S3PrivateUploadConfiguration) {
    this.client = createClient(configuration);
  }

  async issue(input: Parameters<HostedDirectUploadIssuer['issue']>[0]) {
    if (!isOpaqueUploadKey(input.key))
      throw new Error('Object key must be opaque and safe.');
    if (
      !Number.isSafeInteger(input.byteSize) ||
      input.byteSize <= 0 ||
      input.byteSize > this.configuration.csvLimits.maxBytes
    )
      throw new Error('Object size is outside the configured upload limit.');
    if (
      !Number.isSafeInteger(input.validForSeconds) ||
      input.validForSeconds <= 0 ||
      input.validForSeconds > 300
    )
      throw new Error('Upload grant lifetime is outside the configured limit.');
    const issuedAt = new Date(input.issuedAt);
    if (!Number.isFinite(issuedAt.getTime()))
      throw new Error('Upload grant signing time is invalid.');
    const command = new PutObjectCommand({
      Bucket: this.configuration.bucket,
      Key: input.key,
      ContentLength: input.byteSize,
      ContentType: input.contentType,
      ServerSideEncryption: 'AES256',
      IfNoneMatch: '*',
    });
    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: input.validForSeconds,
      signingDate: issuedAt,
      signableHeaders: new Set([
        'content-length',
        'content-type',
        'if-none-match',
      ]),
      unhoistableHeaders: new Set(['x-amz-server-side-encryption']),
    });
    return {
      uploadUrl,
      requiredHeaders: {
        'content-type': input.contentType,
        'if-none-match': '*',
        'x-amz-server-side-encryption': 'AES256',
      },
      validUntil: new Date(
        issuedAt.getTime() + input.validForSeconds * 1_000,
      ).toISOString(),
    };
  }

  async verifyReachable(): Promise<string> {
    await this.client.send(
      new HeadBucketCommand({ Bucket: this.configuration.bucket }),
    );
    return 'private_storage_reachable';
  }

  async put(input: Parameters<ExpiringObjectStorage['put']>[0]) {
    if (!isOpaquePrivateObjectKey(input.key))
      throw new Error('Object key must be opaque and safe.');
    const maximumBytes = isOpaqueExportObjectKey(input.key)
      ? INTERIM_EXPORT_BYTE_LIMIT
      : this.configuration.csvLimits.maxBytes;
    if (input.bytes.byteLength <= 0 || input.bytes.byteLength > maximumBytes)
      throw new Error('Object size is outside the configured private limit.');
    if (!Number.isFinite(new Date(input.expiresAt).getTime()))
      throw new Error('Object expiry is invalid.');
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.configuration.bucket,
        Key: input.key,
        Body: input.bytes,
        ContentLength: input.bytes.byteLength,
        ContentType: 'text/csv',
        ServerSideEncryption: 'AES256',
        IfNoneMatch: '*',
      }),
    );
    return {
      key: input.key,
      checksum: `sha256:${createHash('sha256').update(input.bytes).digest('hex')}`,
      byteSize: input.bytes.byteLength,
      expiresAt: input.expiresAt,
    };
  }

  async read(
    key: string,
    maximumBytes = this.configuration.csvLimits.maxBytes,
  ) {
    if (!isOpaquePrivateObjectKey(key))
      throw new Error('Object key must be opaque and safe.');
    try {
      const object = await this.client.send(
        new GetObjectCommand({
          Bucket: this.configuration.bucket,
          Key: key,
        }),
        { abortSignal: AbortSignal.timeout(S3_VALIDATION_READ_TIMEOUT_MS) },
      );
      if (
        object.Body === undefined ||
        object.ContentLength === undefined ||
        object.ContentLength > maximumBytes ||
        object.ServerSideEncryption !== 'AES256'
      )
        throw new Error(
          'Stored object metadata is outside the configured private limit.',
        );
      const bytes = await boundedBytes(object.Body, maximumBytes);
      if (bytes.byteLength !== object.ContentLength)
        throw new Error('Stored object length did not match its metadata.');
      return {
        key,
        bytes,
        byteSize: bytes.byteLength,
        contentType: object.ContentType ?? 'application/octet-stream',
      };
    } catch (error) {
      if (isMissingObject(error)) return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    if (!isOpaquePrivateObjectKey(key))
      throw new Error('Object key must be opaque and safe.');
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.configuration.bucket,
        Key: key,
      }),
    );
  }
}
