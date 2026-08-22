import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type { ConfigurationDecisionLog } from '@/modules/scope/decision-log';

import { getPublicConfigurationDecisions } from './data';

export const metadata: Metadata = {
  title: 'Juniper Metrics configuration decisions',
  description:
    'Configuration options, rationale, requirement impact, and append-only approval evidence for the fictional Juniper Metrics implementation.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function statusTone(
  status: ConfigurationDecisionLog['decisions'][number]['status'],
): StatusTone {
  if (status === 'approved') return 'ready';
  if (status === 'needs-information') return 'blocked';
  if (status === 'rejected') return 'risk';
  return 'planned';
}

function DecisionLog({ log }: Readonly<{ log: ConfigurationDecisionLog }>) {
  return (
    <>
      <header className="decision-cover">
        <div>
          <Link href={`/projects/${log.projectSlug}`}>
            {log.customerName} overview
          </Link>
          <h1>Configuration decisions</h1>
          <p>
            Options remain beside the selected path, its rationale, ownership,
            requirement impact, and approval history.
          </p>
          <p className="fictional-notice">{log.fictionalNotice}</p>
        </div>
        <dl>
          <div>
            <dt>Decision register</dt>
            <dd>{log.summary.total} records</dd>
          </div>
          <div>
            <dt>Approved</dt>
            <dd>{log.summary.approved}</dd>
          </div>
          <div>
            <dt>Still due</dt>
            <dd>
              <StatusBadge tone="blocked">
                {log.summary.due} decisions
              </StatusBadge>
            </dd>
          </div>
        </dl>
      </header>

      <nav className="scope-switcher" aria-label="Scope and decision views">
        <Link href={`/projects/${log.projectSlug}/scope-decisions`}>
          Scope & change control
        </Link>
        <Link
          aria-current="page"
          href={`/projects/${log.projectSlug}/scope-decisions/decisions`}
        >
          Decision log
        </Link>
      </nav>

      <section className="decision-summary" aria-label="Decision summary">
        <p>
          <strong>{log.summary.approved}</strong> approved
        </p>
        <p>
          <strong>{log.summary.due}</strong> awaiting decision
        </p>
        <p>
          <strong>{log.summary.needsInformation}</strong> need information
        </p>
        <p>
          <strong>{log.summary.total}</strong> total records
        </p>
      </section>

      <section
        className="decision-section"
        aria-labelledby="decision-log-title"
      >
        <header className="scope-section__heading">
          <div>
            <h2 id="decision-log-title">Decision register</h2>
            <p>
              Approved records preserve append-only evidence; open records keep
              their due dates visible.
            </p>
          </div>
        </header>
        <ol className="decision-ledger">
          {log.decisions.map((decision) => (
            <li id={`decision-${decision.key.toLowerCase()}`} key={decision.id}>
              <article>
                <header>
                  <div>
                    <span>{decision.key}</span>
                    <h3>{decision.title}</h3>
                  </div>
                  <StatusBadge tone={statusTone(decision.status)}>
                    {decision.status.replaceAll('-', ' ')}
                  </StatusBadge>
                </header>

                <dl className="decision-facts">
                  <div>
                    <dt>Owner</dt>
                    <dd>{decision.owner}</dd>
                  </div>
                  <div>
                    <dt>Due</dt>
                    <dd>
                      <time dateTime={decision.dueDate}>
                        {dateFormatter.format(
                          new Date(`${decision.dueDate}T00:00:00.000Z`),
                        )}
                      </time>
                    </dd>
                  </div>
                  <div>
                    <dt>Selected option</dt>
                    <dd>{decision.selectedOption ?? 'Awaiting selection'}</dd>
                  </div>
                </dl>

                <div className="decision-rationale">
                  <strong>Rationale</strong>
                  <p>{decision.rationale}</p>
                </div>

                <div className="decision-options">
                  <strong>Options considered</strong>
                  <ol>
                    {decision.options.map((option) => (
                      <li
                        data-selected={option.selected || undefined}
                        key={option.label}
                      >
                        <div>
                          <strong>{option.label}</strong>
                          {option.selected ? <span>Selected</span> : null}
                        </div>
                        <p>{option.description}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div
                  className="decision-trace"
                  aria-label={`${decision.key} traceability`}
                >
                  <div>
                    <strong>Requirements</strong>
                    <span>
                      {decision.requirements.map((requirement) => (
                        <Link
                          href={`/projects/${log.projectSlug}/discovery/#requirement-${requirement.key.toLowerCase()}`}
                          key={requirement.key}
                          title={requirement.statement}
                        >
                          {requirement.key}
                        </Link>
                      ))}
                    </span>
                  </div>
                  <span aria-hidden="true">→</span>
                  <div>
                    <strong>Scope</strong>
                    <span>
                      {decision.scopeKeys.map((key) => (
                        <Link
                          href={`/projects/${log.projectSlug}/scope-decisions/#scope-item-${key.toLowerCase()}`}
                          key={key}
                        >
                          {key}
                        </Link>
                      ))}
                    </span>
                  </div>
                  <span aria-hidden="true">→</span>
                  <div>
                    <strong>Decision</strong>
                    <span>{decision.key}</span>
                  </div>
                </div>

                {decision.approval ? (
                  <blockquote>
                    <p>{decision.approval.statement}</p>
                    <footer>
                      {decision.approval.approver} ·{' '}
                      <time dateTime={decision.approval.occurredAt}>
                        {dateFormatter.format(
                          new Date(decision.approval.occurredAt),
                        )}
                      </time>{' '}
                      · append-only
                    </footer>
                  </blockquote>
                ) : (
                  <p className="decision-awaiting">
                    Approval history begins only after an explicit decision
                    event.
                  </p>
                )}
              </article>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default async function ConfigurationDecisionsPage({
  params,
}: PageProps<'/projects/[projectSlug]/scope-decisions/decisions'>) {
  const { projectSlug } = await params;
  const result = await getPublicConfigurationDecisions(projectSlug);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable')
    throw new Error(
      'The configuration decision log is temporarily unavailable.',
    );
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
          current="scope-decisions"
        />
        <article className="project-page decision-page">
          <DecisionLog log={result.log} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
