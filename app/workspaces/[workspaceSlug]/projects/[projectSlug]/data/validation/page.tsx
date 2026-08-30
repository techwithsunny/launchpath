import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateValidationRepository } from '@/db/repositories/private-validation-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';
import { privateValidationLimitsForCsv } from '@/domain/private-validation';
import { decodePrivateValidationHistoryCursor } from '@/modules/data-migration/private-validation-repository';

import { ValidationWorkbench } from './validation-workbench';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Validation and reconciliation',
  robots: { index: false, follow: false },
};

export default async function PrivateValidationPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
  searchParams: Promise<{ before?: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const { before } = await searchParams;
  const historyCursor = decodePrivateValidationHistoryCursor(before);
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'data:view');
  if (runtime.state === 'anonymous')
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`,
    );
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const repository = new PostgresPrivateValidationRepository(runtime.database);
  let project;
  let workspace;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    workspace = project
      ? await repository.load(runtime.workspace.id, project.id, historyCursor)
      : null;
  } finally {
    await runtime.close();
  }
  if (project === null || workspace === null) notFound();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);
  const storageConfiguration = readS3PrivateUploadConfiguration();
  const configuredLimits = storageConfiguration
    ? privateValidationLimitsForCsv(storageConfiguration.csvLimits)
    : null;
  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project validation-room" id="main-content">
        <header className="private-project__header">
          <Link
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/mappings`}
          >
            ← Versioned mappings
          </Link>
          <span className="auth-cue">
            Private project / Validation evidence
          </span>
          <h1>Reconcile every row before approval.</h1>
          <p>
            Run the pinned validator contract, preserve each result, and decide
            only the exact balanced simulated preview.
          </p>
        </header>
        <aside className="mapping-safety-note" aria-label="Simulation boundary">
          <strong>Approval is evidence, not execution.</strong>
          <span>
            Approval marks this exact evidence eligible for the controlled
            simulated-import lifecycle. This page never writes to a customer
            system.
          </span>
          <Link
            className="button button--quiet"
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/lifecycle`}
          >
            Open simulated import
          </Link>
        </aside>
        <ValidationWorkbench
          canApprove={permissions.includes('data:publish')}
          canRun={permissions.includes('data:edit')}
          configuredLimits={configuredLimits}
          projectSlug={projectSlug}
          workspace={workspace}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
