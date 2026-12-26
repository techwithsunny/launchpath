import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { RoomStatus } from '@/components/workflow-form';
import { Settings } from '@/components/workspace/settings';
import { loadWorkspaceSettings } from '@/db/workspaces/access';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workspace settings',
  robots: { index: false, follow: false },
};

export default async function WorkspaceSettingsPage({
  params,
}: Readonly<{ params: Promise<{ workspaceSlug: string }> }>) {
  const { workspaceSlug } = await params;
  const runtime = await openAuthorizedWorkspace(
    workspaceSlug,
    'workspace:manage-members',
  );
  if (runtime.state === 'anonymous')
    redirect(`/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/settings`);
  if (runtime.state !== 'authenticated') notFound();
  let settings;
  try {
    settings = await loadWorkspaceSettings(
      runtime.database,
      runtime.workspace.id,
      new Date(),
    );
  } finally {
    await runtime.close();
  }
  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope private-assurance" id="main-content">
        <header className="private-workflow-header">
          <Link href={`/workspaces/${workspaceSlug}`}>
            ← {settings.workspace.name}
          </Link>
          <h1>Workspace settings</h1>
          <p>Who can get in, what they can do, and what changed.</p>
        </header>
        <RoomStatus>
          <Settings
            settings={settings}
            userId={runtime.user.id}
            workspaceSlug={workspaceSlug}
          />
        </RoomStatus>
      </main>
      <SiteFooter />
    </div>
  );
}
