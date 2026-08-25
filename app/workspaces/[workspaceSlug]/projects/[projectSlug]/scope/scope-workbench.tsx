'use client';

import { useActionState } from 'react';

import type {
  PrivateScopeItem,
  PrivateScopeWorkspace,
  PrivateStakeholder,
} from '@/modules/projects/private-workflows-repository';

import {
  openNextScopeAction,
  publishScopeAction,
  saveScopeItemAction,
  type WorkflowActionState,
} from '../workflow-actions';

const initialState: WorkflowActionState = { status: 'idle' };
type Context = Readonly<{
  workspaceSlug: string;
  projectSlug: string;
  baselineId: string;
}>;

function ScopeItemEditor({
  item,
  stakeholders,
  context,
}: Readonly<{
  item?: PrivateScopeItem;
  stakeholders: readonly PrivateStakeholder[];
  context: Context;
}>) {
  const [state, action, pending] = useActionState(
    saveScopeItemAction,
    initialState,
  );
  return (
    <form action={action} className="scope-item-editor">
      <input name="workspaceSlug" type="hidden" value={context.workspaceSlug} />
      <input name="projectSlug" type="hidden" value={context.projectSlug} />
      <input name="baselineId" type="hidden" value={context.baselineId} />
      <input name="scopeItemId" type="hidden" value={item?.id ?? ''} />
      <input name="expectedVersion" type="hidden" value={item?.version ?? 0} />
      <div className="scope-item-editor__pair">
        <label>
          Key
          <input
            defaultValue={item?.key ?? ''}
            name="key"
            placeholder="SCOPE-004"
            required
          />
        </label>
        <label>
          Type
          <select defaultValue={item?.type ?? 'in-scope'} name="type">
            <option value="in-scope">In scope</option>
            <option value="out-of-scope">Out of scope</option>
            <option value="assumption">Assumption</option>
            <option value="dependency">Dependency</option>
            <option value="constraint">Constraint</option>
          </select>
        </label>
      </div>
      <label>
        Scope statement
        <textarea
          defaultValue={item?.statement ?? ''}
          name="statement"
          required
          rows={3}
        />
      </label>
      <div className="scope-item-editor__pair">
        <label>
          Owner <small>Required for in-scope work unless excepted</small>
          <select
            defaultValue={item?.ownerStakeholderId ?? ''}
            name="ownerStakeholderId"
          >
            <option value="">No owner selected</option>
            {stakeholders.map((stakeholder) => (
              <option key={stakeholder.id} value={stakeholder.id}>
                {stakeholder.name} / {stakeholder.role}
              </option>
            ))}
          </select>
        </label>
        <label>
          Owner exception
          <input
            defaultValue={item?.ownerException ?? ''}
            name="ownerException"
            placeholder="Document why an owner is not yet assigned"
          />
        </label>
      </div>
      {state.message ? (
        <p
          className={`workflow-message workflow-message--${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <button
        className="button button--secondary"
        disabled={pending}
        type="submit"
      >
        {item ? 'Save scope item' : 'Add scope item'}
      </button>
    </form>
  );
}

function BaselineAction({
  scope,
  context,
  intent,
}: Readonly<{
  scope: PrivateScopeWorkspace;
  context: Context;
  intent: 'publish' | 'next';
}>) {
  const actionFunction =
    intent === 'publish' ? publishScopeAction : openNextScopeAction;
  const [state, action, pending] = useActionState(actionFunction, initialState);
  return (
    <form action={action} className="baseline-action">
      <input name="workspaceSlug" type="hidden" value={context.workspaceSlug} />
      <input name="projectSlug" type="hidden" value={context.projectSlug} />
      <input name="baselineId" type="hidden" value={context.baselineId} />
      <input
        name="baselineVersion"
        type="hidden"
        value={scope.currentBaseline.version}
      />
      <input
        name="versionNumber"
        type="hidden"
        value={scope.currentBaseline.versionNumber}
      />
      {state.message ? (
        <p
          className={`workflow-message workflow-message--${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <button
        className={
          intent === 'publish'
            ? 'button button--primary'
            : 'button button--secondary'
        }
        disabled={pending}
        type="submit"
      >
        {intent === 'publish'
          ? `Publish and lock v${scope.currentBaseline.versionNumber}`
          : `Open draft v${scope.currentBaseline.versionNumber + 1}`}
      </button>
    </form>
  );
}

export function ScopeWorkbench({
  scope,
  workspaceSlug,
  projectSlug,
  canEdit,
  canPublish,
}: Readonly<{
  scope: PrivateScopeWorkspace;
  workspaceSlug: string;
  projectSlug: string;
  canEdit: boolean;
  canPublish: boolean;
}>) {
  const context = {
    workspaceSlug,
    projectSlug,
    baselineId: scope.currentBaseline.id,
  };
  const isDraft = scope.currentBaseline.status === 'draft';

  return (
    <>
      <section className="scope-baseline-banner">
        <div>
          <span className="record-coordinate">CURRENT BASELINE</span>
          <h2>Version {scope.currentBaseline.versionNumber}</h2>
        </div>
        <span
          className={`workflow-status workflow-status--${scope.currentBaseline.status}`}
        >
          {scope.currentBaseline.status}
        </span>
        {isDraft && canPublish ? (
          <BaselineAction context={context} intent="publish" scope={scope} />
        ) : null}
        {!isDraft && canEdit ? (
          <BaselineAction context={context} intent="next" scope={scope} />
        ) : null}
      </section>

      <section className="scope-item-stack" aria-label="Scope items">
        {scope.items.length === 0 ? <p>No scope items yet.</p> : null}
        {isDraft && canEdit
          ? scope.items.map((item) => (
              <ScopeItemEditor
                context={context}
                item={item}
                key={item.id}
                stakeholders={scope.stakeholders}
              />
            ))
          : scope.items.map((item) => (
              <article className="scope-item-record" key={item.id}>
                <span>{item.key}</span>
                <h3>{item.statement}</h3>
                <p>{item.type.replaceAll('-', ' ')}</p>
                <small>
                  Owner:{' '}
                  {item.ownerName ?? item.ownerException ?? 'Not assigned'}
                </small>
              </article>
            ))}
        {isDraft && canEdit ? (
          <ScopeItemEditor
            context={context}
            stakeholders={scope.stakeholders}
          />
        ) : null}
      </section>

      <aside className="scope-history" aria-labelledby="scope-history-title">
        <div>
          <span className="record-coordinate">VERSION CHAIN</span>
          <h2 id="scope-history-title">Baseline history</h2>
        </div>
        <ol>
          {scope.history.map((baseline) => (
            <li key={baseline.id}>
              <strong>v{baseline.versionNumber}</strong>
              <span>{baseline.status}</span>
              <small>
                {baseline.publishedAt?.slice(0, 10) ?? 'Working draft'}
              </small>
            </li>
          ))}
        </ol>
      </aside>
    </>
  );
}
