'use client';

import { useActionState, useId } from 'react';

import { createTemplateAction, type TemplateActionState } from './actions';

const initialState: TemplateActionState = { status: 'idle' };

export function TemplateCreateForm({
  workspaceSlug,
}: {
  workspaceSlug: string;
}) {
  const [state, action, pending] = useActionState(
    createTemplateAction,
    initialState,
  );
  const messageId = useId();

  return (
    <form action={action} className="template-form template-form--new">
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <div className="template-form__pair">
        <label>
          Template name
          <input
            defaultValue="Synthetic SaaS implementation"
            name="name"
            required
          />
        </label>
        <label>
          URL key
          <input
            defaultValue="synthetic-saas-implementation"
            name="slug"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
      </div>
      <label>
        Purpose
        <textarea
          defaultValue="A fictional, reusable starting point for a guided SaaS implementation."
          name="description"
          rows={3}
        />
      </label>
      <div className="template-form__columns">
        <label>
          Workstreams <small>One per line</small>
          <textarea
            defaultValue={'Discovery\nConfiguration\nValidation\nGo-live'}
            name="workstreams"
            rows={5}
          />
        </label>
        <label>
          Discovery questions <small>One per line</small>
          <textarea
            defaultValue={
              'What fictional outcome defines success?\nWhich synthetic workflow carries the highest risk?'
            }
            name="discoveryQuestions"
            rows={5}
          />
        </label>
      </div>
      <div className="template-form__columns">
        <label>
          Initially in scope
          <textarea
            defaultValue="Configure one synthetic end-to-end workflow"
            name="inScope"
            rows={4}
          />
        </label>
        <label>
          Initially out of scope
          <textarea
            defaultValue="Production data migration"
            name="outOfScope"
            rows={4}
          />
        </label>
        <label>
          Assumptions
          <textarea
            defaultValue="All records and people are fictional"
            name="assumptions"
            rows={4}
          />
        </label>
      </div>
      {state.message ? (
        <p
          className="form-message form-message--error"
          id={messageId}
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
      <button
        className="button button--primary"
        disabled={pending}
        type="submit"
      >
        {pending ? 'Creating draft…' : 'Create draft template'}
      </button>
    </form>
  );
}
