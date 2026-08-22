import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildReconciliationWorkspace } from '@/modules/data-migration/reconciliation-workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics reconciliation approval',
  description:
    'Balanced migration totals and immutable simulated approval evidence.',
};
export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function ReconciliationPage({
  params,
}: PageProps<'/projects/[projectSlug]/data-migration/reconciliation'>) {
  const { projectSlug } = await params;
  const workspace = buildReconciliationWorkspace(projectSlug);
  if (!workspace) notFound();
  const { reconciliation } = workspace;
  const { counts } = reconciliation.preview;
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
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="data-migration"
        />
        <article className="project-page data-page reconciliation-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/data-migration/validation`}>
                Validation workbench
              </Link>
              <span>Simulated migration preview</span>
              <h1>Every input row has an outcome.</h1>
              <p>
                Approval becomes available only when accepted, rejected, and
                skipped totals balance exactly and every exception carries a
                reason.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Input rows</dt>
                <dd>{counts.inputRows}</dd>
              </div>
              <div>
                <dt>Balance</dt>
                <dd>
                  {counts.acceptedRows +
                    counts.rejectedRows +
                    counts.skippedRows}{' '}
                  / {counts.inputRows}
                </dd>
              </div>
              <div>
                <dt>Decision</dt>
                <dd>
                  <StatusBadge tone="ready">Approved</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>

          <section
            className="reconciliation-band"
            aria-label="Reconciliation totals"
          >
            {[
              ['Accepted', counts.acceptedRows],
              ['Rejected', counts.rejectedRows],
              ['Skipped', counts.skippedRows],
              ['Duplicates', counts.duplicateRows ?? 0],
              ['Warnings', counts.warningRows ?? 0],
            ].map(([label, value]) => (
              <p key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </p>
            ))}
          </section>

          <section className="data-section" aria-labelledby="balance-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="balance-title">Reconciliation evidence</h2>
                <p>
                  The exact source checksum, schema, mapping, and validator
                  versions are frozen into the decision.
                </p>
              </div>
              <StatusBadge tone={workspace.approvable ? 'ready' : 'blocked'}>
                {workspace.approvable ? 'Balanced' : 'Blocked'}
              </StatusBadge>
            </header>
            <dl className="evidence-register">
              <div>
                <dt>Source checksum</dt>
                <dd>
                  <code>{reconciliation.preview.sourceChecksum}</code>
                </dd>
              </div>
              <div>
                <dt>Target schema</dt>
                <dd>v{reconciliation.preview.targetSchemaVersion}</dd>
              </div>
              <div>
                <dt>Mapping set</dt>
                <dd>v{reconciliation.preview.mappingSetVersion}</dd>
              </div>
              <div>
                <dt>Validator</dt>
                <dd>v{reconciliation.preview.validatorVersion}</dd>
              </div>
            </dl>
            <article className="blocker-resolution">
              <header>
                <div>
                  <span>Resolved blocker</span>
                  <h3>{reconciliation.blocker.title}</h3>
                </div>
                <StatusBadge tone="ready">
                  v{reconciliation.blocker.resolvedMappingVersion}
                </StatusBadge>
              </header>
              <p>{reconciliation.blocker.resolution}</p>
              <dl>
                <div>
                  <dt>Prior mapping</dt>
                  <dd>v{reconciliation.blocker.priorMappingVersion}</dd>
                </div>
                <div>
                  <dt>Reasoned exception</dt>
                  <dd>{reconciliation.preview.exceptions[0]?.reason}</dd>
                </div>
              </dl>
            </article>
          </section>

          <section className="approval-record" aria-labelledby="approval-title">
            <div>
              <span>Immutable decision evidence</span>
              <h2 id="approval-title">Preview approved</h2>
              <p>{reconciliation.decision.statement}</p>
            </div>
            <dl>
              <div>
                <dt>Outcome</dt>
                <dd>{reconciliation.decision.outcome}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{reconciliation.decision.actorRole}</dd>
              </div>
              <div>
                <dt>Decided</dt>
                <dd>
                  <time dateTime={reconciliation.decision.decidedAt}>
                    23 Aug 2026 · 10:00 UTC
                  </time>
                </dd>
              </div>
              <div>
                <dt>Preview ID</dt>
                <dd>
                  <code>{reconciliation.preview.previewId}</code>
                </dd>
              </div>
            </dl>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
