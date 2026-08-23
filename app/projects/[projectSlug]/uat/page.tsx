import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildUatWorkspace } from '@/modules/uat/workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics UAT workspace',
  description:
    'Requirement-linked UAT cases, immutable results, and reconciled coverage.',
};
export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function UatPage({
  params,
}: PageProps<'/projects/[projectSlug]/uat'>) {
  const { projectSlug } = await params;
  const workspace = buildUatWorkspace(projectSlug);
  if (!workspace) notFound();
  const passed = workspace.uat.results.filter(
    ({ outcome }) => outcome === 'passed',
  ).length;
  const failed = workspace.uat.results.filter(
    ({ outcome }) => outcome === 'failed',
  ).length;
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
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="uat"
        />
        <article className="project-page uat-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/integrations`}>
                Integration readiness
              </Link>
              <span>Requirement-linked acceptance</span>
              <h1>Eighteen cases. No coverage guesswork.</h1>
              <p>
                Every UAT case names its owner, synthetic data, steps, expected
                result, and requirement link before a result event can be
                recorded.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Suite</dt>
                <dd>v{workspace.uat.suite.version}</dd>
              </div>
              <div>
                <dt>Cases</dt>
                <dd>{workspace.uat.cases.length}</dd>
              </div>
              <div>
                <dt>Coverage</dt>
                <dd>
                  <StatusBadge tone="ready">Reconciled</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>

          <section className="uat-run-strip" aria-label="Current UAT run">
            <p>
              <span>Recorded</span>
              <strong>{workspace.uat.results.length} / 18</strong>
            </p>
            <p>
              <span>Passed</span>
              <strong>{passed}</strong>
            </p>
            <p>
              <span>Failed</span>
              <strong>{failed}</strong>
            </p>
            <p>
              <span>Not run</span>
              <strong>{18 - workspace.uat.results.length}</strong>
            </p>
          </section>

          <section className="data-section" aria-labelledby="coverage-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="coverage-title">Requirement coverage</h2>
                <p>
                  Case totals reconcile to 18 links. A case without a
                  requirement would need an explicit approved exception.
                </p>
              </div>
              <StatusBadge tone="ready">18 linked · 0 exceptions</StatusBadge>
            </header>
            <ol className="coverage-ledger">
              {workspace.coverage.map((item) => {
                const requirement = workspace.uat.requirements.find(
                  ({ id }) => id === item.requirementId,
                )!;
                return (
                  <li key={item.requirementId}>
                    <strong>{requirement.key}</strong>
                    <span>{item.caseCount} cases</span>
                    <small>{requirement.statement}</small>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="data-section" aria-labelledby="cases-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="cases-title">Acceptance case register</h2>
                <p>
                  The first six cases are expanded; the full 18-case suite
                  remains counted and covered above.
                </p>
              </div>
            </header>
            <ol className="uat-case-ledger">
              {workspace.uat.cases.slice(0, 6).map((testCase, index) => {
                const result = workspace.uat.results.find(
                  ({ caseId }) => caseId === testCase.id,
                );
                const requirement = workspace.uat.requirements.find(
                  ({ id }) => id === testCase.requirementIds[0],
                );
                return (
                  <li key={testCase.id}>
                    <article>
                      <header>
                        <div>
                          <span>
                            UAT-{String(index + 1).padStart(2, '0')} ·{' '}
                            {requirement?.key}
                          </span>
                          <h3>{testCase.title}</h3>
                        </div>
                        <StatusBadge
                          tone={
                            result?.outcome === 'failed'
                              ? 'blocked'
                              : result?.outcome === 'passed'
                                ? 'ready'
                                : 'planned'
                          }
                        >
                          {result?.outcome ?? 'not run'}
                        </StatusBadge>
                      </header>
                      <dl>
                        <div>
                          <dt>Owner</dt>
                          <dd>{testCase.owner}</dd>
                        </div>
                        <div>
                          <dt>Test data</dt>
                          <dd>{testCase.testData}</dd>
                        </div>
                        <div>
                          <dt>Expected</dt>
                          <dd>{testCase.expected}</dd>
                        </div>
                      </dl>
                      <ol>
                        {testCase.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </article>
                  </li>
                );
              })}
            </ol>
            <p className="mapping-editor-link">
              <Link href={`/projects/${projectSlug}/uat/defects`}>
                Inspect defects, retests, and exceptions →
              </Link>
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
