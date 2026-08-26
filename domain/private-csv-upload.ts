import type { CsvUploadLimits } from './csv-upload';

export const DEFAULT_PRIVATE_CSV_LIMITS: CsvUploadLimits = Object.freeze({
  maxBytes: 5 * 1024 * 1024,
  maxRows: 20_000,
  maxColumns: 100,
  maxCellCharacters: 10_000,
  retentionHours: 24,
});

export const PRIVATE_UPLOAD_GRANT_SECONDS = 5 * 60;
export const PRIVATE_UPLOAD_VALIDATION_LEASE_SECONDS = 2 * 60;
export const PRIVATE_UPLOAD_CLEANUP_DRAIN_CAPACITY = 1_000;
export const MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT = 800;

export const DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS = Object.freeze({
  identityUploadsPerHour: 10,
  workspaceUploadsPerHour: 50,
  globalUploadsPerDay: MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
  workspaceStoredBytes: 100 * 1024 * 1024,
});

export type PrivateUploadAbuseLimits = Readonly<{
  identityUploadsPerHour: number;
  workspaceUploadsPerHour: number;
  globalUploadsPerDay: number;
  workspaceStoredBytes: number;
}>;

export const opaqueUploadKeyPattern = /^upl_[a-f0-9]{32}$/;

export function isOpaqueUploadKey(value: string): boolean {
  return opaqueUploadKeyPattern.test(value);
}

export type PrivateUploadPolicyDecision =
  | Readonly<{ allowed: true }>
  | Readonly<{
      allowed: false;
      reason:
        | 'canonical-project'
        | 'project-version-conflict'
        | 'synthetic-declaration-required'
        | 'processing-authority-required'
        | 'invalid-byte-size'
        | 'identity-rate-limit'
        | 'workspace-rate-limit'
        | 'global-daily-rate-limit'
        | 'workspace-storage-quota';
    }>;

export function evaluatePrivateUploadPolicy(
  input: Readonly<{
    projectIsCanonical: boolean;
    expectedProjectVersion: number;
    currentProjectVersion: number;
    syntheticDataDeclared: boolean;
    processingAuthorityDeclared: boolean;
    declaredBytes: number;
    identityUploadsInWindow: number;
    workspaceUploadsInWindow: number;
    globalUploadsInWindow: number;
    workspaceActiveBytes: number;
    csvLimits: CsvUploadLimits;
    abuseLimits: PrivateUploadAbuseLimits;
  }>,
): PrivateUploadPolicyDecision {
  if (input.projectIsCanonical)
    return { allowed: false, reason: 'canonical-project' };
  if (input.expectedProjectVersion !== input.currentProjectVersion)
    return { allowed: false, reason: 'project-version-conflict' };
  if (!input.syntheticDataDeclared)
    return { allowed: false, reason: 'synthetic-declaration-required' };
  if (!input.processingAuthorityDeclared)
    return { allowed: false, reason: 'processing-authority-required' };
  if (
    !Number.isSafeInteger(input.declaredBytes) ||
    input.declaredBytes <= 0 ||
    input.declaredBytes > input.csvLimits.maxBytes
  )
    return { allowed: false, reason: 'invalid-byte-size' };
  if (input.identityUploadsInWindow >= input.abuseLimits.identityUploadsPerHour)
    return { allowed: false, reason: 'identity-rate-limit' };
  if (
    input.workspaceUploadsInWindow >= input.abuseLimits.workspaceUploadsPerHour
  )
    return { allowed: false, reason: 'workspace-rate-limit' };
  if (
    input.globalUploadsInWindow >=
    Math.min(
      input.abuseLimits.globalUploadsPerDay,
      MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
    )
  )
    return { allowed: false, reason: 'global-daily-rate-limit' };
  if (
    input.workspaceActiveBytes + input.declaredBytes >
    input.abuseLimits.workspaceStoredBytes
  )
    return { allowed: false, reason: 'workspace-storage-quota' };
  return { allowed: true };
}

export type UploadLifecycleStatus =
  | 'pending'
  | 'validated'
  | 'rejected'
  | 'delete-pending'
  | 'deleted'
  | 'expired'
  | 'cleanup-failed';

export const privateUploadCleanupOutcomes = [
  'user-deleted',
  'expired',
  'rejected',
  'compensated',
] as const;

export type PrivateUploadCleanupOutcome =
  (typeof privateUploadCleanupOutcomes)[number];

export function mayRetryUploadCleanup(status: UploadLifecycleStatus): boolean {
  return (
    status === 'pending' ||
    status === 'validated' ||
    status === 'delete-pending' ||
    status === 'cleanup-failed'
  );
}

export function uploadExpiryAt(now: Date, retentionHours: number): Date {
  return new Date(now.getTime() + retentionHours * 60 * 60 * 1000);
}
