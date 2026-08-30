import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Private implementation project',
  robots: { index: false, follow: false },
};

export default async function PrivateProjectPage({
  params,
}: Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}>) {
  const { workspaceSlug, projectSlug } = await params;
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'project:view');
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${workspaceSlug}/projects/${projectSlug}`,
    );
  }
  if (runtime.state !== 'authenticated') notFound();

  const repository = new PostgresPrivateProjectRepository(runtime.database);
  let project;
  try {
    project = await repository.findBySlug(runtime.workspace.id, projectSlug);
  } finally {
    await runtime.close();
  }
  if (project === null) notFound();

  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project" id="main-content">
        <header className="private-project__header">
          <Link href={`/workspaces/${workspaceSlug}/projects`}>
            ← Project register
          </Link>
          <span className="auth-cue">Private project / {project.phase}</span>
          <h1>{project.name}</h1>
          <p>{project.objective}</p>
          <dl>
            <div>
              <dt>Fictional customer</dt>
              <dd>{project.customerName}</dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd>{project.targetGoLiveDate ?? 'Not scheduled'}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>
                {project.templateName} / v{project.templateVersion}
              </dd>
            </div>
          </dl>
        </header>

        <section
          className="project-origin-strip"
          aria-label="Created project records"
        >
          <div>
            <strong>{project.workstreamCount}</strong>
            <span>workstreams</span>
          </div>
          <div>
            <strong>{project.questionCount}</strong>
            <span>discovery prompts</span>
          </div>
          <div>
            <strong>{project.scopeItemCount}</strong>
            <span>initial scope items</span>
          </div>
        </section>

        <section
          className="private-project-cues"
          aria-label="Project work areas"
        >
          <article>
            <span>01 / Discovery</span>
            <h2>Answer, clarify, confirm.</h2>
            <p>
              Maintain response history and trace requirements to confirmed
              evidence.
            </p>
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/discovery`}
            >
              Open discovery
            </Link>
          </article>
          <article>
            <span>02 / Scope</span>
            <h2>Shape and publish the baseline.</h2>
            <p>
              Edit a draft, publish it immutably, then open the next version.
            </p>
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/scope`}
            >
              Open scope
            </Link>
          </article>
          <article>
            <span>03 / Data intake</span>
            <h2>Stage a bounded synthetic CSV.</h2>
            <p>
              Declare authority, validate strict limits, and retain private
              content only for its configured window.
            </p>
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/data`}
            >
              Open data room
            </Link>
          </article>
          <article>
            <span>04 / Integrations</span>
            <h2>Prove contracts with synthetic fixtures.</h2>
            <p>
              Maintain the full readiness checklist and preserve immutable mock
              evidence without storing credentials or calling a live endpoint.
            </p>
            <Link
              href={`/workspaces/${workspaceSlug}/projects/${projectSlug}/integrations`}
            >
              Open integration room
            </Link>
          </article>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
