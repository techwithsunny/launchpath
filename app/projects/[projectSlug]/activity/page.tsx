import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { EmptyState } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { northstarFreightSeed } from '@/fixtures/northstar-freight';
import type { ProjectAuditTimeline } from '@/modules/audit/timeline';

import { getPublicProjectActivity } from './data';

export const metadata: Metadata = {
  title: 'Project activity',
  description:
    'Append-only, human-readable audit history for a fictional LaunchPath implementation.',
};

export function generateStaticParams() {
  return [juniperMetricsSeed, northstarFreightSeed].map((seed) => ({
    projectSlug: seed.project.slug,
  }));
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function ActivityContent({
  timeline,
}: Readonly<{ timeline: ProjectAuditTimeline }>) {
  return (
    <>
      <header className="activity-cover">
        <div>
          <Link href={`/projects/${timeline.projectSlug}`}>
            {timeline.customerName} overview
          </Link>
          <h1>Activity</h1>
          <p>
            Human-readable evidence for {timeline.projectName}. New events can
            be appended; published history cannot be rewritten.
          </p>
        </div>
        <div className="activity-cover__contract">
          <StatusBadge tone="ready">Append-only</StatusBadge>
          <p>{timeline.events.length} canonical events, newest first.</p>
          <small>All times shown in UTC.</small>
        </div>
      </header>

      {timeline.events.length === 0 ? (
        <EmptyState
          description="No canonical audit events have been published for this project."
          title="No activity yet"
        />
      ) : (
        <ol className="audit-ledger" aria-label="Project audit events">
          {timeline.events.map((event, index) => (
            <li id={`event-${event.correlationId}`} key={event.id}>
              <div className="audit-ledger__position" aria-hidden="true">
                <span>{String(index + 1).padStart(2, '0')}</span>
              </div>
              <article>
                <header className="audit-event__header">
                  <div>
                    <time dateTime={event.occurredAt}>
                      {dateTimeFormatter.format(new Date(event.occurredAt))}
                    </time>
                    <h2>{event.action}</h2>
                    <p>
                      {event.actor} ·{' '}
                      {event.actorKind === 'authenticated-member'
                        ? 'Project member'
                        : 'LaunchPath system'}
                    </p>
                  </div>
                  <StatusBadge tone="planned">
                    {event.source === 'seed' ? 'Canonical seed' : event.source}
                  </StatusBadge>
                </header>

                <div className="audit-event__body">
                  <section aria-label="Event context">
                    <p className="audit-event__reason">{event.reason}</p>
                    <dl className="audit-event__context">
                      <div>
                        <dt>Record</dt>
                        <dd>
                          {event.entity.href ? (
                            <Link href={event.entity.href}>
                              {event.entity.label}
                            </Link>
                          ) : (
                            event.entity.label
                          )}
                          <small>{event.entity.typeLabel}</small>
                        </dd>
                      </div>
                      <div>
                        <dt>Correlation</dt>
                        <dd>
                          <code>{event.correlationId}</code>
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section
                    className="audit-change-register"
                    aria-label="Redacted before and after summary"
                  >
                    <h3>Recorded change</h3>
                    {event.changes.length === 0 ? (
                      <p>No public fields changed in this event.</p>
                    ) : (
                      <dl>
                        {event.changes.map((change) => (
                          <div key={change.field}>
                            <dt>{change.label}</dt>
                            <dd>
                              <span>
                                <small>Before</small>
                                {change.before}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span>
                                <small>After</small>
                                {change.after}
                              </span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </section>
                </div>
              </article>
            </li>
          ))}
        </ol>
      )}

      <aside className="audit-safety-note">
        <strong>Public evidence boundary</strong>
        <p>
          {timeline.fictionalNotice} Event summaries use an explicit
          public-field allow list; secrets, hidden fields, and raw records are
          rejected.
        </p>
      </aside>
    </>
  );
}

export default async function ProjectActivityPage({
  params,
}: PageProps<'/projects/[projectSlug]/activity'>) {
  const { projectSlug } = await params;
  const result = await getPublicProjectActivity(projectSlug);

  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error(
      'The project activity timeline is temporarily unavailable.',
    );
  }

  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation
          availableItems={
            projectSlug === northstarFreightSeed.project.slug
              ? ['overview', 'activity']
              : [
                  'overview',
                  'discovery',
                  'scope-decisions',
                  'data-migration',
                  'activity',
                ]
          }
          basePath={`/projects/${projectSlug}`}
          current="activity"
        />
        <article className="project-page activity-page">
          <ActivityContent timeline={result.timeline} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
