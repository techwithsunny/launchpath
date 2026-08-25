import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresProjectTemplateRepository } from '@/db/repositories/project-template-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { TemplateCreateForm } from './template-create-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Project templates',
  robots: { index: false, follow: false },
};

export default async function TemplatesPage({
  params,
}: Readonly<{ params: Promise<{ workspaceSlug: string }> }>) {
  const { workspaceSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'template:view');
  if (runtime.state === 'anonymous') {
    redirect(`/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/templates`);
  }
  if (runtime.state !== 'authenticated') notFound();

  const repository = new PostgresProjectTemplateRepository(runtime.database);
  let templates;
  try {
    templates = await repository.list(runtime.workspace.id);
  } finally {
    await runtime.close();
  }
  const canCreate = workspacePermissionsForRole(
    runtime.workspace.role,
  ).includes('template:create');

  return (
    <div className="site-frame template-index-page">
      <GlobalHeader current="workspace" />
      <main className="template-index" id="main-content">
        <header className="template-index__header">
          <Link href={`/workspaces/${workspaceSlug}`}>
            ← {runtime.workspace.name}
          </Link>
          <span className="auth-cue">Playbook register / private</span>
          <h1>Version the starting line.</h1>
          <p>
            Draft freely. Publishing creates an immutable snapshot that a
            project can cite exactly; later edits never rewrite that evidence.
          </p>
        </header>

        <section
          className="template-register"
          aria-labelledby="template-register-title"
        >
          <div className="template-register__title">
            <span className="record-coordinate">TEMPLATES / 01</span>
            <h2 id="template-register-title">Workspace playbooks</h2>
          </div>
          {templates.length === 0 ? (
            <p className="template-register__empty">No template drafts yet.</p>
          ) : (
            <ol>
              {templates.map((template, index) => (
                <li key={template.id}>
                  <span>{(index + 1).toString().padStart(2, '0')}</span>
                  <div>
                    <h3>{template.name}</h3>
                    <p>{template.description || 'No purpose note yet.'}</p>
                  </div>
                  <span
                    className={`template-status template-status--${template.status}`}
                  >
                    {template.status}
                    {template.latestPublishedVersion === null
                      ? ''
                      : ` / v${template.latestPublishedVersion}`}
                  </span>
                  <Link
                    href={`/workspaces/${workspaceSlug}/templates/${template.slug}`}
                  >
                    Inspect
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {canCreate ? (
          <section
            className="template-maker"
            aria-labelledby="template-maker-title"
          >
            <span className="record-coordinate">DRAFT / 02</span>
            <h2 id="template-maker-title">Write a new playbook.</h2>
            <TemplateCreateForm workspaceSlug={workspaceSlug} />
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
