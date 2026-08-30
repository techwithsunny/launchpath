import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateMappingRepository } from '@/db/repositories/private-mapping-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { MappingWorkbench } from './mapping-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Versioned data mappings',
  robots: { index: false, follow: false },
};

export default async function PrivateMappingsPage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'data:view');
  if (runtime.state === 'anonymous')
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/data/mappings`,
    );
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const mappings = new PostgresPrivateMappingRepository(runtime.database);
  let project;
  let workspace;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    workspace = project
      ? await mappings.load(runtime.workspace.id, project.id)
      : null;
  } finally {
    await runtime.close();
  }
  if (project === null || workspace === null) notFound();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);

  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project mapping-authoring" id="main-content">
        <header className="private-project__header">
          <Link
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data`}
          >
            ← Bounded data room
          </Link>
          <span className="auth-cue">Private project / Mapping laboratory</span>
          <h1>Version the contract before the run.</h1>
          <p>
            Define a target schema, pin one validated synthetic upload, and
            publish deterministic transformations with field-level lineage.
          </p>
        </header>
        <aside className="mapping-safety-note" aria-label="Workflow boundary">
          <strong>Publish here, validate next.</strong>
          <span>
            Published versions can create immutable validation and
            reconciliation evidence. Simulated import execution remains
            unavailable until WP-10.5.
          </span>
          <Link
            className="button button--quiet"
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`}
          >
            Open validation room
          </Link>
        </aside>
        <MappingWorkbench
          canEdit={permissions.includes('data:edit')}
          canPublish={permissions.includes('data:publish')}
          projectSlug={projectSlug}
          projectVersion={project.version}
          workspace={workspace}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
