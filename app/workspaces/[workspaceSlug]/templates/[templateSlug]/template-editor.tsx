'use client';

import { useActionState, useId } from 'react';

import type { ProjectTemplateRecord } from '@/modules/templates/repository';

import { mutateTemplateAction, type TemplateActionState } from '../actions';

const initialState: TemplateActionState = { status: 'idle' };

function joined(lines: readonly string[]): string {
  return lines.join('\n');
}

export function TemplateEditor({
  template,
  workspaceSlug,
  canEdit,
  canPublish,
}: Readonly<{
  template: ProjectTemplateRecord;
  workspaceSlug: string;
  canEdit: boolean;
  canPublish: boolean;
}>) {
  const [state, action, pending] = useActionState(
    mutateTemplateAction,
    initialState,
  );
  const messageId = useId();
  const readOnly = template.status === 'retired' || !canEdit;

  return (
    <form action={action} className="template-form template-editor">
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <input name="templateId" type="hidden" value={template.id} />
      <input name="templateSlug" type="hidden" value={template.slug} />
      <input name="recordVersion" type="hidden" value={template.version} />
      {template.latestPublishedVersion === null ? null : (
        <input
          name="latestPublishedVersion"
          type="hidden"
          value={template.latestPublishedVersion}
        />
      )}

      <div className="template-form__pair">
        <label>
          Template name
          <input
            defaultValue={template.name}
            name="name"
            readOnly={readOnly}
            required
          />
        </label>
        <label>
          URL key <small>Stable after creation</small>
          <input defaultValue={template.slug} name="slug" readOnly />
        </label>
      </div>
      <label>
        Purpose
        <textarea
          defaultValue={template.description}
          name="description"
          readOnly={readOnly}
          rows={3}
        />
      </label>
      <div className="template-form__columns">
        <label>
          Workstreams <small>One per line</small>
          <textarea
            defaultValue={joined(template.draftContent.workstreams)}
            name="workstreams"
            readOnly={readOnly}
            rows={7}
          />
        </label>
        <label>
          Discovery questions <small>One per line</small>
          <textarea
            defaultValue={joined(template.draftContent.discoveryQuestions)}
            name="discoveryQuestions"
            readOnly={readOnly}
            rows={7}
          />
        </label>
      </div>
      <div className="template-form__columns">
        <label>
          Initially in scope
          <textarea
            defaultValue={joined(template.draftContent.initialScope.inScope)}
            name="inScope"
            readOnly={readOnly}
            rows={6}
          />
        </label>
        <label>
          Initially out of scope
          <textarea
            defaultValue={joined(template.draftContent.initialScope.outOfScope)}
            name="outOfScope"
            readOnly={readOnly}
            rows={6}
          />
        </label>
        <label>
          Assumptions
          <textarea
            defaultValue={joined(
              template.draftContent.initialScope.assumptions,
            )}
            name="assumptions"
            readOnly={readOnly}
            rows={6}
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

      {canEdit && template.status !== 'retired' ? (
        <div className="template-editor__actions">
          <button
            className="button button--primary"
            disabled={pending}
            name="intent"
            type="submit"
            value="save"
          >
            Save draft
          </button>
          {canPublish ? (
            <button
              className="button button--secondary"
              disabled={pending}
              name="intent"
              type="submit"
              value="publish"
            >
              Publish saved draft
            </button>
          ) : null}
          {canPublish && template.latestPublishedVersion !== null ? (
            <button
              className="button button--secondary"
              disabled={pending}
              name="intent"
              type="submit"
              value="retire"
            >
              Retire template
            </button>
          ) : null}
        </div>
      ) : null}

      {canEdit && template.latestPublishedVersion !== null ? (
        <div className="template-clone-cue">
          <label>
            Clone published v{template.latestPublishedVersion} into URL key
            <input
              name="cloneSlug"
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              placeholder={`${template.slug}-copy`}
            />
          </label>
          <button
            className="button button--secondary"
            disabled={pending}
            name="intent"
            type="submit"
            value="clone"
          >
            Clone immutable version
          </button>
        </div>
      ) : null}
    </form>
  );
}
