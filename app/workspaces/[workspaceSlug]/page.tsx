import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import {
  evaluateWorkspacePermission,
  workspacePermissionsForRole,
  workspaceRoleLabel,
} from '@/domain/workspace-permissions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private workspace',
  robots: { index: false, follow: false },
};

type WorkspacePageProps = Readonly<{
  params: Promise<{ workspaceSlug: string }>;
}>;

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { workspaceSlug } = await params;
  const runtime = await openWorkspaceRuntime();
  if (runtime.state === 'anonymous') {
    redirect(`/auth/sign-in?returnTo=/workspaces/${workspaceSlug}`);
  }
  if (runtime.state !== 'authenticated') redirect('/workspaces');

  let membership;
  try {
    membership = await runtime.repository.findForUserBySlug(
      runtime.user.id,
      workspaceSlug,
    );
  } finally {
    await runtime.close();
  }

  if (membership === null) notFound();
  const permission = evaluateWorkspacePermission({
    action: 'workspace:view',
    requestedWorkspaceId: membership.id,
    membership: {
      workspaceId: membership.id,
      role: membership.role,
      status: membership.status,
    },
  });
  if (!permission.allowed) notFound();

  const permissions = workspacePermissionsForRole(membership.role);

  return (
    <div className="site-frame private-workspace-page">
      <GlobalHeader current="workspace" />
      <main className="private-workspace" id="main-content">
        <header className="private-workspace__header">
          <Link href="/workspaces">← Workspace index</Link>
          <span className="auth-cue">
            Active room / {workspaceRoleLabel(membership.role)}
          </span>
          <h1>{membership.name}</h1>
          <p>
            This is the private working copy. Every server operation will apply
            this membership and workspace scope before touching a record.
          </p>
        </header>

        <section
          className="workspace-cue-grid"
          aria-label="Workspace work areas"
        >
          <article>
            <span>01 / Templates</span>
            <h2>Start from a versioned playbook.</h2>
            <p>Draft, publish, retire, and clone immutable starting points.</p>
            <Link href={`/workspaces/${workspaceSlug}/templates`}>
              Open templates
            </Link>
          </article>
          <article>
            <span>02 / Projects</span>
            <h2>Open an implementation record.</h2>
            <p>Create a complete starting record from an immutable template.</p>
            <Link href={`/workspaces/${workspaceSlug}/projects`}>
              Open projects
            </Link>
          </article>
        </section>

        <section
          className="permission-register"
          aria-labelledby="permission-register-title"
        >
          <div>
            <span className="record-coordinate">ACCESS / ENFORCED</span>
            <h2 id="permission-register-title">Your server-side permissions</h2>
          </div>
          <ul>
            {permissions.map((permissionName) => (
              <li key={permissionName}>{permissionName.replace(':', ' / ')}</li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
