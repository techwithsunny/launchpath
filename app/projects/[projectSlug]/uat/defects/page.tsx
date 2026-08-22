import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildDefectWorkspace } from '@/modules/uat/defect-workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics defect workbench',
  description:
    'Evidence-led defects, immutable retests, and known-issue exceptions.',
};
export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function DefectsPage({
  params,
}: PageProps<'/projects/[projectSlug]/uat/defects'>) {
  const { projectSlug } = await params;
  const workspace = buildDefectWorkspace(projectSlug);
  if (!workspace) notFound();
  const retests = workspace.defects.flatMap(({ retests }) => retests);
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation
          availableItems={[
            'overview',
            'discovery',
            'scope-decisions',
            'data-migration',
            'integrations',
            'uat',
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="uat"
        />
        <article className="project-page defect-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/uat`}>
                UAT suite and coverage
              </Link>
              <span>Defect and retest workbench</span>
              <h1>A fix is not closed until evidence says so.</h1>
              <p>
                Severity, ownership, fix target, resolution, immutable retests,
                and explicit exceptions keep go-live risk legible.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Defects</dt>
                <dd>{workspace.defects.length}</dd>
              </div>
              <div>
                <dt>Retest events</dt>
                <dd>{retests.length}</dd>
              </div>
              <div>
                <dt>S1 gate</dt>
                <dd>
                  <StatusBadge tone="ready">Clear</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>
          <section className="data-section" aria-labelledby="defect-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="defect-title">Defect register</h2>
                <p>
                  An open S1 is a hard readiness gate. Closed defects retain
                  every failed and passing retest event.
                </p>
              </div>
              <StatusBadge tone={workspace.gate.blocked ? 'blocked' : 'ready'}>
                {workspace.gate.blocked ? 'S1 blocked' : 'No open S1'}
              </StatusBadge>
            </header>
            <ol className="defect-ledger">
              {workspace.defects.map((defect) => (
                <li key={defect.id}>
                  <article>
                    <header>
                      <div>
                        <span>
                          {defect.severity} ·{' '}
                          {defect.state.replaceAll('-', ' ')}
                        </span>
                        <h3>{defect.title}</h3>
                      </div>
                      <StatusBadge
                        tone={defect.state === 'closed' ? 'ready' : 'decision'}
                      >
                        {defect.state === 'closed'
                          ? 'Retest passed'
                          : 'Exception approved'}
                      </StatusBadge>
                    </header>
                    <dl>
                      <div>
                        <dt>Owner</dt>
                        <dd>{defect.owner}</dd>
                      </div>
                      <div>
                        <dt>Fix target</dt>
                        <dd>{defect.fixTarget}</dd>
                      </div>
                      <div>
                        <dt>Evidence</dt>
                        <dd>{defect.evidence}</dd>
                      </div>
                      <div>
                        <dt>Resolution</dt>
                        <dd>{defect.resolution ?? defect.exception?.reason}</dd>
                      </div>
                    </dl>
                    {defect.retests.length > 0 ? (
                      <ol className="retest-ledger">
                        {defect.retests.map((retest) => (
                          <li key={retest.id}>
                            <strong>{retest.outcome}</strong>
                            <time dateTime={retest.recordedAt}>
                              {retest.recordedAt.slice(11, 16)} UTC
                            </time>
                            <span>{retest.evidence}</span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <aside className="known-issue">
                        <strong>Known-issue exception</strong>
                        <span>
                          {defect.exception?.approvedByRole} · 23 Aug 2026
                        </span>
                      </aside>
                    )}
                  </article>
                </li>
              ))}
            </ol>
          </section>
          <p className="uat-next-link">
            <Link href={`/projects/${projectSlug}/uat/sign-off`}>
              Review formal sign-off →
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
