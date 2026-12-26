import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { workspaceRoleLabel } from '@/domain/workspace-permissions';

import { SessionControls } from './session-controls';
import { WorkspaceCreateForm } from './workspace-create-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workspaces',
  robots: { index: false, follow: false },
};

export default async function WorkspacesPage() {
  const runtime = await openWorkspaceRuntime('workspace.index');
  if (runtime.state === 'anonymous') {
    redirect('/auth/sign-in?returnTo=/workspaces');
  }

  if (runtime.state !== 'authenticated') {
    return (
      <div className="site-frame workspace-entry-page">
        <GlobalHeader current="workspace" />
        <main className="workspace-entry" id="main-content">
          <span className="auth-cue">Private cue / unavailable</span>
          <h1>The working room is not connected.</h1>
          <p>
            {runtime.state === 'unconfigured'
              ? 'Authentication has not been configured in this environment.'
              : 'The private workspace service could not confirm access. Try again shortly.'}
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

  let memberships;
  try {
    memberships = await runtime.repository.listForUser(runtime.user.id);
  } finally {
    await runtime.close();
  }

  return (
    <div className="site-frame workspace-index-page">
      <GlobalHeader current="workspace" />
      <main className="workspace-index" id="main-content">
        <header className="workspace-index__masthead">
          <span className="auth-cue">Private cue / workspace index</span>
          <h1>Your implementation rooms.</h1>
          <p>
            Membership is checked on every request. Open an active working copy
            or create a fictional practice room.
          </p>
          <div className="workspace-index__identity">
            <span>{runtime.user.displayName}</span>
            <Link href="/account">Your account</Link>
            <SessionControls />
          </div>
        </header>

        <section
          className="workspace-register"
          aria-labelledby="workspace-register-title"
        >
          <div className="workspace-register__heading">
            <div>
              <span className="record-coordinate">REGISTER / 01</span>
              <h2 id="workspace-register-title">Membership register</h2>
            </div>
            <strong>{memberships.length.toString().padStart(2, '0')}</strong>
          </div>
          {memberships.length === 0 ? (
            <div className="workspace-empty">
              <h3>No rooms assigned yet.</h3>
              <p>
                Create the first workspace. You become its owner; no other
                account receives access automatically.
              </p>
            </div>
          ) : (
            <ol className="workspace-list">
              {memberships.map((membership, index) => (
                <li key={membership.id}>
                  <span className="workspace-list__number">
                    {(index + 1).toString().padStart(2, '0')}
                  </span>
                  <div>
                    <h3>{membership.name}</h3>
                    <span>{workspaceRoleLabel(membership.role)}</span>
                  </div>
                  <span
                    className={`workspace-list__status workspace-list__status--${membership.status}`}
                  >
                    {membership.status}
                  </span>
                  {membership.status === 'active' ? (
                    <Link href={`/workspaces/${membership.slug}`}>
                      Open room
                    </Link>
                  ) : (
                    <span>Access paused</span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section
          className="workspace-create"
          aria-labelledby="workspace-create-title"
        >
          <span className="record-coordinate">NEW ROOM / 02</span>
          <h2 id="workspace-create-title">Set the safety rails first.</h2>
          <p>
            Workspace creation, owner membership, and the access event are
            committed as one operation.
          </p>
          <WorkspaceCreateForm />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
