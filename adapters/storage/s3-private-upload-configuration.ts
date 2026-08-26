import type { CsvUploadLimits } from '../../domain/csv-upload';
import {
  DEFAULT_PRIVATE_CSV_LIMITS,
  DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
  MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
  type PrivateUploadAbuseLimits,
} from '../../domain/private-csv-upload';

export type S3PrivateUploadConfiguration = Readonly<{
  credentials: Readonly<{
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
  }>;
  bucket: string;
  region: string;
  endpoint?: string;
  forcePathStyle: boolean;
  controlEvidenceId?: string;
  lifecycleDays: 1;
  csvLimits: CsvUploadLimits;
  abuseLimits: PrivateUploadAbuseLimits;
}>;

function positiveInteger(
  value: string | undefined,
  fallback: number,
  maximum: number,
): number | null {
  if (value === undefined || value.length === 0) return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > maximum)
    return null;
  return parsed;
}

function validEndpoint(value: string): string | null {
  try {
    const parsed = new URL(value);
    const localHttp =
      parsed.protocol === 'http:' &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname);
    if (parsed.protocol !== 'https:' && !localHttp) return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash)
      return null;
    return parsed.toString().replace(/\/$/u, '');
  } catch {
    return null;
  }
}

export function readS3PrivateUploadConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
): S3PrivateUploadConfiguration | null {
  const accessKeyId = environment.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = environment.AWS_SECRET_ACCESS_KEY?.trim();
  const sessionToken = environment.AWS_SESSION_TOKEN?.trim();
  const bucket = environment.S3_UPLOAD_BUCKET?.trim();
  const region = environment.S3_UPLOAD_REGION?.trim();
  const rawEndpoint = environment.S3_UPLOAD_ENDPOINT?.trim();
  const rawForcePathStyle = environment.S3_UPLOAD_FORCE_PATH_STYLE?.trim();
  const controlEvidenceId = environment.S3_UPLOAD_CONTROL_EVIDENCE_ID?.trim();
  if (
    !accessKeyId ||
    !secretAccessKey ||
    !bucket ||
    !region ||
    environment.S3_UPLOAD_LIFECYCLE_DAYS !== '1'
  )
    return null;
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/u.test(bucket)) return null;
  if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/u.test(region)) return null;
  if (
    rawForcePathStyle !== undefined &&
    !['true', 'false'].includes(rawForcePathStyle)
  )
    return null;
  if (
    controlEvidenceId !== undefined &&
    !/^s3-controls-[a-z0-9][a-z0-9-]{7,79}$/u.test(controlEvidenceId)
  )
    return null;
  const endpoint = rawEndpoint ? validEndpoint(rawEndpoint) : undefined;
  if (rawEndpoint && endpoint === null) return null;

  const maxBytes = positiveInteger(
    environment.UPLOAD_MAX_BYTES,
    DEFAULT_PRIVATE_CSV_LIMITS.maxBytes,
    DEFAULT_PRIVATE_CSV_LIMITS.maxBytes,
  );
  const maxRows = positiveInteger(
    environment.UPLOAD_MAX_ROWS,
    DEFAULT_PRIVATE_CSV_LIMITS.maxRows,
    DEFAULT_PRIVATE_CSV_LIMITS.maxRows,
  );
  const maxColumns = positiveInteger(
    environment.UPLOAD_MAX_COLUMNS,
    DEFAULT_PRIVATE_CSV_LIMITS.maxColumns,
    DEFAULT_PRIVATE_CSV_LIMITS.maxColumns,
  );
  const maxCellCharacters = positiveInteger(
    environment.UPLOAD_MAX_CELL_CHARACTERS,
    DEFAULT_PRIVATE_CSV_LIMITS.maxCellCharacters,
    DEFAULT_PRIVATE_CSV_LIMITS.maxCellCharacters,
  );
  const retentionHours = positiveInteger(
    environment.UPLOAD_RETENTION_HOURS,
    DEFAULT_PRIVATE_CSV_LIMITS.retentionHours,
    24,
  );
  const identityUploadsPerHour = positiveInteger(
    environment.UPLOAD_IDENTITY_HOURLY_LIMIT,
    DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.identityUploadsPerHour,
    1_000,
  );
  const workspaceUploadsPerHour = positiveInteger(
    environment.UPLOAD_WORKSPACE_HOURLY_LIMIT,
    DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.workspaceUploadsPerHour,
    10_000,
  );
  const globalUploadsPerDay = positiveInteger(
    environment.UPLOAD_GLOBAL_DAILY_LIMIT,
    DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.globalUploadsPerDay,
    MAX_PRIVATE_UPLOAD_GLOBAL_DAILY_LIMIT,
  );
  const workspaceStoredBytes = positiveInteger(
    environment.UPLOAD_WORKSPACE_STORAGE_BYTES,
    DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS.workspaceStoredBytes,
    10 * 1024 * 1024 * 1024,
  );
  if (
    maxBytes === null ||
    maxRows === null ||
    maxColumns === null ||
    maxCellCharacters === null ||
    retentionHours === null ||
    identityUploadsPerHour === null ||
    workspaceUploadsPerHour === null ||
    globalUploadsPerDay === null ||
    workspaceStoredBytes === null
  )
    return null;

  return {
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(sessionToken ? { sessionToken } : {}),
    },
    bucket,
    region,
    ...(endpoint ? { endpoint } : {}),
    forcePathStyle: rawForcePathStyle === 'true',
    ...(controlEvidenceId ? { controlEvidenceId } : {}),
    lifecycleDays: 1,
    csvLimits: {
      maxBytes,
      maxRows,
      maxColumns,
      maxCellCharacters,
      retentionHours,
    },
    abuseLimits: {
      identityUploadsPerHour,
      workspaceUploadsPerHour,
      globalUploadsPerDay,
      workspaceStoredBytes,
    },
  };
}
