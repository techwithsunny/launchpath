import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildIntegrationWorkspace } from '@/modules/integrations/readiness-workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics integration readiness',
  description:
    'Deterministic contract fixtures and evidence-led integration readiness.',
};
export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function IntegrationsPage({
  params,
}: PageProps<'/projects/[projectSlug]/integrations'>) {
  const { projectSlug } = await params;
  const workspace = buildIntegrationWorkspace(projectSlug);
  if (!workspace) notFound();
  const ready = workspace.integrations.filter(
    ({ readiness }) => readiness.status === 'ready',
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
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="integrations"
        />
        <article className="project-page integration-page">
          <header className="mapping-cover integration-cover">
            <div>
              <Link href={`/projects/${projectSlug}`}>
                Juniper Metrics overview
              </Link>
              <span>Integration readiness workspace</span>
              <h1>Contracts fail safely before go-live.</h1>
              <p>
                Critical API and webhook paths earn Ready through deterministic
                fixtures, complete evidence, and visible retry and idempotency
                behavior.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Critical integrations</dt>
                <dd>{workspace.integrations.length}</dd>
              </div>
              <div>
                <dt>Ready</dt>
                <dd>{ready}</dd>
              </div>
              <div>
                <dt>Blocked</dt>
                <dd>{workspace.integrations.length - ready}</dd>
              </div>
            </dl>
          </header>

          <section className="data-section" aria-labelledby="integration-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="integration-title">Inventory and readiness</h2>
                <p>
                  No credential values are stored. Every credential check points
                  only to a fictional secret-manager alias.
                </p>
              </div>
              <StatusBadge tone="blocked">1 required check missing</StatusBadge>
            </header>
            <ol className="integration-ledger">
              {workspace.integrations.map((integration) => (
                <li key={integration.id}>
                  <article>
                    <header>
                      <div>
                        <span>
                          {integration.kind} · fixture v
                          {integration.fixtureVersion}
                        </span>
                        <h3>{integration.name}</h3>
                        <p>{integration.owner} · critical</p>
                      </div>
                      <StatusBadge
                        tone={
                          integration.readiness.status === 'ready'
                            ? 'ready'
                            : 'blocked'
                        }
                      >
                        {integration.readiness.status}
                      </StatusBadge>
                    </header>
                    <div className="integration-columns">
                      <section aria-labelledby={`${integration.id}-checks`}>
                        <h4 id={`${integration.id}-checks`}>
                          Readiness checklist
                        </h4>
                        <ul className="check-ledger">
                          {integration.checks.map((check) => (
                            <li
                              data-passed={check.passed ? '' : undefined}
                              key={check.id}
                            >
                              <strong>{check.label}</strong>
                              <span>
                                {check.passed ? 'Passed' : 'Required · missing'}
                              </span>
                              <small>{check.evidence}</small>
                            </li>
                          ))}
                        </ul>
                      </section>
                      <section aria-labelledby={`${integration.id}-tests`}>
                        <h4 id={`${integration.id}-tests`}>
                          Contract fixtures
                        </h4>
                        <ul className="contract-ledger">
                          {integration.tests.map((test) => (
                            <li key={test.scenario}>
                              <span>{test.scenario.replaceAll('-', ' ')}</span>
                              <strong>
                                {test.attempts} attempt
                                {test.attempts === 1 ? '' : 's'}
                              </strong>
                              <small>
                                {test.evidence}
                                {test.idempotencyKey
                                  ? ` Key: ${test.idempotencyKey}.`
                                  : ''}
                              </small>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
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
