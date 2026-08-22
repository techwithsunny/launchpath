import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type {
  ProcessMapWorkspace,
  ProcessStepView,
} from '@/modules/discovery/process-map';

import { getPublicProcessMap } from './data';

export const metadata: Metadata = {
  title: 'Juniper Metrics process map',
  description:
    'Accessible current- and future-state lead-to-renewal process evidence for the fictional Juniper Metrics implementation.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function ProcessStep({ step }: Readonly<{ step: ProcessStepView }>) {
  return (
    <li>
      <article className="process-step">
        <header>
          <span aria-label={`Stage ${step.position}`}>{step.position}</span>
          <div>
            <h3>{step.name}</h3>
            <p>{step.actor}</p>
          </div>
        </header>
        <dl>
          <div>
            <dt>Input</dt>
            <dd>{step.inputs.join(', ')}</dd>
          </div>
          <div>
            <dt>Output</dt>
            <dd>{step.outputs.join(', ')}</dd>
          </div>
          <div>
            <dt>Systems</dt>
            <dd>{step.systems.join(', ')}</dd>
          </div>
        </dl>
        {step.painPoints.length > 0 ? (
          <div className="process-step__pain">
            <strong>Pain point</strong>
            <p>{step.painPoints.join(' ')}</p>
          </div>
        ) : null}
        <div className="process-step__future">
          <strong>Future-state note</strong>
          <p>{step.futureStateNote}</p>
        </div>
        <div className="process-step__links" aria-label="Linked requirements">
          {step.requirements.map((requirement) => (
            <Link
              href={`../#requirement-${requirement.key.toLowerCase()}`}
              key={requirement.key}
              title={requirement.statement}
            >
              {requirement.key}
            </Link>
          ))}
        </div>
      </article>
    </li>
  );
}

function ProcessContent({
  workspace,
}: Readonly<{ workspace: ProcessMapWorkspace }>) {
  return (
    <>
      <header className="process-cover">
        <div>
          <Link href="../">Discovery evidence</Link>
          <h1>{workspace.mapName}</h1>
          <p>
            A structured comparison from first lead evidence to an accountable
            renewal decision—usable in reading order without drag-and-drop.
          </p>
        </div>
        <dl>
          <div>
            <dt>Map version</dt>
            <dd>v{workspace.version}</dd>
          </div>
          <div>
            <dt>Confirmed</dt>
            <dd>
              <time dateTime={workspace.confirmedAt}>
                {dateFormatter.format(new Date(workspace.confirmedAt))}
              </time>
            </dd>
          </div>
          <div>
            <dt>Interaction</dt>
            <dd>Ordered lists and links</dd>
          </div>
        </dl>
      </header>

      <nav className="discovery-switcher" aria-label="Discovery views">
        <Link href="../">Questionnaire & requirements</Link>
        <Link aria-current="page" href="./">
          Process map
        </Link>
      </nav>

      <div className="process-lanes">
        <section aria-labelledby="current-process-title">
          <header className="process-lane__heading">
            <div>
              <h2 id="current-process-title">Current state</h2>
              <p>Confirmed workflow and observed pain points.</p>
            </div>
            <StatusBadge tone="risk">
              {workspace.current.length} stages
            </StatusBadge>
          </header>
          <ol>
            {workspace.current.map((step) => (
              <ProcessStep key={step.id} step={step} />
            ))}
          </ol>
        </section>

        <section aria-labelledby="future-process-title">
          <header className="process-lane__heading">
            <div>
              <h2 id="future-process-title">Future state</h2>
              <p>Designed RelayCRM flow and requirement trace.</p>
            </div>
            <StatusBadge tone="ready">
              {workspace.future.length} stages
            </StatusBadge>
          </header>
          <ol>
            {workspace.future.map((step) => (
              <ProcessStep key={step.id} step={step} />
            ))}
          </ol>
        </section>
      </div>

      <aside
        className="process-history"
        aria-labelledby="process-history-title"
      >
        <div>
          <StatusBadge tone="planned">Revision history</StatusBadge>
          <h2 id="process-history-title">Removed stages remain reviewable</h2>
        </div>
        <ol>
          {workspace.history.map((revision) => (
            <li key={`${revision.stepName}-${revision.occurredAt}`}>
              <strong>{revision.stepName}</strong>
              <p>{revision.reason}</p>
              <span>
                Previous position {revision.previousSortOrder} ·{' '}
                <time dateTime={revision.occurredAt}>
                  {dateFormatter.format(new Date(revision.occurredAt))}
                </time>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </>
  );
}

export default async function ProjectProcessPage({
  params,
}: PageProps<'/projects/[projectSlug]/discovery/process'>) {
  const { projectSlug } = await params;
  const result = await getPublicProcessMap(projectSlug);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error('The project process map is temporarily unavailable.');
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
        <article className="project-page process-page">
          <ProcessContent workspace={result.workspace} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
