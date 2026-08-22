'use client';

import { useState } from 'react';

import { Field } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/status-badge';
import type { ResponseState } from '@/domain/states';
import { transitionResponseState } from '@/domain/transitions';

export function ResponseEditor({
  id,
  answer,
  state,
  canEdit,
}: Readonly<{
  id: string;
  answer: string;
  state: ResponseState;
  canEdit: boolean;
}>) {
  const [draft, setDraft] = useState(answer);
  const [currentState, setCurrentState] = useState(state);
  const [message, setMessage] = useState(
    canEdit
      ? 'Changes remain a draft until submitted.'
      : 'Canonical evidence is read-only. Create a sandbox copy to edit.',
  );
  const editorId = `edit-response-${id}`;

  function move(to: ResponseState) {
    const result = transitionResponseState(currentState, to);
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setCurrentState(result.value);
    setMessage(
      result.value === 'submitted'
        ? 'Response submitted for review.'
        : 'Response state updated in the sandbox editor.',
    );
  }

  return (
    <div className="response-editor" data-read-only={!canEdit}>
      <div className="response-editor__state">
        <StatusBadge
          tone={
            currentState === 'confirmed'
              ? 'ready'
              : currentState === 'clarification-needed'
                ? 'decision'
                : 'planned'
          }
        >
          {currentState === 'clarification-needed'
            ? 'Clarification needed'
            : currentState.charAt(0).toUpperCase() + currentState.slice(1)}
        </StatusBadge>
      </div>
      <Field id={editorId} label="Response" hint={message}>
        <textarea
          aria-describedby={`${editorId}-help`}
          disabled={!canEdit || currentState === 'superseded'}
          id={editorId}
          onChange={(event) => setDraft(event.target.value)}
          rows={4}
          value={draft}
        />
      </Field>
      {canEdit ? (
        <div className="response-editor__actions">
          {currentState === 'draft' ? (
            <button
              className="button button--primary"
              onClick={() => move('submitted')}
              type="button"
            >
              Submit response
            </button>
          ) : null}
          {currentState === 'clarification-needed' ? (
            <button
              className="button button--primary"
              onClick={() => move('submitted')}
              type="button"
            >
              Resubmit clarification
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
