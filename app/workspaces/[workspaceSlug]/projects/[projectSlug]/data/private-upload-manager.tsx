'use client';

import { formatCount, formatDateTime } from '@/app/workspaces/format';
import { useRouter } from 'next/navigation';
import { useActionState, useRef, useState, type FormEvent } from 'react';

import {
  PrivateUploadClientError,
  uploadPrivateCsvObject,
} from '@/adapters/storage/s3-private-upload-client';
import { validateCsvUpload } from '@/domain/csv-upload';
import type { CsvUploadLimits } from '@/domain/csv-upload';

import { deletePrivateUploadAction, type DeleteUploadState } from './actions';

type UploadRow = Readonly<{
  id: string;
  safeFilename: string | null;
  byteSize: number;
  rowCount: number | null;
  columnCount: number | null;
  checksum: string | null;
  expiresAt: string;
  status: string;
  lifecycleOutcome: string;
  version: number;
}>;

function createOpaqueUploadKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `upl_${[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const initialDeleteState: DeleteUploadState = { status: 'idle' };

function DeleteUploadButton({
  workspaceSlug,
  projectSlug,
  upload,
  canDelete,
}: Readonly<{
  workspaceSlug: string;
  projectSlug: string;
  upload: UploadRow;
  canDelete: boolean;
}>) {
  const [state, action, pending] = useActionState(
    deletePrivateUploadAction,
    initialDeleteState,
  );
  if (
    !canDelete ||
    !['pending', 'validated', 'cleanup-failed'].includes(upload.status)
  )
    return null;
  return (
    <form action={action} className="private-upload__delete">
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <input name="projectSlug" type="hidden" value={projectSlug} />
      <input name="uploadId" type="hidden" value={upload.id} />
      <input name="expectedVersion" type="hidden" value={upload.version} />
      <button className="button button--quiet" disabled={pending} type="submit">
        {pending
          ? 'Removing…'
          : upload.status === 'cleanup-failed'
            ? 'Retry removal'
            : 'Remove content'}
      </button>
      {state.message ? (
        <span aria-live="polite" className="private-upload__inline-message">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function PrivateUploadManager({
  workspaceSlug,
  projectSlug,
  projectVersion,
  limits,
  intakeState,
  canDelete,
  canUpload,
  uploads,
}: Readonly<{
  workspaceSlug: string;
  projectSlug: string;
  projectVersion: number;
  limits: CsvUploadLimits;
  intakeState: 'ready' | 'unconfigured' | 'controls-unverified';
  canDelete: boolean;
  canUpload: boolean;
  uploads: readonly UploadRow[];
}>) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = inputRef.current?.files?.[0];
    const data = new FormData(form);
    if (file === undefined) {
      setMessage('Choose a CSV file.');
      return;
    }
    if (file.size <= 0 || file.size > limits.maxBytes) {
      setMessage(
        `Choose a non-empty CSV no larger than ${formatBytes(limits.maxBytes)}.`,
      );
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const validated = validateCsvUpload(
        {
          filename: file.name,
          mimeType: file.type,
          bytes,
          syntheticDataDeclared: data.get('syntheticData') === 'on',
          processingAuthorityDeclared: data.get('processingAuthority') === 'on',
        },
        limits,
      );
      if (!validated.ok) {
        setMessage(validated.error.message);
        return;
      }
      const storageKey = createOpaqueUploadKey();
      await uploadPrivateCsvObject({
        key: storageKey,
        file,
        workspaceSlug,
        projectSlug,
        expectedProjectVersion: projectVersion,
      });
      form.reset();
      setMessage(
        'Upload received. Validation and private retention checks are completing.',
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof PrivateUploadClientError
          ? error.message
          : 'The upload was not accepted. Refresh and try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="private-upload-room">
      <section className="private-upload-intake" aria-labelledby="upload-title">
        <div>
          <span className="auth-cue">Bounded private intake</span>
          <h2 id="upload-title">Add one synthetic CSV</h2>
          <p>
            Files are private, validated again on the server, and removed after{' '}
            {limits.retentionHours} hours. Raw rows and filenames never enter
            the audit trail.
          </p>
        </div>
        {intakeState === 'ready' && canUpload ? (
          <form className="private-upload-form" onSubmit={submit}>
            <label>
              UTF-8 CSV
              <input
                accept=".csv,text/csv,application/csv"
                disabled={pending}
                name="file"
                ref={inputRef}
                required
                type="file"
              />
              <small>
                Up to {formatBytes(limits.maxBytes)},{' '}
                {formatCount(limits.maxRows)} rows, {limits.maxColumns} columns.
              </small>
            </label>
            <label className="workspace-create-form__safety">
              <input
                disabled={pending}
                name="syntheticData"
                required
                type="checkbox"
              />
              <span>
                <strong>Synthetic data only</strong>I confirm this file contains
                no regulated, confidential, or production customer data.
              </span>
            </label>
            <label className="workspace-create-form__safety">
              <input
                disabled={pending}
                name="processingAuthority"
                required
                type="checkbox"
              />
              <span>
                <strong>Authority to process</strong>I am authorised to process
                and temporarily store this fictional dataset.
              </span>
            </label>
            <button
              className="button button--primary"
              disabled={pending}
              type="submit"
            >
              {pending ? 'Validating and uploading…' : 'Upload private CSV'}
            </button>
            {message ? (
              <p aria-live="polite" className="form-message">
                {message}
              </p>
            ) : null}
          </form>
        ) : intakeState === 'unconfigured' ? (
          <p className="form-message form-message--error" role="status">
            Private upload storage is not configured. No file can be selected or
            stored.
          </p>
        ) : intakeState === 'controls-unverified' ? (
          <p className="form-message form-message--error" role="status">
            New uploads are paused until the hosted private-storage controls are
            verified. Existing upload content can still be removed safely.
          </p>
        ) : (
          <p className="form-message" role="status">
            Your workspace role can review upload evidence but cannot add files.
          </p>
        )}
      </section>

      <section
        className="private-upload-ledger"
        aria-labelledby="upload-ledger-title"
      >
        <div className="private-upload-ledger__heading">
          <div>
            <span className="auth-cue">Lifecycle ledger</span>
            <h2 id="upload-ledger-title">Upload evidence</h2>
          </div>
          <p>{uploads.length} records</p>
        </div>
        {uploads.length === 0 ? (
          <p className="private-upload-empty">
            No private upload has been reserved for this project.
          </p>
        ) : (
          <ul className="private-upload-list">
            {uploads.map((item) => (
              <li key={item.id}>
                <div className="private-upload-list__title">
                  <strong>{item.safeFilename ?? 'Content removed'}</strong>
                  <span>{item.status}</span>
                </div>
                <dl>
                  <div>
                    <dt>Size</dt>
                    <dd>{formatBytes(item.byteSize)}</dd>
                  </div>
                  <div>
                    <dt>Shape</dt>
                    <dd>
                      {item.rowCount === null
                        ? 'Pending'
                        : `${formatCount(item.rowCount)} × ${item.columnCount}`}
                    </dd>
                  </div>
                  <div>
                    <dt>Expires</dt>
                    <dd>{formatDateTime(item.expiresAt)}</dd>
                  </div>
                  <div>
                    <dt>Checksum</dt>
                    <dd>
                      {item.checksum
                        ? `${item.checksum.slice(0, 18)}…`
                        : 'Pending'}
                    </dd>
                  </div>
                </dl>
                <p>{item.lifecycleOutcome.replaceAll('-', ' ')}</p>
                <DeleteUploadButton
                  canDelete={canDelete}
                  projectSlug={projectSlug}
                  upload={item}
                  workspaceSlug={workspaceSlug}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
