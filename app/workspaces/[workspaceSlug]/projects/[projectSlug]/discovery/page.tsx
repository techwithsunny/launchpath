import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateWorkflowsRepository } from '@/db/repositories/private-workflows-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { DiscoveryWorkbench } from './discovery-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private discovery',
  robots: { index: false, follow: false },
};

export default async function PrivateDiscoveryPage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(
    workspaceSlug,
    'discovery:view',
  );
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/discovery`,
    );
  }
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const workflows = new PostgresPrivateWorkflowsRepository(runtime.database);
  let project;
  let discovery;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    discovery =
      project === null
        ? null
        : await workflows.loadDiscovery(runtime.workspace.id, project.id);
  } finally {
    await runtime.close();
  }
  if (project === null || discovery === null) notFound();
  const canEdit = workspacePermissionsForRole(runtime.workspace.role).includes(
    'discovery:edit',
  );

  return (
    <div className="site-frame private-discovery-page">
      <GlobalHeader current="workspace" />
      <main className="private-discovery" id="main-content">
        <header className="private-workflow-header">
          <Link href={`/workspaces/${workspaceSlug}/projects/${projectSlug}`}>
            ← {project.name}
          </Link>
          <h1>Answers become evidence.</h1>
          <p>
            Draft, submit, clarify, confirm, and revise without losing the
            source chain. Confirmed answers can become traced requirements.
          </p>
          <span className="auth-cue">Discovery working copy / private</span>
        </header>
        <DiscoveryWorkbench
          canEdit={canEdit}
          projectSlug={projectSlug}
          questions={discovery.questions}
          requirements={discovery.requirements}
          stakeholders={discovery.stakeholders}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
