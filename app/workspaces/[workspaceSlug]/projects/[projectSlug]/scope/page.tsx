import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateWorkflowsRepository } from '@/db/repositories/private-workflows-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { ScopeWorkbench } from './scope-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private scope',
  robots: { index: false, follow: false },
};

export default async function PrivateScopePage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'scope:view');
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/scope`,
    );
  }
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const workflows = new PostgresPrivateWorkflowsRepository(runtime.database);
  let project;
  let scope;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    scope =
      project === null
        ? null
        : await workflows.loadScope(runtime.workspace.id, project.id);
  } finally {
    await runtime.close();
  }
  if (project === null || scope === null) notFound();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);

  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope" id="main-content">
        <header className="private-workflow-header">
          <Link href={`/workspaces/${workspaceSlug}/projects/${projectSlug}`}>
            ← {project.name}
          </Link>
          <h1>Publish the boundary, keep the history.</h1>
          <p>
            Draft scope remains editable with optimistic versions. Publication
            locks the record; the next change starts from a cloned successor.
          </p>
          <span className="auth-cue">Scope working copy / private</span>
        </header>
        <ScopeWorkbench
          canEdit={permissions.includes('scope:edit')}
          canPublish={permissions.includes('scope:publish')}
          projectSlug={projectSlug}
          scope={scope}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
