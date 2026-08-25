'use client';

import { useActionState } from 'react';

import type {
  PrivateDiscoveryQuestion,
  PrivateRequirement,
  PrivateStakeholder,
} from '@/modules/projects/private-workflows-repository';

import {
  saveRequirementAction,
  saveResponseAction,
  type WorkflowActionState,
} from '../workflow-actions';

const initialState: WorkflowActionState = { status: 'idle' };

type Context = Readonly<{ workspaceSlug: string; projectSlug: string }>;

function ResponseEditor({
  question,
  context,
  canEdit,
}: Readonly<{
  question: PrivateDiscoveryQuestion;
  context: Context;
  canEdit: boolean;
}>) {
  const [state, action, pending] = useActionState(
    saveResponseAction,
    initialState,
  );
  const status = question.response?.status ?? 'unanswered';
  const canAnswer =
    status === 'unanswered' ||
    status === 'draft' ||
    status === 'clarification-needed' ||
    status === 'confirmed';

  return (
    <form action={action} className="discovery-response-record">
      <input name="workspaceSlug" type="hidden" value={context.workspaceSlug} />
      <input name="projectSlug" type="hidden" value={context.projectSlug} />
      <input name="questionId" type="hidden" value={question.id} />
      <input
        name="currentResponseId"
        type="hidden"
        value={question.response?.id ?? ''}
      />
      <input
        name="expectedVersion"
        type="hidden"
        value={question.response?.version ?? 0}
      />
      <div className="discovery-response-record__heading">
        <span>Q{question.sortOrder.toString().padStart(2, '0')}</span>
        <span className={`workflow-status workflow-status--${status}`}>
          {status}
        </span>
      </div>
      <h2>{question.prompt}</h2>
      <label>
        Evidence answer
        <textarea
          defaultValue={question.response?.answer ?? ''}
          name="answer"
          readOnly={!canEdit || !canAnswer}
          required
          rows={5}
        />
      </label>
      {status === 'submitted' || status === 'clarification-needed' ? (
        <label>
          Clarification note
          <textarea
            defaultValue={question.response?.clarification ?? ''}
            name="clarification"
            readOnly={!canEdit || status !== 'submitted'}
            rows={2}
          />
        </label>
      ) : null}
      {question.response?.supersedesResponseId ? (
        <small>Revision of {question.response.supersedesResponseId}</small>
      ) : null}
      {state.message ? (
        <p
          className={`workflow-message workflow-message--${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      {canEdit ? (
        <div className="discovery-response-record__actions">
          {canAnswer ? (
            <>
              <button
                className="button button--secondary"
                disabled={pending}
                name="intent"
                type="submit"
                value="save"
              >
                {status === 'confirmed' ? 'Save as new draft' : 'Save draft'}
              </button>
              <button
                className="button button--primary"
                disabled={pending}
                name="intent"
                type="submit"
                value="submit"
              >
                {status === 'confirmed' ? 'Submit revision' : 'Submit answer'}
              </button>
            </>
          ) : null}
          {status === 'submitted' ? (
            <>
              <button
                className="button button--secondary"
                disabled={pending}
                name="intent"
                type="submit"
                value="clarify"
              >
                Request clarification
              </button>
              <button
                className="button button--primary"
                disabled={pending}
                name="intent"
                type="submit"
                value="confirm"
              >
                Confirm evidence
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

function RequirementEditor({
  requirement,
  confirmedResponses,
  stakeholders,
  context,
}: Readonly<{
  requirement?: PrivateRequirement;
  confirmedResponses: readonly Readonly<{ id: string; label: string }>[];
  stakeholders: readonly PrivateStakeholder[];
  context: Context;
}>) {
  const [state, action, pending] = useActionState(
    saveRequirementAction,
    initialState,
  );
  const sourceIsCurrent =
    requirement === undefined ||
    confirmedResponses.some(
      (response) => response.id === requirement.sourceResponseId,
    );

  return (
    <form action={action} className="requirement-editor">
      <input name="workspaceSlug" type="hidden" value={context.workspaceSlug} />
      <input name="projectSlug" type="hidden" value={context.projectSlug} />
      <input name="requirementId" type="hidden" value={requirement?.id ?? ''} />
      <input
        name="expectedVersion"
        type="hidden"
        value={requirement?.version ?? 0}
      />
      <div className="requirement-editor__row">
        <label>
          Key
          <input
            defaultValue={requirement?.key ?? ''}
            name="key"
            placeholder="REQ-001"
            required
          />
        </label>
        <label>
          Priority
          <select
            defaultValue={requirement?.priority ?? 'high'}
            name="priority"
          >
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>
      <label>
        Requirement
        <textarea
          defaultValue={requirement?.statement ?? ''}
          name="statement"
          required
          rows={3}
        />
      </label>
      <div className="requirement-editor__row">
        <label>
          Rationale
          <textarea
            defaultValue={requirement?.rationale ?? ''}
            name="rationale"
            required
            rows={3}
          />
        </label>
        <label>
          Acceptance criteria
          <textarea
            defaultValue={requirement?.acceptanceCriteria ?? ''}
            name="acceptanceCriteria"
            required
            rows={3}
          />
        </label>
      </div>
      <div className="requirement-editor__row">
        <label>
          Confirmed source
          <select
            defaultValue={requirement?.sourceResponseId ?? ''}
            name="sourceResponseId"
            required
          >
            <option value="">Choose confirmed evidence</option>
            {confirmedResponses.map((response) => (
              <option key={response.id} value={response.id}>
                {response.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Owner
          <select
            defaultValue={requirement?.ownerStakeholderId ?? ''}
            name="ownerStakeholderId"
            required
          >
            <option value="">Choose project owner</option>
            {stakeholders.map((stakeholder) => (
              <option key={stakeholder.id} value={stakeholder.id}>
                {stakeholder.name} / {stakeholder.role}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!sourceIsCurrent ? (
        <p className="workflow-message workflow-message--error">
          The cited response is now historical. Confirm its replacement and
          select the new source before saving this requirement.
        </p>
      ) : null}
      {state.message ? (
        <p
          className={`workflow-message workflow-message--${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <button
        className="button button--primary"
        disabled={pending || confirmedResponses.length === 0}
        type="submit"
      >
        {requirement ? 'Save requirement' : 'Add traced requirement'}
      </button>
    </form>
  );
}

export function DiscoveryWorkbench({
  questions,
  requirements,
  stakeholders,
  workspaceSlug,
  projectSlug,
  canEdit,
}: Readonly<{
  questions: readonly PrivateDiscoveryQuestion[];
  requirements: readonly PrivateRequirement[];
  stakeholders: readonly PrivateStakeholder[];
  workspaceSlug: string;
  projectSlug: string;
  canEdit: boolean;
}>) {
  const context = { workspaceSlug, projectSlug };
  const confirmedResponses = questions.flatMap((question) =>
    question.response?.status === 'confirmed'
      ? [{ id: question.response.id, label: question.prompt }]
      : [],
  );

  return (
    <>
      <section
        className="discovery-private-stack"
        aria-label="Discovery responses"
      >
        {questions.map((question) => (
          <ResponseEditor
            canEdit={canEdit}
            context={context}
            key={question.id}
            question={question}
          />
        ))}
      </section>

      <section
        className="requirement-workbench"
        aria-labelledby="requirement-workbench-title"
      >
        <header>
          <span className="record-coordinate">TRACE / REQUIREMENTS</span>
          <h2 id="requirement-workbench-title">
            Turn confirmed answers into requirements.
          </h2>
          <p>
            A requirement cannot be saved without an accessible confirmed
            source.
          </p>
        </header>
        {canEdit ? (
          <div className="requirement-workbench__editors">
            {requirements.map((requirement) => (
              <RequirementEditor
                confirmedResponses={confirmedResponses}
                context={context}
                key={requirement.id}
                requirement={requirement}
                stakeholders={stakeholders}
              />
            ))}
            <RequirementEditor
              confirmedResponses={confirmedResponses}
              context={context}
              stakeholders={stakeholders}
            />
          </div>
        ) : (
          <ol>
            {requirements.map((requirement) => (
              <li key={requirement.id}>
                <strong>{requirement.key}</strong>
                <span>{requirement.statement}</span>
                <small>Source: {requirement.sourceQuestion}</small>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
