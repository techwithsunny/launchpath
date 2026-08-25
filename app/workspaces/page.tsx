import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { resolveApplicationSession } from '@/adapters/auth/better-auth';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';

import { SessionControls } from './session-controls';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workspaces',
  robots: { index: false, follow: false },
};

export default async function WorkspacesPage() {
  const resolution = await resolveApplicationSession();

  if (resolution.state === 'anonymous') {
    redirect('/auth/sign-in?returnTo=/workspaces');
  }

  if (resolution.state !== 'authenticated') {
    return (
      <div className="site-frame workspace-entry-page">
        <GlobalHeader current="workspace" />
        <main className="workspace-entry" id="main-content">
          <span className="auth-cue">Private cue / unavailable</span>
          <h1>The working room is not connected.</h1>
          <p>
            {resolution.state === 'unconfigured'
              ? 'Authentication has not been configured in this environment.'
              : 'The authentication service could not confirm a session. Try again shortly.'}
          </p>
          <div className="button-row">
            <Link className="button button--primary" href="/auth/sign-in">
              Return to sign in
            </Link>
            <Link className="button button--secondary" href="/projects">
              Review public projects
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="site-frame workspace-entry-page">
      <GlobalHeader current="workspace" />
      <main className="workspace-entry" id="main-content">
        <span className="auth-cue">Private cue / authenticated</span>
        <h1>Welcome, {resolution.session.principal.displayName}.</h1>
        <p>
          Your session is verified. Workspace membership and role permissions
          arrive in the next packet before any private record can be opened.
        </p>
        <div className="workspace-entry__status" role="status">
          <span aria-hidden="true">✓</span>
          <div>
            <strong>Identity confirmed</strong>
            <small>Provider details remain outside domain policy.</small>
          </div>
        </div>
        <SessionControls />
      </main>
      <SiteFooter />
    </div>
  );
}
