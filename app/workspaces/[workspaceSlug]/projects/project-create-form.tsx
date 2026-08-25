'use client';

import { useActionState, useId } from 'react';

import type { PublishedTemplateChoice } from '@/modules/projects/private-project-repository';

import { createPrivateProjectAction, type CreateProjectState } from './actions';

const initialState: CreateProjectState = { status: 'idle' };

export function ProjectCreateForm({
  templates,
  workspaceSlug,
}: Readonly<{
  templates: readonly PublishedTemplateChoice[];
  workspaceSlug: string;
}>) {
  const [state, action, pending] = useActionState(
    createPrivateProjectAction,
    initialState,
  );
  const messageId = useId();

  return (
    <form action={action} className="project-brief-form">
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <label className="project-brief-form__template">
        Immutable starting version
        <select name="templateVersionId" required>
          <option value="">Choose a published template</option>
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.templateName} / v{template.versionNumber} /{' '}
              {template.workstreamCount} workstreams
            </option>
          ))}
        </select>
      </label>
      <div className="project-brief-form__pair">
        <label>
          Project name
          <input defaultValue="Fictional Atlas rollout" name="name" required />
        </label>
        <label>
          URL key
          <input
            defaultValue="fictional-atlas-rollout"
            name="slug"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
      </div>
      <label>
        Objective
        <textarea
          defaultValue="Prepare a fictional operations team to validate and launch one synthetic workflow."
          name="objective"
          required
          rows={3}
        />
      </label>
      <div className="project-brief-form__pair">
        <label>
          Fictional customer
          <input
            defaultValue="Fictional Atlas Company"
            name="customerName"
            required
          />
        </label>
        <label>
          Target go-live date <small>Optional</small>
          <input name="targetGoLiveDate" type="date" />
        </label>
      </div>
      <div className="project-brief-form__pair">
        <label>
          Implementation owner
          <input
            defaultValue="Fictional Implementation Lead"
            name="implementationOwnerName"
            required
          />
        </label>
        <label>
          Customer owner
          <input
            defaultValue="Fictional Operations Owner"
            name="customerOwnerName"
            required
          />
        </label>
      </div>
      <label className="workspace-create-form__safety">
        <input name="fictionalOnly" required type="checkbox" />
        <span>
          <strong>Fictional project only</strong>I confirm every name and record
          in this project is synthetic. The application will always store this
          project as non-canonical.
        </span>
      </label>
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
        disabled={pending || templates.length === 0}
        type="submit"
      >
        {pending ? 'Building project…' : 'Create complete project'}
      </button>
    </form>
  );
}
