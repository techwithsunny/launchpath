import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresProjectTemplateRepository } from '@/db/repositories/project-template-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { TemplateEditor } from './template-editor';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Template editor',
  robots: { index: false, follow: false },
};

export default async function TemplatePage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; templateSlug: string }>;
}>) {
  const { workspaceSlug, templateSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'template:view');
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/templates/${templateSlug}`,
    );
  }
  if (runtime.state !== 'authenticated') notFound();

  const repository = new PostgresProjectTemplateRepository(runtime.database);
  let template;
  let versions;
  try {
    template = await repository.findBySlug(runtime.workspace.id, templateSlug);
    versions =
      template === null
        ? []
        : await repository.listVersions(runtime.workspace.id, template.id);
  } finally {
    await runtime.close();
  }
  if (template === null) notFound();

  const permissions = workspacePermissionsForRole(runtime.workspace.role);
  const canEdit = permissions.includes('template:edit');
  const canPublish = permissions.includes('template:publish');

  return (
    <div className="site-frame template-detail-page">
      <GlobalHeader current="workspace" />
      <main className="template-detail" id="main-content">
        <header className="template-detail__header">
          <Link href={`/workspaces/${workspaceSlug}/templates`}>
            ← Template register
          </Link>
          <span
            className={`template-status template-status--${template.status}`}
          >
            {template.status}
          </span>
          <h1>{template.name}</h1>
          <p>
            Working draft revision {template.version}. Save before publishing;
            each publication records a new immutable version.
          </p>
        </header>

        <section className="template-workbench" aria-label="Template workbench">
          <TemplateEditor
            canEdit={canEdit}
            canPublish={canPublish}
            template={template}
            workspaceSlug={workspaceSlug}
          />
        </section>

        <aside
          className="template-version-rail"
          aria-labelledby="version-history-title"
        >
          <div>
            <span className="record-coordinate">LOCKED COPIES</span>
            <h2 id="version-history-title">Published history</h2>
          </div>
          {versions.length === 0 ? (
            <p>No published version yet.</p>
          ) : (
            <ol>
              {versions.map((version) => (
                <li key={version.id}>
                  <strong>v{version.versionNumber}</strong>
                  <span>{version.publishedAt.slice(0, 10)}</span>
                  <small>
                    {version.content.workstreams.length} workstreams
                  </small>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
