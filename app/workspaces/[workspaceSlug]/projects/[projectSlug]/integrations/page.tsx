import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateIntegrationReadinessRepository } from '@/db/repositories/private-integration-readiness-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';
import { decodePrivateIntegrationHistoryCursor } from '@/modules/integrations/private-readiness-repository';

import { IntegrationWorkbench } from './integration-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private integration readiness',
  robots: { index: false, follow: false },
};

export default async function PrivateIntegrationsPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
  searchParams: Promise<{ before?: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const { before } = await searchParams;
  const historyCursor = decodePrivateIntegrationHistoryCursor(before);
  if (before !== undefined && historyCursor === null) notFound();
  const runtime = await openAuthorizedWorkspace(
    workspaceSlug,
    'integration:view',
  );
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/integrations`,
    );
  }
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const integrations = new PostgresPrivateIntegrationReadinessRepository(
    runtime.database,
  );
  let project;
  let workspace;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    workspace = project
      ? await integrations.load(runtime.workspace.id, project.id, historyCursor)
      : null;
  } finally {
    await runtime.close();
  }
  if (project === null || workspace === null) notFound();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);
  const ready = workspace.integrations.filter(
    ({ readiness }) => readiness.status === 'ready',
  ).length;

  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project private-integrations" id="main-content">
        <header className="private-project__header">
          <Link href={`/workspaces/${workspaceSlug}/projects/${projectSlug}`}>
            ← Private project
          </Link>
          <span className="auth-cue">
            Private project / Integration evidence room
          </span>
          <h1>Prove the contract without touching the customer.</h1>
          <p>
            Maintain every readiness field, run versioned synthetic fixtures,
            and preserve the exact evidence behind each state.
          </p>
          <dl>
            <div>
              <dt>Inventory</dt>
              <dd>{workspace.integrations.length}</dd>
            </div>
            <div>
              <dt>Ready</dt>
              <dd>{ready}</dd>
            </div>
            <div>
              <dt>Blocked</dt>
              <dd>{workspace.integrations.length - ready}</dd>
            </div>
          </dl>
        </header>
        <aside
          className="integration-safety-note"
          aria-label="Integration safety boundary"
        >
          <strong>Metadata and deterministic fixtures only.</strong>
          <span>
            No credentials are stored, no endpoint is called, and every fixture
            uses visibly fictional contract data.
          </span>
        </aside>
        <IntegrationWorkbench
          canEdit={permissions.includes('integration:edit')}
          canRun={permissions.includes('integration:run')}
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
