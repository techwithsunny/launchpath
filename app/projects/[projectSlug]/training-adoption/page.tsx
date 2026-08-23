import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildTrainingAdoptionWorkspace } from '@/modules/training-adoption/workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics training and adoption',
  description:
    'Distinct training completion, requirement coverage, and fictional post-go-live adoption trends.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function TrainingAdoptionPage({
  params,
}: PageProps<'/projects/[projectSlug]/training-adoption'>) {
  const { projectSlug } = await params;
  const workspace = buildTrainingAdoptionWorkspace(projectSlug);
  if (!workspace) notFound();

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
          current="training-adoption"
        />
        <article className="project-page training-adoption-page">
          <header className="training-adoption-cover">
            <div className="training-adoption-cover__training">
              <Link href={`/projects/${projectSlug}/plan`}>Delivery plan</Link>
              <h1>Training proves preparation.</h1>
              <p>
                Two cohort sessions account for invitations, attendance,
                completion, feedback, assets, and requirement coverage.
              </p>
              <dl>
                <div>
                  <dt>Completion</dt>
                  <dd>{workspace.training.completionRate}%</dd>
                </div>
                <div>
                  <dt>Attendance</dt>
                  <dd>{workspace.training.attendanceRate}%</dd>
                </div>
                <div>
                  <dt>Coverage</dt>
                  <dd>
                    {workspace.coverage.coveredCount}/
                    {workspace.coverage.requirementCount}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="training-adoption-cover__adoption">
              <h2>Adoption proves behaviour changed.</h2>
              <span>Fictional post-go-live sample</span>
              <p>
                Five separately defined outcomes retain baseline, target, owner,
                source, cadence, caveat, and dated measurements.
              </p>
              <dl>
                <div>
                  <dt>Outcome metrics</dt>
                  <dd>{workspace.trends.length}</dd>
                </div>
                <div>
                  <dt>Targets met</dt>
                  <dd>
                    {
                      workspace.trends.filter(({ targetMet }) => targetMet)
                        .length
                    }
                  </dd>
                </div>
              </dl>
            </div>
          </header>
          <p className="fictional-notice training-adoption-notice">
            {workspace.fictionalNotice}
          </p>

          <section className="data-section" aria-labelledby="training-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="training-title">Training evidence</h2>
                <p>
                  Completion is completed invitations ÷ invitations. It is never
                  blended with an adoption outcome.
                </p>
              </div>
              <StatusBadge tone="ready">
                45 of 54 completed · 4.7/5 feedback
              </StatusBadge>
            </header>
            <ol className="training-session-ledger">
              {workspace.sessions.map((session) => (
                <li key={session.id}>
                  <article>
                    <header>
                      <div>
                        <span>{session.scheduledDate}</span>
                        <h3>{session.cohort.name}</h3>
                      </div>
                      <StatusBadge tone="ready">
                        {Math.round(
                          (session.completionCount / session.inviteCount) * 100,
                        )}
                        % complete
                      </StatusBadge>
                    </header>
                    <p>
                      {session.cohort.audience} · facilitated by{' '}
                      {session.facilitator}
                    </p>
                    <dl>
                      <div>
                        <dt>Invited</dt>
                        <dd>{session.inviteCount}</dd>
                      </div>
                      <div>
                        <dt>Attended</dt>
                        <dd>{session.attendanceCount}</dd>
                      </div>
                      <div>
                        <dt>Completed</dt>
                        <dd>{session.completionCount}</dd>
                      </div>
                      <div>
                        <dt>Feedback</dt>
                        <dd>{session.feedbackAverage}/5</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          </section>

          <section className="data-section" aria-labelledby="assets-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="assets-title">Requirement-to-training coverage</h2>
                <p>
                  Every confirmed requirement resolves to at least one versioned
                  training asset.
                </p>
              </div>
              <StatusBadge tone="ready">4 covered · 0 gaps</StatusBadge>
            </header>
            <ol className="training-coverage-ledger">
              {workspace.requirements.map((requirement) => {
                const assets = workspace.assets.filter(({ requirementIds }) =>
                  requirementIds.includes(requirement.id),
                );
                return (
                  <li key={requirement.id}>
                    <span>
                      <strong>{requirement.key}</strong>
                      <small>{requirement.statement}</small>
                    </span>
                    <span>
                      {assets
                        .map(({ title, version }) => `${title} v${version}`)
                        .join(' · ')}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section
            className="adoption-section"
            aria-labelledby="adoption-title"
          >
            <header className="scope-section__heading">
              <div>
                <h2 id="adoption-title">Adoption outcomes</h2>
                <p>
                  Illustrative post-go-live measurements are visibly separate
                  from training. Each series keeps its own unit and direction.
                </p>
              </div>
              <StatusBadge tone="decision">Synthetic sample trend</StatusBadge>
            </header>
            <ol className="adoption-metric-ledger">
              {workspace.trends.map((metric) => (
                <li key={metric.id}>
                  <article>
                    <header>
                      <div>
                        <span>
                          {metric.cadence} · {metric.owner}
                        </span>
                        <h3>{metric.name}</h3>
                      </div>
                      <StatusBadge tone={metric.targetMet ? 'ready' : 'risk'}>
                        {metric.targetMet ? 'Target met' : 'Tracking'}
                      </StatusBadge>
                    </header>
                    <div className="adoption-measure">
                      <p>
                        <span>Baseline</span>
                        <strong>
                          {metric.baseline}
                          {metric.unit === '%' ? '%' : ''}
                        </strong>
                      </p>
                      <p>
                        <span>Target</span>
                        <strong>
                          {metric.target}
                          {metric.unit === '%' ? '%' : ''}
                        </strong>
                      </p>
                      <p>
                        <span>Current</span>
                        <strong>
                          {metric.current}
                          {metric.unit === '%' ? '%' : ''}
                        </strong>
                      </p>
                    </div>
                    <ol>
                      {metric.measurements.map((measurement) => (
                        <li key={measurement.id}>
                          <time dateTime={measurement.measuredAt}>
                            {measurement.measuredAt}
                          </time>
                          <strong>
                            {measurement.value}
                            {metric.unit === '%' ? '%' : ''}
                          </strong>
                        </li>
                      ))}
                    </ol>
                    <dl>
                      <div>
                        <dt>Source</dt>
                        <dd>{metric.source}</dd>
                      </div>
                      <div>
                        <dt>Caveat</dt>
                        <dd>{metric.caveat}</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
