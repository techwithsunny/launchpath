import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { EmptyState } from '@/components/ui/primitives';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import type {
  OverviewTask,
  ProjectOverview,
} from '@/modules/projects/overview';

import { getPublicProjectOverview } from './data';

export function generateStaticParams() {
  return [
    { projectSlug: 'juniper-metrics' },
    { projectSlug: 'northstar-freight' },
  ];
}

export async function generateMetadata({
  params,
}: PageProps<'/projects/[projectSlug]'>): Promise<Metadata> {
  const { projectSlug } = await params;
  const result = await getPublicProjectOverview(projectSlug);

  if (result.status !== 'found') {
    return { title: 'Project unavailable' };
  }

  return {
    title: `${result.overview.customerName} overview`,
    description: result.overview.objective,
  };
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function formatDate(value: string): string {
  return dateFormatter.format(new Date(`${value}T00:00:00.000Z`));
}

function taskTone(status: OverviewTask['status']): StatusTone {
  if (status === 'blocked') return 'blocked';
  if (status === 'in-progress') return 'progress';
  if (status === 'done') return 'ready';
  return 'planned';
}

function taskStatus(status: OverviewTask['status']): string {
  return {
    blocked: 'Blocked',
    done: 'Done',
    'in-progress': 'In progress',
    'to-do': 'To do',
  }[status];
}

function ActionList({
  title,
  count,
  tasks,
  headingHref,
}: Readonly<{
  title: string;
  count: number;
  tasks: readonly OverviewTask[];
  headingHref?: string | undefined;
}>) {
  return (
    <section className="action-register">
      <header>
        <h2>{headingHref ? <Link href={headingHref}>{title}</Link> : title}</h2>
        <span>{count}</span>
      </header>
      {tasks.length === 0 ? (
        <p className="compact-empty">Nothing is due in this queue.</p>
      ) : (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <div>
                <strong>{task.title}</strong>
                <span>
                  {task.owner} · {task.workstream}
                </span>
              </div>
              <div className="action-register__state">
                <StatusBadge tone={taskTone(task.status)}>
                  {taskStatus(task.status)}
                </StatusBadge>
                {task.dueDate ? (
                  <time dateTime={task.dueDate}>
                    {formatDate(task.dueDate)}
                  </time>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OverviewContent({
  overview,
}: Readonly<{ overview: ProjectOverview }>) {
  // Northstar is an overview-only example: it has no plan or decisions page to link to.
  const hasWorkingPages = overview.slug !== 'northstar-freight';
  const isEmpty =
    overview.milestones.length === 0 &&
    overview.decisionsDue.length === 0 &&
    overview.customerActions.length === 0;

  if (isEmpty) {
    return (
      <EmptyState
        description="The project identity is available, but no delivery records have been published for this overview."
        title="No overview records yet"
      />
    );
  }

  return (
    <>
      <section className="project-cover" aria-labelledby="project-title">
        <div className="project-cover__identity">
          <Link href="/projects">Demo projects</Link>
          <h1 id="project-title">{overview.customerName}</h1>
          <p className="project-cover__name">{overview.projectName}</p>
          <p className="project-cover__objective">{overview.objective}</p>
          <p className="fictional-notice">{overview.fictionalNotice}</p>
        </div>
        <dl className="project-facts">
          <div>
            <dt>Current phase</dt>
            <dd>
              <StatusBadge tone="risk">Validate</StatusBadge>
            </dd>
          </div>
          <div>
            <dt>Target go-live</dt>
            <dd>
              <time dateTime={overview.targetGoLiveDate}>
                {formatDate(overview.targetGoLiveDate)}
              </time>
            </dd>
          </div>
          <div>
            <dt>Implementation owner</dt>
            <dd>{overview.owner.name}</dd>
          </div>
          <div>
            <dt>Readiness</dt>
            <dd>
              <StatusBadge
                tone={
                  overview.readiness.label === 'Ready' ? 'ready' : 'blocked'
                }
              >
                {overview.readiness.score} · {overview.readiness.label}
              </StatusBadge>
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="overview-operating-rollups"
        aria-label="Operating risk rollups"
      >
        <p>
          <span>Overdue customer actions</span>
          <strong>{overview.summary.overdueCustomerActionCount}</strong>
        </p>
        <p>
          <span>Unowned critical risks</span>
          <strong>{overview.summary.unownedCriticalRiskCount}</strong>
        </p>
        {hasWorkingPages ? (
          <Link href={`/projects/${overview.slug}/plan`}>
            Inspect the delivery plan →
          </Link>
        ) : null}
      </section>

      {overview.evidence.length > 0 ? (
        <section
          className="northstar-evidence"
          id="northstar-evidence"
          aria-labelledby="northstar-evidence-title"
        >
          <header>
            <div>
              <h2 id="northstar-evidence-title">
                A healthy average cannot clear a critical gate.
              </h2>
              <p>
                The raw weighted result is {overview.readiness.rawScore}; four
                active gates cap the visible score at {overview.readiness.score}
                . Every number below is backed by a bounded synthetic seed
                record.
              </p>
            </div>
            <StatusBadge tone="blocked">
              {overview.readiness.activeGateCount} active gates
            </StatusBadge>
          </header>
          <ol>
            {overview.evidence.map((record) => (
              <li key={record.module}>
                <div>
                  <span>{record.module}</span>
                  <strong>{record.measure}</strong>
                </div>
                <p>{record.proof}</p>
                <StatusBadge
                  tone={
                    record.state === 'Complete'
                      ? 'ready'
                      : record.state === 'At risk'
                        ? 'risk'
                        : 'blocked'
                  }
                >
                  {record.state}
                </StatusBadge>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="blocker-record" aria-labelledby="blocker-title">
        <div>
          <StatusBadge tone="blocked">
            {overview.summary.blockerCount} active blocker
            {overview.summary.blockerCount === 1 ? '' : 's'}
          </StatusBadge>
          <h2 id="blocker-title">
            {overview.blockers[0]?.title ?? 'No active blocker'}
          </h2>
        </div>
        {overview.blockers[0] ? (
          <dl>
            <div>
              <dt>Owner</dt>
              <dd>{overview.blockers[0].owner}</dd>
            </div>
            <div>
              <dt>Due</dt>
              <dd>
                {overview.blockers[0].dueDate
                  ? formatDate(overview.blockers[0].dueDate)
                  : 'No date'}
              </dd>
            </div>
            <div>
              <dt>Workstream</dt>
              <dd>{overview.blockers[0].workstream}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      <div className="overview-action-grid">
        <ActionList
          count={overview.summary.decisionCount}
          headingHref={
            hasWorkingPages
              ? `/projects/${overview.slug}/scope-decisions/decisions`
              : undefined
          }
          tasks={overview.decisionsDue}
          title="Decisions due"
        />
        <ActionList
          count={overview.summary.customerActionCount}
          tasks={overview.customerActions}
          title="Customer actions"
        />
      </div>

      <section className="milestone-section" aria-labelledby="milestone-title">
        <header className="overview-section-heading">
          <div>
            <h2 id="milestone-title">Milestone line</h2>
            <p>
              {overview.summary.completedMilestoneCount} of{' '}
              {overview.summary.milestoneCount} milestones complete
            </p>
          </div>
          <StatusBadge tone="risk">
            {overview.slug === 'northstar-freight'
              ? 'Rehearsal forecast +7 days'
              : 'Migration forecast +2 days'}
          </StatusBadge>
        </header>
        <ol className="milestone-line">
          {overview.milestones.map((milestone) => {
            const tone: StatusTone =
              milestone.status === 'complete'
                ? 'ready'
                : milestone.status === 'at-risk'
                  ? 'risk'
                  : milestone.status === 'on-track'
                    ? 'progress'
                    : 'planned';
            return (
              <li data-status={milestone.status} key={milestone.id}>
                <span className="milestone-line__node" aria-hidden="true" />
                <time dateTime={milestone.targetDate}>
                  {formatDate(milestone.targetDate)}
                </time>
                <strong>{milestone.name}</strong>
                <span>Owner · {milestone.owner}</span>
                <StatusBadge tone={tone}>
                  {milestone.status === 'at-risk'
                    ? 'At risk'
                    : milestone.status === 'on-track'
                      ? 'On track'
                      : milestone.status === 'complete'
                        ? 'Complete'
                        : 'Planned'}
                </StatusBadge>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="overview-detail-grid">
        <section
          className="overview-record"
          aria-labelledby="workstreams-title"
        >
          <header>
            <h2 id="workstreams-title">Workstreams</h2>
            <span>{overview.workstreams.length}</span>
          </header>
          <ul>
            {overview.workstreams.map((workstream) => (
              <li key={workstream.id}>
                <strong>{workstream.name}</strong>
                <span>
                  {workstream.taskCount === 0
                    ? 'No active overview tasks'
                    : `${workstream.completeTaskCount} of ${workstream.taskCount} overview tasks complete`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="overview-record" aria-labelledby="risks-title">
          <header>
            <h2 id="risks-title">Open risks</h2>
            <span>{overview.risks.length}</span>
          </header>
          <ul>
            {overview.risks.map((risk) => (
              <li key={risk.id}>
                <div className="overview-record__topline">
                  <strong>{risk.title}</strong>
                  <StatusBadge
                    tone={risk.impact === 'high' ? 'risk' : 'decision'}
                  >
                    {risk.impact === 'high' ? 'High impact' : 'Medium impact'}
                  </StatusBadge>
                </div>
                <span>{risk.mitigation}</span>
                <small>Owner · {risk.owner}</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="overview-record" aria-labelledby="team-title">
          <header>
            <h2 id="team-title">Project team</h2>
            <span>{overview.stakeholders.length}</span>
          </header>
          <ul>
            {overview.stakeholders.map((person) => (
              <li key={person.id}>
                <strong>{person.name}</strong>
                <span>{person.role}</span>
                <small>
                  {person.organisation} · {person.side}
                </small>
              </li>
            ))}
          </ul>
        </section>

        <section className="overview-record" aria-labelledby="activity-title">
          <header>
            <h2 id="activity-title">Recent evidence</h2>
            <Link href={`/projects/${overview.slug}/activity`}>
              Full timeline
            </Link>
          </header>
          <ol className="activity-preview">
            {overview.recentActivity.map((event) => (
              <li key={event.id}>
                <time dateTime={event.occurredAt}>
                  {dateTimeFormatter.format(new Date(event.occurredAt))}
                </time>
                <strong>
                  <Link href={event.href}>
                    {event.action.split('.').join(' ')}
                  </Link>
                </strong>
                <span>
                  {event.actor} · {event.reason}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside
        className="readiness-placeholder"
        aria-label="Readiness calculation status"
      >
        <StatusBadge
          tone={overview.readiness.label === 'Ready' ? 'ready' : 'blocked'}
        >
          Current calculation
        </StatusBadge>
        <div>
          <h2>
            {overview.readiness.score} · {overview.readiness.label}
          </h2>
          <p>{overview.readiness.explanation}</p>
          <Link
            href={
              overview.slug === 'northstar-freight'
                ? '#northstar-evidence'
                : `/projects/${overview.slug}/go-live`
            }
          >
            Inspect every point →
          </Link>
        </div>
      </aside>
    </>
  );
}

export default async function ProjectOverviewPage({
  params,
}: PageProps<'/projects/[projectSlug]'>) {
  const { projectSlug } = await params;
  const result = await getPublicProjectOverview(projectSlug);

  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error('The project overview is temporarily unavailable.');
  }

  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation
          availableItems={
            projectSlug === 'northstar-freight'
              ? ['overview', 'activity']
              : [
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
                ]
          }
          basePath={`/projects/${projectSlug}`}
        />
        <article className="project-page project-overview">
          <OverviewContent overview={result.overview} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
