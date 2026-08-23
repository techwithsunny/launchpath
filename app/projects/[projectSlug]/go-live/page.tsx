import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildHandoverWorkspace } from '@/modules/go-live/handover-workspace';
import { buildReadinessWorkspace } from '@/modules/readiness/workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics go-live readiness',
  description:
    'Versioned, deterministic readiness with visible dimensions, gates, and changed evidence.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function GoLivePage({
  params,
}: PageProps<'/projects/[projectSlug]/go-live'>) {
  const { projectSlug } = await params;
  const workspace = buildReadinessWorkspace(projectSlug);
  if (!workspace) notFound();
  const handover = buildHandoverWorkspace(projectSlug);
  if (!handover) notFound();
  const label = workspace.current.label.replaceAll('-', ' ');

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
            'go-live',
            'training-adoption',
            'plan',
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="go-live"
        />
        <article className="project-page readiness-page">
          <header className="readiness-cover">
            <div>
              <Link href={`/projects/${projectSlug}/uat/sign-off`}>
                Formal sign-off
              </Link>
              <span>Readiness policy {workspace.current.policyVersion}</span>
              <h1>{workspace.current.finalScore}</h1>
              <div>
                <StatusBadge tone="ready">{label}</StatusBadge>
                <strong>Final readiness score</strong>
              </div>
            </div>
            <div className="readiness-cover__story">
              <p>
                Evidence moved Juniper from{' '}
                <strong>{workspace.previous.finalScore}</strong> to{' '}
                <strong>{workspace.current.finalScore}</strong>. Seven weighted
                dimensions and every active gate—not a manual edit—produce the
                result.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
          </header>

          <section className="readiness-proof" aria-label="Calculation proof">
            <div>
              <span>Raw weighted</span>
              <strong>{workspace.current.rawWeightedScore}</strong>
            </div>
            <div>
              <span>Applied cap</span>
              <strong>None</strong>
            </div>
            <div>
              <span>Final displayed</span>
              <strong>{workspace.current.finalScore}</strong>
            </div>
            <div>
              <span>Active gates</span>
              <strong>{workspace.current.activeCaps.length}</strong>
            </div>
          </section>

          <section className="data-section" aria-labelledby="dimensions-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="dimensions-title">Every point, expanded</h2>
                <p>
                  Not-applicable points leave a denominator only with a recorded
                  reason and audit event. Missing and blocked evidence earn
                  zero.
                </p>
              </div>
              <StatusBadge tone="ready">7 dimensions · 100% weight</StatusBadge>
            </header>
            <div className="readiness-dimensions">
              {workspace.dimensions.map((dimension) => (
                <details key={dimension.id} open>
                  <summary>
                    <span>
                      <strong>{dimension.name}</strong>
                      <small>{dimension.weightPercent}% weight</small>
                    </span>
                    <span>
                      <strong>{dimension.score}</strong>
                      <small>
                        {dimension.earnedPoints} / {dimension.availablePoints}{' '}
                        points
                      </small>
                    </span>
                  </summary>
                  <meter min="0" max="100" value={dimension.score}>
                    {dimension.score}%
                  </meter>
                  <ol>
                    {dimension.checks.map((check) => (
                      <li key={check.recordId}>
                        <span>
                          <strong>{check.label}</strong>
                          <small>{check.evidence}</small>
                        </span>
                        <span>
                          <StatusBadge
                            tone={
                              check.state === 'satisfied'
                                ? 'ready'
                                : check.state === 'blocked'
                                  ? 'blocked'
                                  : 'planned'
                            }
                          >
                            {check.state.replace('-', ' ')}
                          </StatusBadge>
                          <small>{check.points} points</small>
                        </span>
                        {check.state === 'not-applicable' ? (
                          <p>
                            <strong>Denominator exception:</strong>{' '}
                            {check.notApplicableReason} · audited
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          </section>

          <section
            className="data-section readiness-change"
            aria-labelledby="change-title"
          >
            <header className="scope-section__heading">
              <div>
                <h2 id="change-title">Why the result changed</h2>
                <p>
                  The recalculation compares stored inputs by record ID; four
                  evidence records changed since 20 Aug.
                </p>
              </div>
              <StatusBadge tone="decision">
                {workspace.current.changedRecordIds.length} changed records
              </StatusBadge>
            </header>
            <ol>
              {workspace.current.changedRecordIds.map((recordId) => {
                const record = workspace.current.inputs.find(
                  ({ recordId: candidate }) => candidate === recordId,
                )!;
                const check = workspace.dimensions
                  .flatMap(({ checks }) => checks)
                  .find(({ recordId: candidate }) => candidate === recordId)!;
                return (
                  <li key={recordId}>
                    <strong>{check.label}</strong>
                    <span>{record.evidence}</span>
                  </li>
                );
              })}
            </ol>
            <p className="readiness-explanation">
              {workspace.current.explanation.join(' ')}
            </p>
          </section>
          <section
            className="data-section go-live-decision"
            aria-labelledby="go-live-decision-title"
          >
            <header className="scope-section__heading">
              <div>
                <h2 id="go-live-decision-title">The decision is a record</h2>
                <p>
                  A target date never moves the phase. This explicit decision
                  names the stored readiness calculation, conditions, actual
                  cutover, and rollback reference.
                </p>
              </div>
              <StatusBadge tone="ready">
                {handover.record.decision.replaceAll('-', ' ')}
              </StatusBadge>
            </header>
            <div className="go-live-decision__record">
              <div>
                <span>Recommendation</span>
                <strong>
                  {handover.record.recommendation.replaceAll('-', ' ')}
                </strong>
              </div>
              <div>
                <span>Actual go-live</span>
                <strong>
                  {new Date(handover.record.actualGoLiveAt!).toLocaleString(
                    'en-GB',
                    {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: 'UTC',
                    },
                  )}{' '}
                  UTC
                </strong>
              </div>
              <div>
                <span>Rollback reference</span>
                <strong>{handover.record.rollbackReference}</strong>
              </div>
            </div>
            <blockquote>{handover.record.decisionStatement}</blockquote>
            <ol className="go-live-condition-list">
              {handover.record.conditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ol>
          </section>

          <section className="handover-band" aria-labelledby="handover-title">
            <div>
              <h2 id="handover-title">Carry the evidence forward.</h2>
              <p>
                The printable brief and safe CSV bind to readiness policy{' '}
                {handover.record.readinessPolicyVersion} and calculation{' '}
                {handover.record.readinessCalculationId.slice(0, 8)}…
              </p>
            </div>
            <div className="handover-band__actions">
              <Link
                className="primary-action"
                href={`/projects/${projectSlug}/go-live/handover`}
              >
                Open printable brief
              </Link>
              <a href={`/projects/${projectSlug}/go-live/handover.csv`}>
                Download safe CSV
              </a>
            </div>
          </section>
          <p className="uat-next-link">
            <Link href={`/projects/${projectSlug}/plan`}>
              Open delivery plan →
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
