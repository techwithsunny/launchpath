import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildValidationWorkbench } from '@/modules/data-migration/validation-workbench';

export const metadata: Metadata = {
  title: 'Juniper Metrics validation workbench',
  description:
    'Bounded validation runs, reproducible issue counts, and safe row previews.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function ValidationPage({
  params,
}: PageProps<'/projects/[projectSlug]/data-migration/validation'>) {
  const { projectSlug } = await params;
  const workbench = buildValidationWorkbench(projectSlug);
  if (!workbench) notFound();
  const { validation } = workbench;
  const counts = validation.issues.reduce(
    (result, issue) => ({
      ...result,
      [issue.severity]: result[issue.severity] + 1,
    }),
    { warning: 0, error: 0, blocker: 0 },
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
          current="data-migration"
        />
        <article className="project-page data-page validation-page">
          <header className="mapping-cover validation-cover">
            <div>
              <Link href={`/projects/${projectSlug}/data-migration/mappings`}>
                Mapping editor
              </Link>
              <span>Bounded validation run</span>
              <h1>Issues you can count twice.</h1>
              <p>
                Reproducible validators turn transformed rows into aggregated
                findings, safe previews, and explicit dispositions.
              </p>
              <p className="fictional-notice">{workbench.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Input</dt>
                <dd>{validation.run.inputRows} rows</dd>
              </div>
              <div>
                <dt>Issues</dt>
                <dd>{validation.issues.length}</dd>
              </div>
              <div>
                <dt>Validator</dt>
                <dd>v{validation.run.validatorVersion}</dd>
              </div>
            </dl>
          </header>

          <section className="validation-summary" aria-label="Issue totals">
            {(['blocker', 'error', 'warning'] as const).map((severity) => (
              <p key={severity}>
                <span>{severity}</span>
                <strong>{counts[severity]}</strong>
              </p>
            ))}
            <p>
              <span>Duration</span>
              <strong>{validation.run.durationMs} ms</strong>
            </p>
          </section>

          <section className="data-section" aria-labelledby="issue-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="issue-title">Issue workbench</h2>
                <p>
                  Filter dimensions remain visible in every record: severity,
                  disposition, field, row, and mapping-rule context.
                </p>
              </div>
              <StatusBadge tone="risk">2 errors</StatusBadge>
            </header>
            <div className="issue-filters" aria-label="Active issue filters">
              <span>All severities</span>
              <span>All dispositions</span>
              <span>deal · mapping v1</span>
            </div>
            <ol className="issue-ledger">
              {validation.issues.map((issue) => (
                <li key={`${issue.field}-${issue.rowNumber}`}>
                  <article>
                    <header>
                      <div>
                        <span>
                          Row {issue.rowNumber} · {issue.field}
                        </span>
                        <h3>{issue.message}</h3>
                      </div>
                      <StatusBadge
                        tone={issue.severity === 'error' ? 'risk' : 'decision'}
                      >
                        {issue.severity}
                      </StatusBadge>
                    </header>
                    <dl>
                      <div>
                        <dt>Safe preview</dt>
                        <dd>
                          <code>{issue.safeValue}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>Disposition</dt>
                        <dd>{issue.disposition}</dd>
                      </div>
                      <div>
                        <dt>Rule link</dt>
                        <dd>{issue.ruleKind} validator → mapping v1</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          </section>

          <aside className="execution-note">
            <div>
              <h2>Execution envelope</h2>
              <p>{validation.memoryNote}</p>
            </div>
            <dl>
              <div>
                <dt>Row cap</dt>
                <dd>{workbench.limits.maxRows.toLocaleString('en-GB')}</dd>
              </div>
              <div>
                <dt>Preview cap</dt>
                <dd>{workbench.limits.previewRows}</dd>
              </div>
            </dl>
          </aside>
          <p className="mapping-editor-link">
            <Link
              href={`/projects/${projectSlug}/data-migration/reconciliation`}
            >
              Review reconciliation and approval →
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
