import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type { ScopeWorkspace } from '@/modules/scope/workspace';

import { getPublicScope } from './data';

export const metadata: Metadata = {
  title: 'Juniper Metrics scope baseline',
  description:
    'Immutable scope baseline, requirement coverage, and approved change evidence for the fictional Juniper Metrics implementation.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function scopeTone(type: ScopeWorkspace['items'][number]['type']): StatusTone {
  if (type === 'in-scope') return 'ready';
  if (type === 'out-of-scope') return 'blocked';
  if (type === 'constraint') return 'risk';
  return 'planned';
}

function ScopeContent({ workspace }: Readonly<{ workspace: ScopeWorkspace }>) {
  return (
    <>
      <header className="scope-cover">
        <div>
          <Link href={`/projects/${workspace.projectSlug}`}>
            {workspace.customerName} overview
          </Link>
          <h1>Scope baseline</h1>
          <p>
            The published delivery boundary is versioned and immutable. Changes
            create a new baseline with approval evidence.
          </p>
          <p className="fictional-notice">{workspace.fictionalNotice}</p>
        </div>
        <dl>
          <div>
            <dt>Current version</dt>
            <dd>v{workspace.currentBaseline.version}</dd>
          </div>
          <div>
            <dt>Published</dt>
            <dd>
              <time dateTime={workspace.currentBaseline.publishedAt}>
                {dateFormatter.format(
                  new Date(workspace.currentBaseline.publishedAt),
                )}
              </time>
            </dd>
          </div>
          <div>
            <dt>Record state</dt>
            <dd>
              <StatusBadge tone="ready">Immutable</StatusBadge>
            </dd>
          </div>
        </dl>
      </header>

      <nav className="scope-switcher" aria-label="Scope and decision views">
        <Link aria-current="page" href="./scope-decisions">
          Scope & change control
        </Link>
        <Link href="./scope-decisions/decisions">Decision log</Link>
      </nav>

      <section className="scope-summary" aria-label="Scope coverage summary">
        <p>
          <strong>{workspace.summary.inScopeCount}</strong> in scope
        </p>
        <p>
          <strong>{workspace.summary.itemCount}</strong> baseline items
        </p>
        <p>
          <strong>{workspace.summary.coveredRequirementCount}</strong> of{' '}
          {workspace.summary.requirementCount} requirements covered
        </p>
        <p>
          <strong>{workspace.history.length}</strong> retained versions
        </p>
      </section>

      <section className="scope-section" aria-labelledby="scope-ledger-title">
        <header className="scope-section__heading">
          <div>
            <h2 id="scope-ledger-title">Published delivery boundary</h2>
            <p>Every in-scope record carries accountable ownership.</p>
          </div>
          <StatusBadge tone="ready">
            Baseline v{workspace.currentBaseline.version}
          </StatusBadge>
        </header>
        <ol className="scope-ledger">
          {workspace.items.map((item) => (
            <li id={`scope-item-${item.key.toLowerCase()}`} key={item.id}>
              <article>
                <header>
                  <div>
                    <span>{item.key}</span>
                    <h3>{item.statement}</h3>
                  </div>
                  <StatusBadge tone={scopeTone(item.type)}>
                    {item.type.replaceAll('-', ' ')}
                  </StatusBadge>
                </header>
                <div className="scope-ledger__details">
                  <dl>
                    <div>
                      <dt>Owner</dt>
                      <dd>
                        {item.owner ?? item.ownerException ?? 'Not required'}
                      </dd>
                    </div>
                    <div>
                      <dt>Requirement coverage</dt>
                      <dd>
                        {item.requirements.length === 0 ? (
                          'No linked requirement'
                        ) : (
                          <span className="scope-requirement-links">
                            {item.requirements.map((requirement) => (
                              <Link
                                href={`../discovery/#requirement-${requirement.key.toLowerCase()}`}
                                key={requirement.key}
                                title={requirement.statement}
                              >
                                {requirement.key}
                              </Link>
                            ))}
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <section className="scope-section" aria-labelledby="change-control-title">
        <header className="scope-section__heading">
          <div>
            <h2 id="change-control-title">Change control</h2>
            <p>Approved changes bridge immutable baseline versions.</p>
          </div>
        </header>
        <ol className="change-ledger">
          {workspace.changes.map((change) => (
            <li key={change.key}>
              <article>
                <header>
                  <div>
                    <span>{change.key}</span>
                    <h3>{change.reason}</h3>
                  </div>
                  <StatusBadge tone="ready">Approved</StatusBadge>
                </header>
                <div
                  className="baseline-bridge"
                  aria-label="Baseline version change"
                >
                  <span>Baseline v{change.sourceVersion}</span>
                  <span aria-hidden="true">→</span>
                  <strong>Baseline v{change.resultingVersion}</strong>
                </div>
                <dl className="change-impact">
                  <div>
                    <dt>Schedule</dt>
                    <dd>+{change.scheduleImpactDays} days</dd>
                  </div>
                  <div>
                    <dt>Effort</dt>
                    <dd>{change.effortImpact}</dd>
                  </div>
                  <div>
                    <dt>Risk</dt>
                    <dd>{change.riskImpact}</dd>
                  </div>
                  <div>
                    <dt>Owner</dt>
                    <dd>{change.owner}</dd>
                  </div>
                </dl>
                <blockquote>
                  <p>{change.statement}</p>
                  <footer>
                    {change.approver} ·{' '}
                    <time dateTime={change.decidedAt}>
                      {dateFormatter.format(new Date(change.decidedAt))}
                    </time>
                  </footer>
                </blockquote>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <aside className="baseline-history">
        <h2>Baseline history</h2>
        <ol>
          {workspace.history.map((baseline) => (
            <li key={baseline.id}>
              <strong>Version {baseline.version}</strong>
              <StatusBadge
                tone={baseline.status === 'published' ? 'ready' : 'planned'}
              >
                {baseline.status}
              </StatusBadge>
              <time dateTime={baseline.publishedAt}>
                {dateFormatter.format(new Date(baseline.publishedAt))}
              </time>
            </li>
          ))}
        </ol>
      </aside>
    </>
  );
}

export default async function ScopeDecisionsPage({
  params,
}: PageProps<'/projects/[projectSlug]/scope-decisions'>) {
  const { projectSlug } = await params;
  const result = await getPublicScope(projectSlug);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error('The project scope baseline is temporarily unavailable.');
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
          current="scope-decisions"
        />
        <article className="project-page scope-page">
          <ScopeContent workspace={result.workspace} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
