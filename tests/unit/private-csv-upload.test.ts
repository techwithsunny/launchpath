import { describe, expect, it } from 'vitest';

import { readS3PrivateUploadConfiguration } from '../../adapters/storage/s3-private-upload-configuration';
import {
  DEFAULT_PRIVATE_CSV_LIMITS,
  DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
  evaluatePrivateUploadPolicy,
  isOpaqueUploadKey,
  MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
  mayRetryUploadCleanup,
  PRIVATE_UPLOAD_CLEANUP_DRAIN_CAPACITY,
  uploadExpiryAt,
} from '../../domain/private-csv-upload';

const allowedPolicy = {
  projectIsCanonical: false,
  expectedProjectVersion: 3,
  currentProjectVersion: 3,
  syntheticDataDeclared: true,
  processingAuthorityDeclared: true,
  declaredBytes: 1_024,
  identityUploadsInWindow: 0,
  workspaceUploadsInWindow: 0,
  globalUploadsInWindow: 0,
  workspaceActiveBytes: 0,
  csvLimits: DEFAULT_PRIVATE_CSV_LIMITS,
  abuseLimits: DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
};

const environment = (
  values: Readonly<Record<string, string>> = {},
): NodeJS.ProcessEnv => ({ NODE_ENV: 'test', ...values });

const s3Environment = {
  AWS_ACCESS_KEY_ID: 'synthetic-access-key',
  AWS_SECRET_ACCESS_KEY: 'synthetic-secret-key',
  S3_UPLOAD_BUCKET: 'launchpath-synthetic-private',
  S3_UPLOAD_REGION: 'us-east-1',
  S3_UPLOAD_LIFECYCLE_DAYS: '1',
};

describe('private CSV upload policy', () => {
  it('accepts only a bounded, declared, current private-project upload', () => {
    expect(evaluatePrivateUploadPolicy(allowedPolicy)).toEqual({
      allowed: true,
    });
  });

  it.each([
    [{ projectIsCanonical: true }, 'canonical-project'],
    [{ expectedProjectVersion: 2 }, 'project-version-conflict'],
    [{ syntheticDataDeclared: false }, 'synthetic-declaration-required'],
    [{ processingAuthorityDeclared: false }, 'processing-authority-required'],
    [{ declaredBytes: 0 }, 'invalid-byte-size'],
    [
      {
        identityUploadsInWindow:
          DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.identityUploadsPerHour,
      },
      'identity-rate-limit',
    ],
    [
      {
        workspaceUploadsInWindow:
          DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.workspaceUploadsPerHour,
      },
      'workspace-rate-limit',
    ],
    [
      {
        globalUploadsInWindow:
          DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.globalUploadsPerDay,
      },
      'global-daily-rate-limit',
    ],
    [
      {
        workspaceActiveBytes:
          DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.workspaceStoredBytes,
      },
      'workspace-storage-quota',
    ],
  ])('rejects policy violation %s', (change, reason) => {
    expect(
      evaluatePrivateUploadPolicy({ ...allowedPolicy, ...change }),
    ).toEqual({ allowed: false, reason });
  });

  it('uses opaque keys and deterministic lifecycle rules', () => {
    expect(isOpaqueUploadKey(`upl_${'a'.repeat(32)}`)).toBe(true);
    expect(isOpaqueUploadKey('../fictional.csv')).toBe(false);
    expect(mayRetryUploadCleanup('cleanup-failed')).toBe(true);
    expect(mayRetryUploadCleanup('deleted')).toBe(false);
    expect(MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT).toBeLessThan(
      PRIVATE_UPLOAD_CLEANUP_DRAIN_CAPACITY,
    );
    expect(
      uploadExpiryAt(new Date('2026-08-26T00:00:00.000Z'), 24).toISOString(),
    ).toBe('2026-08-27T00:00:00.000Z');
  });

  it('cannot raise the durable global issuance ceiling above cleanup capacity', () => {
    expect(
      evaluatePrivateUploadPolicy({
        ...allowedPolicy,
        globalUploadsInWindow: MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
        abuseLimits: {
          ...DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
          globalUploadsPerDay: MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT + 1,
        },
      }),
    ).toEqual({ allowed: false, reason: 'global-daily-rate-limit' });
  });
});

describe('private upload configuration', () => {
  it('fails closed without credentials, store metadata, or valid limits', () => {
    expect(readS3PrivateUploadConfiguration(environment())).toBeNull();
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          AWS_SECRET_ACCESS_KEY: '',
        }),
      ),
    ).toBeNull();
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          S3_UPLOAD_CONTROL_EVIDENCE_ID: 'unchecked',
        }),
      ),
    ).toBeNull();
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          UPLOAD_MAX_ROWS: '0',
        }),
      ),
    ).toBeNull();
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          S3_UPLOAD_LIFECYCLE_DAYS: '2',
        }),
      ),
    ).toBeNull();
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          S3_UPLOAD_ENDPOINT: 'http://storage.example.test',
        }),
      ),
    ).toBeNull();
  });

  it('requires S3 scope and applies safe defaults', () => {
    expect(
      readS3PrivateUploadConfiguration(environment(s3Environment)),
    ).toEqual({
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
    });

    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          AWS_SESSION_TOKEN: 'synthetic-session-token',
          S3_UPLOAD_ENDPOINT: 'http://127.0.0.1:9000/',
          S3_UPLOAD_FORCE_PATH_STYLE: 'true',
          S3_UPLOAD_CONTROL_EVIDENCE_ID:
            's3-controls-fictional-review-20260826',
          UPLOAD_RETENTION_HOURS: '12',
        }),
      ),
    ).toMatchObject({
      credentials: {
        sessionToken: 'synthetic-session-token',
      },
      endpoint: 'http://127.0.0.1:9000',
      forcePathStyle: true,
      controlEvidenceId: 's3-controls-fictional-review-20260826',
      csvLimits: { retentionHours: 12 },
    });

    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          UPLOAD_GLOBAL_DAILY_LIMIT: '800',
        }),
      )?.abuseLimits.globalUploadsPerDay,
    ).toBe(800);
    expect(
      readS3PrivateUploadConfiguration(
        environment({
          ...s3Environment,
          UPLOAD_GLOBAL_DAILY_LIMIT: '801',
        }),
      ),
    ).toBeNull();
  });
});
