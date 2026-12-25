'use client';

import { formatDateTime } from '@/app/workspaces/format';
import Link from 'next/link';
import { useActionState } from 'react';

import { StatusBadge } from '@/components/ui/status-badge';
import {
  privateIntegrationCheckTypes,
  privateIntegrationAuthenticationMethods,
  privateIntegrationEnvironments,
  privateIntegrationFixtureContractForType,
  privateIntegrationIdempotencyModes,
  privateIntegrationSignatureContracts,
  privateIntegrationTypes,
  type PrivateIntegrationPlanFields,
} from '@/domain/integration-readiness';
import type {
  PrivateIntegrationPlanView,
  PrivateIntegrationWorkspace,
} from '@/modules/integrations/private-readiness-repository';

import {
  runIntegrationChecksAction,
  saveIntegrationPlanAction,
  type IntegrationActionState,
} from './actions';

const initialState: IntegrationActionState = { status: 'idle' };

function PlanFields({
  plan,
}: Readonly<{ plan?: PrivateIntegrationPlanFields }>) {
  return (
    <div className="integration-editor__grid">
      <label>
        Integration name
        <input defaultValue={plan?.name} maxLength={180} name="name" required />
      </label>
      <label>
        Type
        <select
          defaultValue={plan?.integrationType ?? 'outbound-webhook'}
          name="integrationType"
        >
          {privateIntegrationTypes.map((type) => (
            <option key={type} value={type}>
              {type.replaceAll('-', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Business purpose
        <textarea
          defaultValue={plan?.businessPurpose}
          maxLength={2000}
          name="businessPurpose"
          required
        />
      </label>
      <label>
        Owner
        <input
          defaultValue={plan?.owner}
          maxLength={160}
          name="owner"
          required
        />
      </label>
      <label>
        Dependency
        <textarea
          defaultValue={plan?.dependency}
          maxLength={1000}
          name="dependency"
          required
        />
      </label>
      <label>
        Environment
        <select
          defaultValue={plan?.environment ?? 'synthetic-staging'}
          name="environment"
        >
          {privateIntegrationEnvironments.map((environment) => (
            <option key={environment} value={environment}>
              {environment.replaceAll('-', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Authentication method name
        <select
          defaultValue={
            plan?.authenticationMethod ?? 'oauth-2-client-credentials'
          }
          name="authenticationMethod"
        >
          {privateIntegrationAuthenticationMethods.map((method) => (
            <option key={method} value={method}>
              {method.replaceAll('-', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Required scopes
        <textarea
          defaultValue={plan?.requiredScopes.join('\n')}
          maxLength={4000}
          name="requiredScopes"
          placeholder={'records:read\nrecords:write'}
          required
        />
      </label>
      <label>
        Synthetic endpoint
        <input
          defaultValue={plan?.endpoint}
          maxLength={2000}
          name="endpoint"
          placeholder="https://relaycrm.invalid/v1/events"
          required
          type="url"
        />
        <small>
          HTTPS on .invalid, .example, or example.com only, using the default
          port or 443. Encoding, credentials, queries, and fragments are not
          accepted.
        </small>
      </label>
      <label>
        Payload schema
        <textarea
          defaultValue={
            plan
              ? JSON.stringify(plan.payloadSchema, null, 2)
              : JSON.stringify(
                  {
                    type: 'object',
                    required: ['syntheticId'],
                    properties: { syntheticId: { type: 'string' } },
                  },
                  null,
                  2,
                )
          }
          maxLength={20000}
          name="payloadSchema"
          placeholder='{"type":"object","required":["syntheticId"],"properties":{"syntheticId":{"type":"string"}}}'
          required
        />
      </label>
      <label>
        Retry count
        <input
          defaultValue={plan?.retryCount ?? 1}
          max={10}
          min={0}
          name="retryCount"
          type="number"
        />
      </label>
      <label>
        Timeout (milliseconds)
        <input
          defaultValue={plan?.timeoutMs ?? 5000}
          max={120000}
          min={100}
          name="timeoutMs"
          required
          type="number"
        />
      </label>
      <label>
        Idempotency expectation
        <select
          defaultValue={plan?.idempotencyMode ?? 'event-identifier'}
          name="idempotencyMode"
        >
          {privateIntegrationIdempotencyModes.map((mode) => (
            <option key={mode} value={mode}>
              {mode.replaceAll('-', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Rate limit per minute
        <input
          defaultValue={plan?.rateLimitPerMinute ?? 60}
          max={100000}
          min={1}
          name="rateLimitPerMinute"
          type="number"
        />
      </label>
      <label>
        Signature failure contract
        <select
          defaultValue={plan?.signatureContract ?? 'hmac-sha256'}
          name="signatureContract"
        >
          {privateIntegrationSignatureContracts.map((contract) => (
            <option key={contract} value={contract}>
              {contract.replaceAll('-', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Monitoring owner
        <input
          defaultValue={plan?.monitoringOwner}
          maxLength={160}
          name="monitoringOwner"
          required
        />
      </label>
      <label>
        Rollback plan
        <textarea
          defaultValue={plan?.rollbackPlan}
          maxLength={2000}
          name="rollbackPlan"
          required
        />
      </label>
      <label>
        Required mock fixture
        <input name="fixtureVersion" readOnly type="number" value="1" />
        <small>Current system-required synthetic fixture version.</small>
      </label>
      <label className="integration-editor__critical">
        <input
          defaultChecked={plan?.critical}
          name="critical"
          type="checkbox"
        />
        Critical integration
      </label>
    </div>
  );
}

function ActionMessage({ state }: Readonly<{ state: IntegrationActionState }>) {
  return state.message ? (
    <p
      aria-live="polite"
      className={`form-status form-status--${state.status}`}
    >
      {state.message}
    </p>
  ) : null;
}

function CreatePlan({
  canEdit,
  projectSlug,
  projectVersion,
  workspaceSlug,
}: Readonly<{
  canEdit: boolean;
  projectSlug: string;
  projectVersion: number;
  workspaceSlug: string;
}>) {
  const [state, action, pending] = useActionState(
    saveIntegrationPlanAction,
    initialState,
  );
  if (!canEdit) return null;
  return (
    <details className="integration-editor integration-editor--create">
      <summary>Add an integration plan</summary>
      <form action={action}>
        <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
        <input name="projectSlug" type="hidden" value={projectSlug} />
        <input
          name="expectedProjectVersion"
          type="hidden"
          value={projectVersion}
        />
        <PlanFields />
        <p className="integration-secret-boundary">
          Store only descriptive authentication metadata. Tokens, passwords,
          keys, signed URLs, and webhook secrets are rejected.
        </p>
        <button className="button" disabled={pending} type="submit">
          {pending ? 'Creating…' : 'Create integration plan'}
        </button>
        <ActionMessage state={state} />
      </form>
    </details>
  );
}

function PlanCard({
  canEdit,
  canRun,
  integration,
  projectSlug,
  workspaceSlug,
}: Readonly<{
  canEdit: boolean;
  canRun: boolean;
  integration: PrivateIntegrationPlanView;
  projectSlug: string;
  workspaceSlug: string;
}>) {
  const [editState, editAction, editPending] = useActionState(
    saveIntegrationPlanAction,
    initialState,
  );
  const [runState, runAction, runPending] = useActionState(
    runIntegrationChecksAction,
    initialState,
  );
  const fixtureContract = privateIntegrationFixtureContractForType(
    integration.fixtureVersion,
    integration.integrationType,
  );
  return (
    <article className="private-integration-card">
      <header>
        <div>
          <span>
            {integration.integrationType.replaceAll('-', ' ')} · plan v
            {integration.version}
          </span>
          <h2>{integration.name}</h2>
          <p>{integration.businessPurpose}</p>
        </div>
        <StatusBadge
          tone={integration.readiness.status === 'ready' ? 'ready' : 'blocked'}
        >
          {integration.readiness.status}
        </StatusBadge>
      </header>

      <dl className="integration-plan-facts">
        <div>
          <dt>Owner</dt>
          <dd>{integration.owner}</dd>
        </div>
        <div>
          <dt>Environment</dt>
          <dd>{integration.environment}</dd>
        </div>
        <div>
          <dt>Authentication</dt>
          <dd>{integration.authenticationMethod}</dd>
        </div>
        <div>
          <dt>Scopes</dt>
          <dd>{integration.requiredScopes.join(', ')}</dd>
        </div>
        <div>
          <dt>Endpoint</dt>
          <dd>{integration.endpoint}</dd>
        </div>
        <div>
          <dt>Timeout</dt>
          <dd>{integration.timeoutMs} ms</dd>
        </div>
        <div>
          <dt>Retries</dt>
          <dd>{integration.retryCount}</dd>
        </div>
        <div>
          <dt>Rate limit</dt>
          <dd>{integration.rateLimitPerMinute} / minute</dd>
        </div>
        <div>
          <dt>Idempotency</dt>
          <dd>{integration.idempotencyMode.replaceAll('-', ' ')}</dd>
        </div>
        <div>
          <dt>Signature contract</dt>
          <dd>{integration.signatureContract.replaceAll('-', ' ')}</dd>
        </div>
        <div>
          <dt>Dependency</dt>
          <dd>{integration.dependency}</dd>
        </div>
        <div>
          <dt>Monitoring owner</dt>
          <dd>{integration.monitoringOwner}</dd>
        </div>
        <div>
          <dt>Rollback</dt>
          <dd>{integration.rollbackPlan}</dd>
        </div>
        <div>
          <dt>Payload schema</dt>
          <dd>
            <code>{JSON.stringify(integration.payloadSchema)}</code>
          </dd>
        </div>
        <div>
          <dt>Critical</dt>
          <dd>{integration.critical ? 'Yes' : 'No'}</dd>
        </div>
      </dl>

      <section
        aria-labelledby={`${integration.id}-checks`}
        className="integration-evidence-panel"
      >
        <header>
          <div>
            <h3 id={`${integration.id}-checks`}>Required mock evidence</h3>
            <p>
              Plan v{integration.version} · fixture v
              {integration.fixtureVersion} · policy v
              {integration.checkPolicyVersion} · runner v
              {integration.runnerVersion}
            </p>
            <p>
              Type contract: {fixtureContract.endpointPath} ·{' '}
              {fixtureContract.authenticationMethod.replaceAll('-', ' ')} ·{' '}
              {fixtureContract.signatureContract.replaceAll('-', ' ')}
            </p>
          </div>
          {canRun ? (
            <form action={runAction}>
              <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
              <input name="projectSlug" type="hidden" value={projectSlug} />
              <input
                name="integrationId"
                type="hidden"
                value={integration.id}
              />
              <input
                name="expectedVersion"
                type="hidden"
                value={integration.version}
              />
              <button
                className="button button--quiet"
                disabled={runPending}
                type="submit"
              >
                {runPending ? 'Running fixture…' : 'Run all 10 mock checks'}
              </button>
            </form>
          ) : null}
        </header>
        <ActionMessage state={runState} />
        <ol className="integration-check-grid">
          {integration.readiness.items.map((item) => {
            const evidence = integration.readinessEvidence.find(
              ({ id }) => id === item.runId,
            );
            return (
              <li data-state={item.state} key={item.checkType}>
                <strong>{item.checkType.replaceAll('-', ' ')}</strong>
                <span>{item.state}</span>
                {evidence ? (
                  <details id={`evidence-${evidence.id}`}>
                    <summary>Exact immutable run</summary>
                    <small>
                      {evidence.evidenceCode} · plan v
                      {evidence.integrationPlanVersion} ·{' '}
                      {formatDateTime(evidence.executedAt)}
                    </small>
                  </details>
                ) : (
                  <small>No run recorded</small>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {canEdit ? (
        <details className="integration-editor">
          <summary>Edit checklist metadata</summary>
          <form action={editAction}>
            <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
            <input name="projectSlug" type="hidden" value={projectSlug} />
            <input name="integrationId" type="hidden" value={integration.id} />
            <input
              name="expectedVersion"
              type="hidden"
              value={integration.version}
            />
            <PlanFields plan={integration} />
            <button className="button" disabled={editPending} type="submit">
              {editPending ? 'Saving…' : 'Save new plan version'}
            </button>
            <ActionMessage state={editState} />
          </form>
        </details>
      ) : null}

      <details className="integration-run-history">
        <summary>
          Immutable history on this page ({integration.runs.length})
        </summary>
        {integration.runs.length === 0 ? (
          <p>No mock evidence has been recorded.</p>
        ) : (
          <ol>
            {integration.runs.map((run) => (
              <li id={run.id} key={run.id}>
                <header>
                  <strong>{run.checkType.replaceAll('-', ' ')}</strong>
                  <StatusBadge
                    tone={run.outcome === 'passed' ? 'ready' : 'blocked'}
                  >
                    {run.outcome}
                  </StatusBadge>
                </header>
                <p>
                  {run.evidenceCode} · {run.attempts} attempt
                  {run.attempts === 1 ? '' : 's'}
                </p>
                <small>
                  Plan v{run.integrationPlanVersion} / fixture v
                  {run.fixtureVersion} / policy v{run.checkPolicyVersion} /
                  runner v{run.runnerVersion} · {formatDateTime(run.executedAt)}
                </small>
              </li>
            ))}
          </ol>
        )}
      </details>
    </article>
  );
}

export function IntegrationWorkbench({
  canEdit,
  canRun,
  projectSlug,
  projectVersion,
  workspace,
  workspaceSlug,
}: Readonly<{
  canEdit: boolean;
  canRun: boolean;
  projectSlug: string;
  projectVersion: number;
  workspace: PrivateIntegrationWorkspace;
  workspaceSlug: string;
}>) {
  const basePath = `/workspaces/${workspaceSlug}/projects/${projectSlug}/integrations`;
  return (
    <div className="private-integration-workbench">
      <CreatePlan
        canEdit={canEdit}
        projectSlug={projectSlug}
        projectVersion={projectVersion}
        workspaceSlug={workspaceSlug}
      />
      {workspace.integrations.length === 0 ? (
        <section className="integration-empty-state">
          <span>0 / {privateIntegrationCheckTypes.length}</span>
          <h2>No private integration plans yet.</h2>
          <p>
            Add the first synthetic contract checklist. Live customer calls are
            not available anywhere in this workflow.
          </p>
        </section>
      ) : (
        <div className="private-integration-list">
          {workspace.integrations.map((integration) => (
            <PlanCard
              canEdit={canEdit}
              canRun={canRun}
              integration={integration}
              key={integration.id}
              projectSlug={projectSlug}
              workspaceSlug={workspaceSlug}
            />
          ))}
        </div>
      )}
      <nav
        aria-label="Integration run history pages"
        className="integration-history-pagination"
      >
        {workspace.historyCursor ? (
          <Link href={basePath}>Newest runs</Link>
        ) : (
          <span>Newest runs</span>
        )}
        <span>
          At most {workspace.historyLimit} immutable runs are shown per page.
        </span>
        {workspace.nextHistoryCursor ? (
          <Link
            href={`${basePath}?before=${encodeURIComponent(workspace.nextHistoryCursor)}`}
          >
            Older runs
          </Link>
        ) : (
          <span>No older runs</span>
        )}
      </nav>
    </div>
  );
}
