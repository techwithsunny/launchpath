import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { countOtherSessions } from '@/adapters/auth/better-auth';
import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { RoomStatus } from '@/components/workflow-form';

import { AccountForms } from './account-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your account',
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const runtime = await openWorkspaceRuntime('account.page');
  if (runtime.state === 'anonymous')
    redirect('/auth/sign-in?returnTo=/account');
  // The workspace index explains why private accounts are not available.
  if (runtime.state !== 'authenticated') redirect('/workspaces');
  let otherSessions;
  try {
    otherSessions = await countOtherSessions(
      runtime.database,
      runtime.session,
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
          <Link href="/workspaces">← Workspace index</Link>
          <h1>Your account</h1>
          <p>You sign in as {runtime.session.principal.email}.</p>
        </header>
        <RoomStatus>
          <AccountForms
            name={runtime.user.displayName}
            otherSessions={otherSessions}
          />
        </RoomStatus>
      </main>
      <SiteFooter />
    </div>
  );
}
