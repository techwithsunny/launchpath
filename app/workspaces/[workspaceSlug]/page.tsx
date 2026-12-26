import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { dayOf, Section } from '@/components/assurance/parts';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { RoomStatus } from '@/components/workflow-form';
import { ReadNoticesForm } from '@/components/workspace/settings-forms';
import { loadNotices, NOTICE_LIMIT } from '@/db/workspaces/notices';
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
  const runtime = await openWorkspaceRuntime('workspace.home');
  if (runtime.state === 'anonymous') {
    redirect(`/auth/sign-in?returnTo=/workspaces/${workspaceSlug}`);
  }
  if (runtime.state !== 'authenticated') redirect('/workspaces');

  let membership;
  let notices;
  try {
    membership = await runtime.repository.findForUserBySlug(
      runtime.user.id,
      workspaceSlug,
    );
    if (membership)
      notices = await loadNotices(runtime.database, {
        workspaceId: membership.id,
        userId: runtime.user.id,
      });
  } finally {
    await runtime.close();
  }

  if (membership === null || notices === undefined) notFound();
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
  const unread = notices.filter((notice) => notice.unread).length;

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
          {permissions.includes('workspace:manage-members') ? (
            <article>
              <span>03 / Settings</span>
              <h2>Decide who gets in.</h2>
              <p>Invite people, change roles, and see every access change.</p>
              <Link href={`/workspaces/${workspaceSlug}/settings`}>
                Open settings
              </Link>
            </article>
          ) : null}
        </section>

        <RoomStatus>
          <Section
            intro="Only you see these. They are kept for 90 days."
            title={
              unread > 0
                ? `Notices, ${unread}${unread === NOTICE_LIMIT ? ' or more' : ''} unread`
                : 'Notices'
            }
          >
            {notices.length === 0 ? <p>Nothing yet.</p> : null}
            <ul className="assurance-list">
              {notices.map((notice) => (
                <li key={notice.id}>
                  {notice.unread ? <strong>New. </strong> : null}
                  {notice.path ? (
                    <Link
                      href={`/workspaces/${workspaceSlug}/projects/${notice.path}`}
                    >
                      {notice.text}
                    </Link>
                  ) : (
                    notice.text
                  )}{' '}
                  <small>{dayOf(notice.at)}</small>
                </li>
              ))}
            </ul>
            {unread > 0 ? (
              <ReadNoticesForm
                shown={notices
                  .filter((notice) => notice.unread)
                  .map(({ id }) => id)}
                workspaceSlug={workspaceSlug}
              />
            ) : null}
          </Section>
        </RoomStatus>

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
