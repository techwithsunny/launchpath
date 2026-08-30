'use client';

import { useActionState } from 'react';

import type { PrivateImportExportWorkspace } from '@/modules/data-migration/private-import-export-repository';

import {
  cleanupInterimExportAction,
  createInterimExportAction,
  simulateImportAction,
  type ImportExportActionState,
} from './actions';

const initialState: ImportExportActionState = { status: 'idle' };

function Message({ state }: Readonly<{ state: ImportExportActionState }>) {
  if (state.status === 'idle') return null;
  return (
    <p className={`form-message form-message--${state.status}`} role="status">
      {state.message}
    </p>
  );
}

export function ImportExportWorkbench({
  canDelete,
  canExport,
  canSimulate,
  workspace,
  workspaceSlug,
  projectSlug,
}: Readonly<{
  canDelete: boolean;
  canExport: boolean;
  canSimulate: boolean;
  workspace: PrivateImportExportWorkspace;
  workspaceSlug: string;
  projectSlug: string;
}>) {
  const [importState, importAction, importPending] = useActionState(
    simulateImportAction,
    initialState,
  );
  const [exportState, exportAction, exportPending] = useActionState(
    createInterimExportAction,
    initialState,
  );
  const [cleanupState, cleanupAction, cleanupPending] = useActionState(
    cleanupInterimExportAction,
    initialState,
  );
  const hiddenContext = (
    <>
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <input name="projectSlug" type="hidden" value={projectSlug} />
    </>
  );
  return (
    <div className="lifecycle-workbench">
      <section
        className="lifecycle-panel"
        aria-labelledby="simulated-import-title"
      >
        <div className="lifecycle-panel__heading">
          <div>
            <span className="eyebrow">Deterministic execution</span>
            <h2 id="simulated-import-title">Simulated imports</h2>
          </div>
          <span className="status-chip">No live calls</span>
        </div>
        <p>
          Only the exact approved, balanced, current preview can produce an
          immutable result. LaunchPath records evidence; it never contacts a
          customer system.
        </p>
        {workspace.eligiblePreviews.length === 0 ? (
          <p className="empty-state">
            No unused approved preview is available.
          </p>
        ) : (
          <div className="lifecycle-cards">
            {workspace.eligiblePreviews.map((preview) => (
              <article className="lifecycle-card" key={preview.previewId}>
                <span>
                  Approved {new Date(preview.decidedAt).toLocaleString()}
                </span>
                <strong>{preview.acceptedRows} rows ready to simulate</strong>
                <small>
                  {preview.inputRows} input · {preview.skippedRows} intentional
                  skips
                </small>
                {canSimulate ? (
                  <form action={importAction}>
                    {hiddenContext}
                    <input
                      name="previewId"
                      type="hidden"
                      value={preview.previewId}
                    />
                    <button
                      className="button"
                      disabled={importPending}
                      type="submit"
                    >
                      {importPending
                        ? 'Verifying evidence…'
                        : 'Run simulated import'}
                    </button>
                  </form>
                ) : (
                  <span className="auth-cue">
                    Publishing permission required
                  </span>
                )}
              </article>
            ))}
          </div>
        )}
        <Message state={importState} />
        {workspace.imports.length > 0 && (
          <div className="lifecycle-history">
            <h3>Immutable result history</h3>
            {workspace.imports.map((record) => (
              <div key={record.id}>
                <strong>{record.simulatedRows} simulated</strong>
                <span>
                  {record.skippedRows} skipped · result v{record.resultVersion}{' '}
                  · {new Date(record.completedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        className="lifecycle-panel"
        aria-labelledby="interim-export-title"
      >
        <div className="lifecycle-panel__heading">
          <div>
            <span className="eyebrow">Short-lived evidence</span>
            <h2 id="interim-export-title">Interim exports</h2>
          </div>
          <span className="status-chip status-chip--warning">
            Fictional data only
          </span>
        </div>
        <p>
          These bounded files contain allowlisted migration or integration
          evidence. They expire after 15 minutes and are not the M11
          implementation handover brief.
        </p>
        {canExport ? (
          <div className="lifecycle-export-actions">
            {(['data-evidence', 'integration-evidence'] as const).map(
              (kind) => (
                <form action={exportAction} key={kind}>
                  {hiddenContext}
                  <input name="kind" type="hidden" value={kind} />
                  <button
                    className="button button--quiet"
                    disabled={exportPending}
                    type="submit"
                  >
                    Generate {kind === 'data-evidence' ? 'data' : 'integration'}{' '}
                    evidence
                  </button>
                </form>
              ),
            )}
          </div>
        ) : (
          <span className="auth-cue">Editing permission required</span>
        )}
        <Message state={exportState} />
        {exportState.status === 'success' && exportState.downloadReference && (
          <form
            action={`/api/workspaces/${workspaceSlug}/projects/${projectSlug}/interim-exports/download`}
            method="post"
          >
            <input
              name="downloadReference"
              type="hidden"
              value={exportState.downloadReference}
            />
            <button className="button" type="submit">
              Download {exportState.safeFilename ?? 'fictional evidence'}
            </button>
          </form>
        )}
        <div className="lifecycle-history">
          <h3>Export lifecycle</h3>
          {workspace.exports.length === 0 ? (
            <p className="empty-state">No interim exports yet.</p>
          ) : (
            workspace.exports.map((record) => (
              <div key={record.id}>
                <span>
                  <strong>{record.kind.replace('-', ' ')}</strong>
                  {' · '}
                  {record.recordCount} records · {record.byteCount} bytes
                </span>
                <span>
                  {record.status} · expires{' '}
                  {new Date(record.expiresAt).toLocaleString()}
                </span>
                {canDelete && record.status === 'available' && (
                  <form action={cleanupAction}>
                    {hiddenContext}
                    <input name="exportId" type="hidden" value={record.id} />
                    <input
                      name="expectedVersion"
                      type="hidden"
                      value={record.version}
                    />
                    <button
                      className="button button--quiet"
                      name="outcome"
                      type="submit"
                      value="revoked"
                      disabled={cleanupPending}
                    >
                      Revoke and remove
                    </button>
                    <button
                      className="button button--quiet"
                      name="outcome"
                      type="submit"
                      value="deleted"
                      disabled={cleanupPending}
                    >
                      Delete
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
        <Message state={cleanupState} />
      </section>
    </div>
  );
}
