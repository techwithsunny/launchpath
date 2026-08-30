'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';

import type { PrivateValidationWorkspace } from '@/modules/data-migration/private-validation-repository';
import type { PrivateValidationLimits } from '@/domain/private-validation';

import {
  decideValidationPreviewAction,
  runValidationAction,
  type ValidationActionState,
} from './actions';

const initialState: ValidationActionState = { status: 'idle' };

function formatByteLimit(bytes: number): string {
  const mebibytes = bytes / (1024 * 1024);
  return `${mebibytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} MiB (${bytes.toLocaleString()} bytes)`;
}

function HiddenContext({
  workspaceSlug,
  projectSlug,
}: Readonly<{ workspaceSlug: string; projectSlug: string }>) {
  return (
    <>
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <input name="projectSlug" type="hidden" value={projectSlug} />
    </>
  );
}

function ActionMessage({ state }: Readonly<{ state: ValidationActionState }>) {
  return state.message ? (
    <p aria-live="polite" className="form-message" data-state={state.status}>
      {state.message}
    </p>
  ) : null;
}

function DecisionForm({
  previewId,
  workspaceSlug,
  projectSlug,
}: Readonly<{
  previewId: string;
  workspaceSlug: string;
  projectSlug: string;
}>) {
  const [state, action, pending] = useActionState(
    decideValidationPreviewAction,
    initialState,
  );
  return (
    <form action={action} className="validation-decision-form">
      <HiddenContext projectSlug={projectSlug} workspaceSlug={workspaceSlug} />
      <input name="previewId" type="hidden" value={previewId} />
      <label className="field">
        <span>Decision statement</span>
        <textarea
          maxLength={1_000}
          minLength={12}
          name="statement"
          placeholder="I reviewed the exact synthetic preview and its reconciliation evidence."
          required
          rows={3}
        />
      </label>
      <div className="validation-decision-actions">
        <button
          className="button"
          disabled={pending}
          name="outcome"
          type="submit"
          value="approved"
        >
          Approve exact preview
        </button>
        <button
          className="button button--quiet"
          disabled={pending}
          name="outcome"
          type="submit"
          value="rejected"
        >
          Reject preview
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

export function ValidationWorkbench({
  workspaceSlug,
  projectSlug,
  canRun,
  canApprove,
  configuredLimits,
  workspace,
}: Readonly<{
  workspaceSlug: string;
  projectSlug: string;
  canRun: boolean;
  canApprove: boolean;
  configuredLimits: PrivateValidationLimits | null;
  workspace: PrivateValidationWorkspace;
}>) {
  const [runState, runAction, runPending] = useActionState(
    runValidationAction,
    initialState,
  );
  const [mappingId, setMappingId] = useState(
    workspace.publishedMappings[0]?.id ?? '',
  );
  const selectedMapping = workspace.publishedMappings.find(
    (mapping) => mapping.id === mappingId,
  );
  return (
    <div className="validation-workbench">
      <section aria-labelledby="new-validation-heading">
        <header className="mapping-section-heading">
          <div>
            <span>01 / Immutable run</span>
            <h2 id="new-validation-heading">Choose published evidence</h2>
          </div>
          <p>
            {configuredLimits
              ? `validator v1 · ${configuredLimits.maxRows.toLocaleString()} rows · ${configuredLimits.maxColumns} columns · ${configuredLimits.maxBytes.toLocaleString()} bytes`
              : 'validator v1 · private upload limits unavailable'}
          </p>
        </header>
        {canRun && workspace.publishedMappings.length > 0 ? (
          <form action={runAction} className="mapping-create-form">
            <HiddenContext
              projectSlug={projectSlug}
              workspaceSlug={workspaceSlug}
            />
            <label className="field">
              <span>Published mapping</span>
              <select
                name="mappingSetId"
                onChange={(event) => setMappingId(event.target.value)}
                required
                value={mappingId}
              >
                {workspace.publishedMappings.map((mapping) => (
                  <option key={mapping.id} value={mapping.id}>
                    {mapping.name} · schema v{mapping.targetSchemaVersion} ·
                    mapping v{mapping.versionNumber}
                  </option>
                ))}
              </select>
              <input
                name="mappingRecordVersion"
                readOnly
                type="hidden"
                value={selectedMapping?.version ?? ''}
              />
            </label>
            <label className="field">
              <span>Intentionally skipped source rows (optional)</span>
              <input
                inputMode="numeric"
                maxLength={8_000}
                name="skippedRows"
                placeholder="3, 8"
              />
              <small>
                Comma-separated, one-based row numbers. Skips stay separate from
                accepted and rejected rows.
              </small>
            </label>
            <label className="field">
              <span>Skip reason (required when rows are skipped)</span>
              <input
                maxLength={240}
                name="skipReason"
                placeholder="Synthetic footer rows are outside the import scope."
              />
            </label>
            <button className="button" disabled={runPending} type="submit">
              {runPending
                ? 'Running bounded validation…'
                : 'Create immutable run'}
            </button>
            <ActionMessage state={runState} />
          </form>
        ) : (
          <p className="mapping-empty-callout">
            {workspace.publishedMappings.length === 0
              ? 'Publish an upload-pinned mapping before creating validation evidence.'
              : 'Your role can inspect runs but cannot create one.'}
          </p>
        )}
      </section>

      <section aria-labelledby="validation-history-heading">
        <header className="mapping-section-heading">
          <div>
            <span>02 / Preserved evidence</span>
            <h2 id="validation-history-heading">Run and decision history</h2>
          </div>
          <p>
            {workspace.runs.length} immutable runs on this page
            {workspace.historyCursor ? ' · older evidence' : ' · latest'}
          </p>
        </header>
        {workspace.runs.length === 0 ? (
          <p className="mapping-empty-callout">
            No private validation runs yet. Earlier public demo evidence remains
            unchanged and read-only.
          </p>
        ) : (
          <div className="validation-run-list">
            {workspace.runs.map((run, runIndex) => {
              const counts = run.reconciliation;
              const balanced =
                counts.inputRows ===
                counts.acceptedRows +
                  counts.rejectedRows +
                  counts.intentionallySkippedRows;
              const totalIssues =
                run.issueCounts.warning +
                run.issueCounts.error +
                run.issueCounts.blocker;
              return (
                <article className="validation-run-card" key={run.id}>
                  <header>
                    <div>
                      <span>Run {workspace.runs.length - runIndex}</span>
                      <h3>
                        {balanced ? 'Balanced evidence' : 'Unbalanced evidence'}
                      </h3>
                    </div>
                    <strong>
                      {run.decision?.outcome ?? 'Awaiting decision'}
                    </strong>
                  </header>
                  <dl className="mapping-pins validation-pins">
                    <div>
                      <dt>Upload checksum</dt>
                      <dd>{run.pins.uploadChecksum.slice(0, 21)}…</dd>
                    </div>
                    <div>
                      <dt>Schema / mapping</dt>
                      <dd>
                        v{run.pins.targetSchemaVersion} / v
                        {run.pins.mappingVersion}.
                        {run.pins.mappingRecordVersion}
                      </dd>
                    </div>
                    <div>
                      <dt>Validator</dt>
                      <dd>v{run.pins.validatorVersion}</dd>
                    </div>
                    <div>
                      <dt>Maximum rows</dt>
                      <dd>{run.pins.limits.maxRows.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Maximum columns</dt>
                      <dd>{run.pins.limits.maxColumns.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Maximum upload size</dt>
                      <dd>{formatByteLimit(run.pins.limits.maxBytes)}</dd>
                    </div>
                    <div>
                      <dt>Maximum rules</dt>
                      <dd>{run.pins.limits.maxRules.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Maximum issues</dt>
                      <dd>{run.pins.limits.maxIssues.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Preview issues</dt>
                      <dd>{run.pins.limits.previewIssues.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Maximum cell characters</dt>
                      <dd>
                        {run.pins.limits.maxCellCharacters.toLocaleString()}
                      </dd>
                    </div>
                    <div>
                      <dt>Completed</dt>
                      <dd>{new Date(run.completedAt).toLocaleString()}</dd>
                    </div>
                  </dl>
                  <div
                    aria-label="Mutually exclusive reconciliation"
                    className="reconciliation-strip"
                  >
                    <div>
                      <span>Input</span>
                      <strong>{counts.inputRows}</strong>
                    </div>
                    <div>
                      <span>Accepted</span>
                      <strong>{counts.acceptedRows}</strong>
                    </div>
                    <div>
                      <span>Rejected</span>
                      <strong>{counts.rejectedRows}</strong>
                    </div>
                    <div>
                      <span>Skipped</span>
                      <strong>{counts.intentionallySkippedRows}</strong>
                    </div>
                  </div>
                  <p className="validation-annotations">
                    Non-additive annotations: {counts.duplicateRows} duplicate
                    rows · {counts.warningRows} warning rows ·{' '}
                    {counts.exceptionRows} exception rows ·{' '}
                    {counts.blockingIssueRows} blocking rows
                  </p>
                  <dl
                    aria-label="Total issue severity aggregates"
                    className="mapping-pins validation-issue-counts"
                  >
                    <div>
                      <dt>Warnings</dt>
                      <dd>{run.issueCounts.warning}</dd>
                    </div>
                    <div>
                      <dt>Errors</dt>
                      <dd>{run.issueCounts.error}</dd>
                    </div>
                    <div>
                      <dt>Blockers</dt>
                      <dd>{run.issueCounts.blocker}</dd>
                    </div>
                  </dl>
                  <details className="validation-issue-list">
                    <summary>
                      Inspect {run.issues.length} of {totalIssues} redacted
                      issue
                      {totalIssues === 1 ? '' : 's'} and {run.ruleCount} pinned
                      rules
                    </summary>
                    {run.issues.length === 0 ? (
                      <p>No validation issue was recorded.</p>
                    ) : (
                      <ul>
                        {run.issues
                          .slice(0, run.pins.limits.previewIssues)
                          .map((issue) => (
                            <li key={`${issue.ruleId}:${issue.rowNumber}`}>
                              <strong>
                                Row {issue.rowNumber} · {issue.field}
                              </strong>
                              <span>{issue.message}</span>
                              <code>{issue.safeValue || '[empty]'}</code>
                            </li>
                          ))}
                      </ul>
                    )}
                    {totalIssues > run.issues.length ? (
                      <p>
                        Only the first {run.issues.length} redacted previews are
                        rendered. Severity aggregates include all {totalIssues}{' '}
                        issues.
                      </p>
                    ) : null}
                  </details>
                  {run.decision ? (
                    <aside
                      className="validation-decision"
                      data-outcome={run.decision.outcome}
                    >
                      <strong>
                        {run.decision.eligibleForSimulatedImport
                          ? 'Eligible for later simulated import'
                          : 'Preview rejected'}
                      </strong>
                      <p>{run.decision.statement}</p>
                      <small>
                        Exact evidence {run.evidenceDigest.slice(0, 21)}… · no
                        import executed
                      </small>
                    </aside>
                  ) : canApprove ? (
                    <DecisionForm
                      previewId={run.previewId}
                      projectSlug={projectSlug}
                      workspaceSlug={workspaceSlug}
                    />
                  ) : (
                    <p className="form-message">
                      An owner or implementation lead must decide this preview.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
        <nav aria-label="Validation history pages">
          {workspace.historyCursor ? (
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`}
            >
              Return to latest runs
            </Link>
          ) : null}
          {workspace.nextHistoryCursor ? (
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation?before=${workspace.nextHistoryCursor}`}
            >
              Load older immutable runs
            </Link>
          ) : null}
        </nav>
      </section>
    </div>
  );
}
