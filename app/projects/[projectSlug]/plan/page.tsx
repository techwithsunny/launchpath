import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildPlanWorkspace } from '@/modules/plan/workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics delivery plan',
  description:
    'Derived milestones, task dependencies, owned risks, and implementation blockers.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

function tone(status: string): 'ready' | 'blocked' | 'risk' | 'planned' {
  if (status === 'complete' || status === 'done') return 'ready';
  if (status === 'blocked') return 'blocked';
  if (status === 'at-risk') return 'risk';
  return 'planned';
}

export default async function PlanPage({
  params,
}: PageProps<'/projects/[projectSlug]/plan'>) {
  const { projectSlug } = await params;
  const workspace = buildPlanWorkspace(projectSlug);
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
            'plan',
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="plan"
        />
        <article className="project-page plan-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/go-live`}>
                Go-live readiness
              </Link>
              <span>Delivery plan · evaluated {workspace.asOf}</span>
              <h1>Dates derive the status. Dependencies explain it.</h1>
              <p>
                Target, forecast, actual, owner, and dependency records produce
                the timeline. Task and risk evidence stays in the same operating
                view.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Milestones</dt>
                <dd>{workspace.milestones.length}</dd>
              </div>
              <div>
                <dt>Overdue customer actions</dt>
                <dd>{workspace.rollups.overdueCustomerActions.length}</dd>
              </div>
              <div>
                <dt>Unowned critical risks</dt>
                <dd>
                  <StatusBadge tone="ready">0 · clear</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>

          <section className="data-section" aria-labelledby="timeline-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="timeline-title">Derived milestone line</h2>
                <p>
                  Stored display labels are ignored here. Actuals close work;
                  late forecasts and incomplete dependencies determine what
                  follows.
                </p>
              </div>
              <StatusBadge tone="decision">Record-derived</StatusBadge>
            </header>
            <ol className="plan-timeline">
              {workspace.milestones.map((milestone, index) => (
                <li key={milestone.id}>
                  <span className="plan-timeline__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <article>
                    <header>
                      <h3>{milestone.name}</h3>
                      <StatusBadge tone={tone(milestone.derivedStatus)}>
                        {milestone.derivedStatus}
                      </StatusBadge>
                    </header>
                    <dl>
                      <div>
                        <dt>Target</dt>
                        <dd>{milestone.targetDate}</dd>
                      </div>
                      <div>
                        <dt>Forecast</dt>
                        <dd>{milestone.forecastDate ?? 'Not set'}</dd>
                      </div>
                      <div>
                        <dt>Actual</dt>
                        <dd>{milestone.actualDate ?? 'Open'}</dd>
                      </div>
                      <div>
                        <dt>Owner</dt>
                        <dd>{milestone.owner}</dd>
                      </div>
                    </dl>
                    <p>
                      Depends on ·{' '}
                      {milestone.dependencies.length > 0
                        ? milestone.dependencies.join(', ')
                        : 'Project start'}
                    </p>
                  </article>
                </li>
              ))}
            </ol>
          </section>

          <section className="data-section" aria-labelledby="tasks-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="tasks-title">Tasks by workstream</h2>
                <p>
                  Dependency edges are validated as a directed acyclic graph
                  before these scoped records are accepted.
                </p>
              </div>
              <StatusBadge tone="blocked">
                {workspace.rollups.blockers.length} blocker
              </StatusBadge>
            </header>
            <div className="workstream-task-grid">
              {workspace.taskGroups.map((group) => (
                <section key={group.id}>
                  <h3>{group.name}</h3>
                  <ol>
                    {group.tasks.map((task) => (
                      <li key={task.id}>
                        <span>
                          <strong>{task.title}</strong>
                          <small>
                            {task.kind} · {task.owner}
                          </small>
                        </span>
                        <span>
                          <StatusBadge tone={tone(task.status)}>
                            {task.status}
                          </StatusBadge>
                          <small>{task.dueDate ?? 'No date'}</small>
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </section>

          <section className="data-section" aria-labelledby="risks-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="risks-title">Risk register</h2>
                <p>
                  Exposure is probability × impact. A critical risk without both
                  owner and mitigation activates the readiness gate.
                </p>
              </div>
              <StatusBadge tone="ready">
                Critical ownership gate clear
              </StatusBadge>
            </header>
            <ol className="plan-risk-ledger">
              {workspace.risks.map((risk) => (
                <li key={risk.id}>
                  <article>
                    <header>
                      <div>
                        <span>Exposure {risk.exposure}</span>
                        <h3>{risk.title}</h3>
                      </div>
                      <StatusBadge
                        tone={risk.impact === 'critical' ? 'blocked' : 'risk'}
                      >
                        {risk.probability}/5 · {risk.impact}
                      </StatusBadge>
                    </header>
                    <dl>
                      <div>
                        <dt>Owner</dt>
                        <dd>{risk.owner}</dd>
                      </div>
                      <div>
                        <dt>Review</dt>
                        <dd>{risk.reviewDate}</dd>
                      </div>
                      <div>
                        <dt>Trigger</dt>
                        <dd>{risk.trigger}</dd>
                      </div>
                      <div>
                        <dt>Mitigation</dt>
                        <dd>{risk.mitigation}</dd>
                      </div>
                      <div>
                        <dt>Contingency</dt>
                        <dd>{risk.contingency}</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          </section>
          <p className="uat-next-link">
            <Link href={`/projects/${projectSlug}/training-adoption`}>
              Open training and adoption →
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
