import { describe, expect, it } from 'vitest';

import {
  privateUploadError,
  reservationFailureError,
} from '../../modules/data-migration/private-upload-http';

describe('private upload HTTP contract', () => {
  it('maps size, rate, stale, duplicate, and authorization errors explicitly', () => {
    expect(reservationFailureError('invalid-byte-size')).toMatchObject({
      status: 413,
      code: 'upload-too-large',
    });
    expect(reservationFailureError('identity-rate-limit')).toMatchObject({
      status: 429,
      code: 'upload-rate-limited',
      retryAfterSeconds: 3_600,
    });
    expect(reservationFailureError('workspace-rate-limit')).toMatchObject({
      status: 429,
      code: 'upload-rate-limited',
    });
    expect(reservationFailureError('global-daily-rate-limit')).toMatchObject({
      status: 429,
      code: 'upload-daily-cap-reached',
      retryAfterSeconds: 86_400,
    });
    expect(reservationFailureError('project-version-conflict')).toMatchObject({
      status: 409,
      code: 'project-version-conflict',
    });
    expect(reservationFailureError('duplicate-upload')).toMatchObject({
      status: 409,
      code: 'duplicate-upload',
    });
    expect(privateUploadError('upload-forbidden')).toMatchObject({
      status: 403,
      code: 'upload-forbidden',
    });
  });

  it('returns safe actionable messages without provider details', () => {
    for (const code of [
      'service-unavailable',
      'upload-not-ready',
      'upload-removed',
      'workspace-storage-quota',
      'hosted-controls-unverified',
    ] as const) {
      const error = privateUploadError(code);
      expect(error.error.length).toBeGreaterThan(15);
      expect(error.error).not.toMatch(/s3|aws|credential|bucket|object key/iu);
    }
  });
});
