import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { workspacePermissionsForRole } from '@/domain/workspace-permissions';

import { ProjectCreateForm } from './project-create-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private projects',
  robots: { index: false, follow: false },
};

export default async function PrivateProjectsPage({
  params,
}: Readonly<{ params: Promise<{ workspaceSlug: string }> }>) {
  const { workspaceSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'project:view');
  if (runtime.state === 'anonymous') {
    redirect(`/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects`);
  }
  if (runtime.state !== 'authenticated') notFound();

  const repository = new PostgresPrivateProjectRepository(runtime.database);
  let projects;
  let templates;
  try {
    [projects, templates] = await Promise.all([
      repository.list(runtime.workspace.id),
      repository.listPublishedTemplates(runtime.workspace.id),
    ]);
  } finally {
    await runtime.close();
  }
  const canCreate = workspacePermissionsForRole(
    runtime.workspace.role,
  ).includes('project:create');

  return (
    <div className="site-frame private-project-index-page">
      <GlobalHeader current="workspace" />
      <main className="private-project-index" id="main-content">
        <header className="private-project-index__header">
          <Link href={`/workspaces/${workspaceSlug}`}>
            ← {runtime.workspace.name}
          </Link>
          <span className="auth-cue">Implementation register / private</span>
          <h1>Turn the playbook into work.</h1>
          <p>
            Every project cites one immutable template version and arrives with
            its discovery and initial scope records already connected.
          </p>
        </header>

        <section
          className="private-project-register"
          aria-labelledby="private-project-register-title"
        >
          <div>
            <span className="record-coordinate">PROJECTS / 01</span>
            <h2 id="private-project-register-title">Implementation register</h2>
          </div>
          {projects.length === 0 ? (
            <p>No private projects yet.</p>
          ) : (
            <ol>
              {projects.map((project, index) => (
                <li key={project.id}>
                  <span>{(index + 1).toString().padStart(2, '0')}</span>
                  <div>
                    <h3>{project.name}</h3>
                    <p>{project.customerName}</p>
                  </div>
                  <span className="private-project-register__phase">
                    {project.phase}
                  </span>
                  <Link
                    href={`/workspaces/${workspaceSlug}/projects/${project.slug}`}
                  >
                    Open record
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {canCreate ? (
          <section
            className="project-maker"
            aria-labelledby="project-maker-title"
          >
            <span className="record-coordinate">PROJECT BRIEF / 02</span>
            <h2 id="project-maker-title">Create the whole starting record.</h2>
            {templates.length === 0 ? (
              <p>
                Publish a template before creating a project.{' '}
                <Link href={`/workspaces/${workspaceSlug}/templates`}>
                  Open templates
                </Link>
                .
              </p>
            ) : null}
            <ProjectCreateForm
              templates={templates}
              workspaceSlug={workspaceSlug}
            />
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
