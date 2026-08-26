import type { ReservePrivateUploadResult } from './private-upload-repository';

export type PrivateUploadErrorCode =
  | 'authentication-required'
  | 'canonical-project'
  | 'duplicate-upload'
  | 'invalid-csv-claim'
  | 'invalid-request'
  | 'hosted-controls-unverified'
  | 'project-not-found'
  | 'project-version-conflict'
  | 'service-unavailable'
  | 'storage-unconfigured'
  | 'upload-forbidden'
  | 'upload-not-ready'
  | 'upload-removed'
  | 'upload-too-large'
  | 'upload-rate-limited'
  | 'upload-daily-cap-reached'
  | 'workspace-storage-quota';

export type PrivateUploadError = Readonly<{
  status: number;
  code: PrivateUploadErrorCode;
  error: string;
  retryAfterSeconds?: number;
}>;

const errors: Readonly<Record<PrivateUploadErrorCode, PrivateUploadError>> = {
  'authentication-required': {
    status: 401,
    code: 'authentication-required',
    error: 'Sign in again before uploading a private CSV.',
  },
  'canonical-project': {
    status: 403,
    code: 'canonical-project',
    error: 'Canonical portfolio projects do not accept uploads.',
  },
  'duplicate-upload': {
    status: 409,
    code: 'duplicate-upload',
    error: 'This upload reservation already exists. Refresh the data room.',
  },
  'invalid-csv-claim': {
    status: 400,
    code: 'invalid-csv-claim',
    error: 'Choose a UTF-8 CSV and confirm both processing declarations.',
  },
  'invalid-request': {
    status: 400,
    code: 'invalid-request',
    error: 'The private upload request is invalid.',
  },
  'hosted-controls-unverified': {
    status: 503,
    code: 'hosted-controls-unverified',
    error:
      'New uploads are paused until private storage controls are verified. Existing content can still be removed.',
  },
  'project-not-found': {
    status: 404,
    code: 'project-not-found',
    error: 'This private project or upload is unavailable.',
  },
  'project-version-conflict': {
    status: 409,
    code: 'project-version-conflict',
    error: 'The project changed. Refresh the data room before uploading.',
  },
  'service-unavailable': {
    status: 503,
    code: 'service-unavailable',
    error: 'Private uploads are temporarily unavailable. Try again later.',
  },
  'storage-unconfigured': {
    status: 503,
    code: 'storage-unconfigured',
    error: 'Private upload storage is not configured.',
  },
  'upload-forbidden': {
    status: 403,
    code: 'upload-forbidden',
    error: 'Your workspace role cannot upload private files.',
  },
  'upload-not-ready': {
    status: 409,
    code: 'upload-not-ready',
    error: 'The object is not available yet. Retry completion shortly.',
  },
  'upload-removed': {
    status: 410,
    code: 'upload-removed',
    error: 'The upload expired or its content-removal workflow has started.',
  },
  'upload-too-large': {
    status: 413,
    code: 'upload-too-large',
    error: 'The CSV is larger than the configured upload limit.',
  },
  'upload-rate-limited': {
    status: 429,
    code: 'upload-rate-limited',
    error: 'The hourly upload limit was reached. Try again in one hour.',
    retryAfterSeconds: 3_600,
  },
  'upload-daily-cap-reached': {
    status: 429,
    code: 'upload-daily-cap-reached',
    error: 'The global daily upload limit was reached. Try again tomorrow.',
    retryAfterSeconds: 86_400,
  },
  'workspace-storage-quota': {
    status: 409,
    code: 'workspace-storage-quota',
    error: 'Remove existing private upload content before adding another file.',
  },
};

export function privateUploadError(
  code: PrivateUploadErrorCode,
): PrivateUploadError {
  return errors[code];
}

export function reservationFailureError(
  reason: Extract<ReservePrivateUploadResult, { ok: false }>['reason'],
): PrivateUploadError {
  switch (reason) {
    case 'identity-rate-limit':
    case 'workspace-rate-limit':
      return errors['upload-rate-limited'];
    case 'global-daily-rate-limit':
      return errors['upload-daily-cap-reached'];
    case 'project-version-conflict':
      return errors['project-version-conflict'];
    case 'duplicate-upload':
      return errors['duplicate-upload'];
    case 'canonical-project':
      return errors['canonical-project'];
    case 'workspace-storage-quota':
      return errors['workspace-storage-quota'];
    case 'invalid-byte-size':
      return errors['upload-too-large'];
    case 'not-found':
      return errors['project-not-found'];
    case 'synthetic-declaration-required':
    case 'processing-authority-required':
      return errors['invalid-csv-claim'];
  }
}
