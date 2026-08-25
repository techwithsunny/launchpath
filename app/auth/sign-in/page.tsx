import type { Metadata } from 'next';
import Link from 'next/link';

import { readAuthConfiguration } from '@/adapters/auth/configuration';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { safeReturnPath } from '@/domain/authentication';

import { AuthForm } from './auth-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Enter a private LaunchPath implementation workspace.',
  robots: { index: false, follow: false },
};

type SignInPageProps = Readonly<{
  searchParams: Promise<{ returnTo?: string }>;
}>;

export default async function SignInPage({ searchParams }: SignInPageProps) {
  let enabled = false;
  let configurationInvalid = false;

  try {
    enabled = readAuthConfiguration() !== null;
  } catch {
    configurationInvalid = true;
  }

  const query = await searchParams;
  const returnTo = safeReturnPath(query.returnTo);

  return (
    <div className="site-frame auth-page">
      <GlobalHeader current="workspace" />
      <main className="auth-stage" id="main-content">
        <section className="auth-stage__direction" aria-labelledby="auth-title">
          <span className="auth-cue" aria-hidden="true">
            Private cue / member entry
          </span>
          <h1 id="auth-title">Open the working copy.</h1>
          <p>
            Sign in to create and edit private implementation work. The public
            portfolio stays available without an account.
          </p>
          <dl className="auth-assurance">
            <div>
              <dt>Public projects</dt>
              <dd>Fictional and read-only</dd>
            </div>
            <div>
              <dt>Private workspaces</dt>
              <dd>Membership checked on every request</dd>
            </div>
            <div>
              <dt>Decisions</dt>
              <dd>Rules and audit evidence stay deterministic</dd>
            </div>
          </dl>
        </section>

        <section className="auth-stage__record" aria-label="Account access">
          <div className="record-coordinate">ACCESS / 01</div>
          <h2>
            {enabled
              ? 'Your workspace call sheet'
              : 'Workspace entry is paused'}
          </h2>
          <p>
            {enabled
              ? 'Use the account attached to this deployment. Passwords and provider sessions never enter LaunchPath domain records.'
              : 'This environment is missing its authentication connection. Public review routes continue to work normally.'}
          </p>
          {configurationInvalid ? (
            <p className="form-message form-message--error" role="alert">
              The authentication connection is incomplete. An operator must
              verify both required environment variables.
            </p>
          ) : null}
          <AuthForm enabled={enabled} returnTo={returnTo} />
          <p className="auth-public-exit">
            Just reviewing?{' '}
            <Link href="/projects">Open the public project index</Link>.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
