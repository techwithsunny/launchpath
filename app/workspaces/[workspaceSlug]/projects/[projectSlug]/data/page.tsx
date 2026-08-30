import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateUploadRepository } from '@/db/repositories/private-upload-repository';
import { DEFAULT_PRIVATE_CSV_LIMITS } from '@/domain/private-csv-upload';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { PrivateUploadManager } from './private-upload-manager';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private data intake',
  robots: { index: false, follow: false },
};

export default async function PrivateDataPage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'data:view');
  if (runtime.state === 'anonymous')
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}/data`,
    );
  if (runtime.state !== 'authenticated') notFound();
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const uploads = new PostgresPrivateUploadRepository(runtime.database);
  let project;
  let records;
  try {
    project = await projects.findBySlug(runtime.workspace.id, projectSlug);
    records = project
      ? await uploads.list(runtime.workspace.id, project.id)
      : null;
  } finally {
    await runtime.close();
  }
  if (project === null || records === null) notFound();
  const configuration = readS3PrivateUploadConfiguration();
  const permissions = workspacePermissionsForRole(runtime.workspace.role);

  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project" id="main-content">
        <header className="private-project__header">
          <Link href={`/workspaces/${workspaceSlug}/projects/${projectSlug}`}>
            ← {project.name}
          </Link>
          <span className="auth-cue">Private project / Data intake</span>
          <h1>Bounded data room</h1>
          <p>
            Stage synthetic CSV evidence without turning LaunchPath into a file
            archive.
          </p>
        </header>
        <aside className="data-next-step" aria-label="Data workflow next step">
          <div>
            <span>Next evidence gate</span>
            <strong>Map an active upload to a published target schema.</strong>
          </div>
          <Link
            className="button button--quiet"
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/mappings`}
          >
            Open mapping laboratory
          </Link>
          <Link
            className="button button--quiet"
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/validation`}
          >
            Review validation evidence
          </Link>
          <Link
            className="button button--quiet"
            href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data/lifecycle`}
          >
            Open import &amp; export lifecycle
          </Link>
        </aside>
        <PrivateUploadManager
          intakeState={
            configuration === null
              ? 'unconfigured'
              : configuration.controlEvidenceId === undefined
                ? 'controls-unverified'
                : 'ready'
          }
          canDelete={permissions.includes('data:delete')}
          canUpload={permissions.includes('data:upload')}
          limits={configuration?.csvLimits ?? DEFAULT_PRIVATE_CSV_LIMITS}
          projectSlug={projectSlug}
          projectVersion={project.version}
          uploads={records.map((upload) => ({
            id: upload.id,
            safeFilename: upload.safeFilename,
            byteSize: upload.byteSize,
            rowCount: upload.rowCount,
            columnCount: upload.columnCount,
            checksum: upload.checksum,
            expiresAt: upload.expiresAt.toISOString(),
            status: upload.status,
            lifecycleOutcome: upload.lifecycleOutcome,
            version: upload.version,
          }))}
          workspaceSlug={workspaceSlug}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
