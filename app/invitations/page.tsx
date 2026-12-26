import type { Metadata } from 'next';

import { resolveApplicationSession } from '@/adapters/auth/better-auth';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';

import { InvitationDoor } from './invitation-door';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Invitation',
  robots: { index: false, follow: false },
};

export default async function InvitationPage() {
  const { state } = await resolveApplicationSession();
  return (
    <div className="site-frame workspace-entry-page">
      <GlobalHeader current="workspace" />
      <main className="workspace-entry" id="main-content">
        <h1>Join a workspace.</h1>
        {state === 'authenticated' || state === 'anonymous' ? (
          <InvitationDoor signedIn={state === 'authenticated'} />
        ) : (
          <p>Private workspaces are switched off on this site.</p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
