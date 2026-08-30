import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateImportExportRepository } from '@/db/repositories/private-import-export-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { ImportExportWorkbench } from './import-export-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Simulated import and interim exports',
  robots: { index: false, follow: false },
};

export default async function ImportExportLifecyclePage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'data:view');
  if (runtime.state === 'anonymous')
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/data/lifecycle`,
    );
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const repository = new PostgresPrivateImportExportRepository(
    runtime.database,
  );
  let project;
  let workspace;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    workspace = project
      ? await repository.load(runtime.workspace.id, project.id, new Date())
      : null;
  } finally {
    await runtime.close();
  }
  if (project === null || workspace === null) notFound();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);
  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project import-export-room" id="main-content">
        <header className="private-project__header">
          <Link
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`}
          >
            ← Validation evidence
          </Link>
          <span className="auth-cue">
            Private project / Controlled lifecycle
          </span>
          <h1>Prove the import. Bound the evidence.</h1>
          <p>
            Consume an exact approval in simulation, then generate short-lived,
            allowlisted evidence without exposing raw rows or customer systems.
          </p>
        </header>
        <aside className="mapping-safety-note" aria-label="Lifecycle boundary">
          <strong>Non-production and fictional by design.</strong>
          <span>
            No credentials, live calls, uploaded row content, or full handover
            material enter this lifecycle.
          </span>
        </aside>
        <ImportExportWorkbench
          canDelete={permissions.includes('data:delete')}
          canExport={permissions.includes('data:edit')}
          canSimulate={permissions.includes('data:publish')}
          projectSlug={projectSlug}
          workspace={workspace}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
