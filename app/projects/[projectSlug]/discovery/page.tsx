import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ResponseEditor } from '@/components/discovery/response-editor';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type { DiscoveryWorkspace } from '@/modules/discovery/workspace';

import { getPublicDiscovery } from './data';

export const metadata: Metadata = {
  title: 'Juniper Metrics discovery',
  description:
    'Versioned questionnaire evidence and confirmed requirements for the fictional Juniper Metrics implementation.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function responseTone(
  state: DiscoveryWorkspace['responses'][number]['state'],
): StatusTone {
  if (state === 'confirmed') return 'ready';
  if (state === 'clarification-needed') return 'decision';
  return 'planned';
}

function responseLabel(
  state: DiscoveryWorkspace['responses'][number]['state'],
): string {
  if (state === 'clarification-needed') return 'Clarification needed';
  return state.charAt(0).toUpperCase() + state.slice(1);
}

function DiscoveryContent({
  workspace,
}: Readonly<{ workspace: DiscoveryWorkspace }>) {
  return (
    <>
      <header className="discovery-cover">
        <div>
          <Link href={`/projects/${workspace.projectSlug}`}>
            {workspace.customerName} overview
          </Link>
          <h1>Discovery</h1>
          <p>
            Confirmed answers become owned, testable requirements. Prior answers
            stay visible when evidence changes.
          </p>
          <p className="fictional-notice">{workspace.fictionalNotice}</p>
        </div>
        <dl className="discovery-cover__facts">
          <div>
            <dt>Questionnaire</dt>
            <dd>{workspace.template.name}</dd>
          </div>
          <div>
            <dt>Published version</dt>
            <dd>v{workspace.template.version}</dd>
          </div>
          <div>
            <dt>Confirmed</dt>
            <dd>
              <time dateTime={workspace.template.confirmedAt}>
                {dateFormatter.format(new Date(workspace.template.confirmedAt))}
              </time>
            </dd>
          </div>
          <div>
            <dt>Public mode</dt>
            <dd>
              <StatusBadge tone="planned">Read-only</StatusBadge>
            </dd>
          </div>
        </dl>
      </header>

      <nav className="discovery-switcher" aria-label="Discovery views">
        <Link aria-current="page" href="./discovery">
          Questionnaire & requirements
        </Link>
        <Link href="./discovery/process">Process map</Link>
      </nav>

      <section
        className="discovery-summary"
        aria-label="Discovery evidence summary"
      >
        <p>
          <strong>{workspace.summary.confirmedResponses}</strong> confirmed
          responses
        </p>
        <p>
          <strong>{workspace.summary.clarificationCount}</strong> clarification
          open
        </p>
        <p>
          <strong>{workspace.summary.requirementCount}</strong> requirements
        </p>
        <p data-alert={workspace.summary.uncoveredCount > 0}>
          <strong>{workspace.summary.uncoveredCount}</strong> without UAT
          coverage
        </p>
      </section>

      <section
        className="discovery-section"
        aria-labelledby="response-register-title"
      >
        <header className="discovery-section__heading">
          <div>
            <h2 id="response-register-title">Response register</h2>
            <p>
              Logical questionnaire order, including clarification and
              superseded evidence.
            </p>
          </div>
          <StatusBadge tone="ready">Versioned evidence</StatusBadge>
        </header>
        <ol className="response-register">
          {workspace.responses.map((response) => (
            <li id={`response-${response.id}`} key={response.id}>
              <article>
                <header>
                  <div>
                    <p>{response.section}</p>
                    <h3>{response.question}</h3>
                  </div>
                  <StatusBadge tone={responseTone(response.state)}>
                    {responseLabel(response.state)}
                  </StatusBadge>
                </header>
                <ResponseEditor
                  answer={response.answer}
                  canEdit={false}
                  id={response.id}
                  state={response.state}
                />
                {response.clarification ? (
                  <aside className="clarification-note">
                    <strong>Clarification requested</strong>
                    <p>{response.clarification}</p>
                  </aside>
                ) : null}
                {response.state === 'superseded' ? (
                  <p className="response-history-note">
                    Preserved historical answer · responded{' '}
                    <time dateTime={response.respondedAt}>
                      {dateFormatter.format(new Date(response.respondedAt))}
                    </time>
                  </p>
                ) : null}
              </article>
            </li>
          ))}
        </ol>
      </section>

      <section
        className="discovery-section"
        aria-labelledby="requirement-ledger-title"
      >
        <header className="discovery-section__heading">
          <div>
            <h2 id="requirement-ledger-title">Confirmed requirements</h2>
            <p>
              Ownership, acceptance evidence, source, and downstream coverage.
            </p>
          </div>
          {workspace.summary.uncoveredCount > 0 ? (
            <StatusBadge tone="risk">
              {workspace.summary.uncoveredCount} coverage gaps
            </StatusBadge>
          ) : (
            <StatusBadge tone="ready">Covered</StatusBadge>
          )}
        </header>
        <ol className="requirement-ledger">
          {workspace.requirements.map((requirement) => (
            <li
              id={`requirement-${requirement.key.toLowerCase()}`}
              key={requirement.id}
            >
              <article>
                <header>
                  <div className="requirement-ledger__identity">
                    <span>{requirement.key}</span>
                    <h3>{requirement.statement}</h3>
                  </div>
                  <StatusBadge tone={requirement.uncovered ? 'risk' : 'ready'}>
                    {requirement.uncovered
                      ? 'UAT coverage missing'
                      : `${requirement.uatCoverageCount} UAT ${requirement.uatCoverageCount === 1 ? 'case' : 'cases'}`}
                  </StatusBadge>
                </header>
                <div className="requirement-ledger__body">
                  <section>
                    <h4>Acceptance criteria</h4>
                    <p>{requirement.acceptanceCriteria}</p>
                  </section>
                  <dl>
                    <div>
                      <dt>Owner</dt>
                      <dd>{requirement.owner}</dd>
                    </div>
                    <div>
                      <dt>Priority</dt>
                      <dd>{requirement.priority}</dd>
                    </div>
                    <div>
                      <dt>Source</dt>
                      <dd>
                        <Link
                          href={`#response-${requirement.sourceResponseId}`}
                        >
                          {requirement.sourceQuestion}
                        </Link>
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default async function ProjectDiscoveryPage({
  params,
}: PageProps<'/projects/[projectSlug]/discovery'>) {
  const { projectSlug } = await params;
  const result = await getPublicDiscovery(projectSlug);

  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error(
      'The project discovery workspace is temporarily unavailable.',
    );
  }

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
          current="discovery"
        />
        <article className="project-page discovery-page">
          <DiscoveryContent workspace={result.workspace} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
