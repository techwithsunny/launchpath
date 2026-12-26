import { notFound } from 'next/navigation';

import { RoomStatus } from '@/components/workflow-form';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { Settings } from '@/components/workspace/settings';
import type { WorkspaceSettings } from '@/db/workspaces/access';

export const dynamic = 'force-dynamic';

const at = new Date('2026-12-26T09:00:00.000Z');
const settings: WorkspaceSettings = {
  workspace: { name: 'Fictional Works', version: 1 },
  members: [
    {
      id: 'membership_owner',
      userId: 'owner',
      name: 'Fictional Owner',
      role: 'owner',
      status: 'active',
      version: 1,
      joinedAt: at,
    },
    {
      id: 'membership_viewer',
      userId: 'viewer',
      name: 'Fictional Viewer',
      role: 'viewer',
      status: 'suspended',
      version: 2,
      joinedAt: at,
    },
  ],
  invitations: [
    {
      id: 'invitation_open',
      role: 'contributor',
      createdAt: at,
      expiresAt: at,
    },
  ],
  log: [
    {
      id: 'event_one',
      action: 'member.suspend',
      at,
      summary: null,
      actor: 'Fictional Owner',
      subject: 'Fictional Viewer',
    },
  ],
  projectCount: 1,
  filesAwaitingRemoval: 0,
};

/** Renders the real settings page from made-up records, without a database. */
export default function WorkspaceSettingsTestSupportPage() {
  if (process.env.LAUNCHPATH_E2E_FIXTURES !== 'enabled') notFound();
  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope private-assurance" id="main-content">
        <header className="private-workflow-header">
          <h1>Workspace settings</h1>
        </header>
        <RoomStatus>
          <Settings
            settings={settings}
            userId="owner"
            workspaceSlug="fictional"
          />
        </RoomStatus>
      </main>
      <SiteFooter />
    </div>
  );
}
