'use client';

import { useState, type ComponentProps } from 'react';

import {
  readNoticesAction,
  settingsAction,
  type SettingsState,
} from '@/app/workspaces/[workspaceSlug]/settings/actions';
import { WorkflowForm } from '@/components/workflow-form';
import type { AccessAction } from '@/db/workspaces/access';

function InvitationLink({ token }: Readonly<{ token: string }>) {
  const [copied, setCopied] = useState(false);
  // The part after # is never sent to a server, so it stays out of its logs.
  const link = `${window.location.origin}/invitations#${token}`;
  return (
    <div className="invitation-link">
      <label>
        <span>Invitation link</span>
        <input
          onFocus={(event) => event.currentTarget.select()}
          readOnly
          value={link}
        />
      </label>
      <button
        className="button button--secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
        type="button"
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}

export function SettingsForm({
  workspaceSlug,
  intent,
  hidden,
  ...form
}: Omit<ComponentProps<typeof WorkflowForm<SettingsState>>, 'send' | 'after'> &
  Readonly<{ workspaceSlug: string; intent: AccessAction }>) {
  return (
    <WorkflowForm
      {...form}
      after={({ token }) =>
        token ? <InvitationLink key={token} token={token} /> : null
      }
      hidden={{ ...hidden, workspaceSlug, intent }}
      send={settingsAction}
    />
  );
}

export function ReadNoticesForm({
  workspaceSlug,
  shown,
}: Readonly<{ workspaceSlug: string; shown: readonly string[] }>) {
  return (
    <WorkflowForm
      hidden={{ workspaceSlug, shown: shown.join(' ') }}
      send={readNoticesAction}
      submit="Mark these as read"
    />
  );
}
