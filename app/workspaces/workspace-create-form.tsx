'use client';

import { useActionState, useId, useState } from 'react';

import { createWorkspaceAction, type CreateWorkspaceState } from './actions';

const initialState: CreateWorkspaceState = { status: 'idle' };

function suggestedSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function WorkspaceCreateForm() {
  const [state, action, pending] = useActionState(
    createWorkspaceAction,
    initialState,
  );
  const [slugWasEdited, setSlugWasEdited] = useState(false);
  const [slug, setSlug] = useState('');
  const messageId = useId();

  return (
    <form action={action} className="workspace-create-form">
      <label>
        Workspace name
        <input
          autoComplete="organization"
          maxLength={160}
          name="name"
          onChange={(event) => {
            if (!slugWasEdited) setSlug(suggestedSlug(event.target.value));
          }}
          placeholder="Northstar practice room"
          required
        />
      </label>
      <label>
        Workspace URL key
        <span className="workspace-create-form__slug">
          launchpath.app/workspaces/
          <input
            aria-describedby={state.message ? messageId : undefined}
            maxLength={80}
            name="slug"
            onChange={(event) => {
              setSlugWasEdited(true);
              setSlug(suggestedSlug(event.target.value));
            }}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            placeholder="northstar-practice"
            required
            value={slug}
          />
        </span>
      </label>
      <label className="workspace-create-form__safety">
        <input name="fictionalOnly" required type="checkbox" />
        <span>
          <strong>Fictional data only</strong>I will not enter real customer
          data, personal information, credentials, or proprietary material.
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
        disabled={pending}
        type="submit"
      >
        {pending ? 'Opening workspace…' : 'Create private workspace'}
      </button>
    </form>
  );
}
