import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildHandoverWorkspace } from '@/modules/go-live/handover-workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics implementation handover',
  description:
    'A printable fictional implementation brief bound to stored LaunchPath evidence versions.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function HandoverPage({
  params,
}: PageProps<'/projects/[projectSlug]/go-live/handover'>) {
  const { projectSlug } = await params;
  const workspace = buildHandoverWorkspace(projectSlug);
  if (!workspace) notFound();

  return (
    <div className="site-frame handover-document">
      <GlobalHeader current="projects" />
      <main id="main-content">
        <article className="handover-brief">
          <header className="handover-brief__cover">
            <div>
              <Link href={`/projects/${projectSlug}/go-live`}>
                Back to go-live evidence
              </Link>
              <h1>Implementation handover</h1>
              <p>
                {workspace.customer.name} · {workspace.project.product}
              </p>
            </div>
            <div>
              <StatusBadge tone="ready">{workspace.phase}</StatusBadge>
              <strong>{workspace.currentReadiness.finalScore}</strong>
              <span>
                Readiness ·{' '}
                {workspace.currentReadiness.label.replaceAll('-', ' ')}
              </span>
            </div>
          </header>
          <p className="fictional-notice handover-brief__notice">
            FICTIONAL DEMONSTRATION DATA · {workspace.project.fictionalNotice}
          </p>
          <section className="handover-brief__story">
            <h2>Before evidence. After evidence.</h2>
            <div>
              <p>
                <strong>{workspace.previousReadiness.finalScore}</strong>
                Earlier evidence snapshot
              </p>
              <span aria-hidden="true">→</span>
              <p>
                <strong>{workspace.currentReadiness.finalScore}</strong>
                Stored go-live calculation
              </p>
            </div>
            <p>{workspace.currentReadiness.explanation.join(' ')}</p>
          </section>
          <section className="handover-brief__decision">
            <h2>Recorded decision</h2>
            <blockquote>{workspace.record.decisionStatement}</blockquote>
            <dl>
              <div>
                <dt>Decision</dt>
                <dd>{workspace.record.decision.replaceAll('-', ' ')}</dd>
              </div>
              <div>
                <dt>Decision time</dt>
                <dd>{workspace.record.decidedAt}</dd>
              </div>
              <div>
                <dt>Actual go-live</dt>
                <dd>{workspace.record.actualGoLiveAt}</dd>
              </div>
              <div>
                <dt>Rollback reference</dt>
                <dd>{workspace.record.rollbackReference}</dd>
              </div>
            </dl>
          </section>
          <section className="handover-brief__ledger">
            <h2>Version-bound evidence</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">Section</th>
                  <th scope="col">Stored evidence</th>
                  <th scope="col">Version</th>
                </tr>
              </thead>
              <tbody>
                {workspace.exportRows.map((row) => (
                  <tr key={`${row.section}-${row.item}`}>
                    <th scope="row">
                      {row.section}
                      <small>{row.item}</small>
                    </th>
                    <td>{row.value}</td>
                    <td>{row.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <footer className="handover-brief__footer">
            Generated {workspace.generatedAt} · Record{' '}
            {workspace.record.id.slice(0, 12)}… · Limitations: synthetic public
            demonstration; no production cutover was performed.
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
