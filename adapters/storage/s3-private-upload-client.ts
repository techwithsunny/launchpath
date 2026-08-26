'use client';

type UploadGrantResponse = Readonly<{
  uploadId: string;
  uploadUrl: string;
  requiredHeaders: Readonly<Record<string, string>>;
}>;

type UploadErrorResponse = Readonly<{
  code: string;
  error: string;
}>;

export class PrivateUploadClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'PrivateUploadClientError';
  }
}

async function responseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isGrant(value: unknown): value is UploadGrantResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'uploadId' in value &&
    typeof value.uploadId === 'string' &&
    'uploadUrl' in value &&
    typeof value.uploadUrl === 'string' &&
    'requiredHeaders' in value &&
    typeof value.requiredHeaders === 'object' &&
    value.requiredHeaders !== null
  );
}

function isUploadError(value: unknown): value is UploadErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'error' in value &&
    typeof value.error === 'string'
  );
}

function responseError(
  value: unknown,
  fallbackCode: string,
  fallbackMessage: string,
): PrivateUploadClientError {
  return isUploadError(value)
    ? new PrivateUploadClientError(value.code, value.error)
    : new PrivateUploadClientError(fallbackCode, fallbackMessage);
}

export async function uploadPrivateCsvObject(
  input: Readonly<{
    key: string;
    file: File;
    workspaceSlug: string;
    projectSlug: string;
    expectedProjectVersion: number;
  }>,
): Promise<void> {
  const declaration = {
    workspaceSlug: input.workspaceSlug,
    projectSlug: input.projectSlug,
    storageKey: input.key,
    filename: input.file.name,
    mimeType: input.file.type,
    byteSize: input.file.size,
    syntheticDataDeclared: true,
    processingAuthorityDeclared: true,
  } as const;
  const reservation = await fetch('/api/private-uploads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      action: 'reserve',
      ...declaration,
      expectedProjectVersion: input.expectedProjectVersion,
    }),
  });
  const grant = await responseJson(reservation);
  if (!reservation.ok || !isGrant(grant))
    throw responseError(
      grant,
      'grant-unavailable',
      'The private upload grant was not issued. Refresh and try again.',
    );

  const stored = await fetch(grant.uploadUrl, {
    method: 'PUT',
    headers: grant.requiredHeaders,
    body: input.file,
  });
  if (!stored.ok)
    throw new PrivateUploadClientError(
      'object-put-failed',
      'The private object was not accepted. Check the file and retry.',
    );

  const completed = await fetch('/api/private-uploads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      action: 'complete',
      workspaceSlug: input.workspaceSlug,
      projectSlug: input.projectSlug,
      storageKey: input.key,
      uploadId: grant.uploadId,
    }),
  });
  const completion = await responseJson(completed);
  if (!completed.ok)
    throw responseError(
      completion,
      'validation-failed',
      'Server validation did not complete. Refresh to see whether removal is pending.',
    );
}
