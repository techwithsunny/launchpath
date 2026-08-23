import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { buildSignOffWorkspace } from '@/modules/uat/sign-off-workspace';

export const metadata: Metadata = {
  title: 'Juniper Metrics sign-off record',
  description:
    'Explicit, versioned customer and implementation acceptance evidence.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

export default async function SignOffPage({
  params,
}: PageProps<'/projects/[projectSlug]/uat/sign-off'>) {
  const { projectSlug } = await params;
  const workspace = buildSignOffWorkspace(projectSlug);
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
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="uat"
        />
        <article className="project-page signoff-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/uat/defects`}>
                Defects and retests
              </Link>
              <span>Formal UAT acceptance</span>
              <h1>Acceptance is stated. Never inferred.</h1>
              <p>
                Configured roles sign an exact scope version, known-issue list,
                and readiness policy. Later material change invalidates only the
                affected signature.
              </p>
              <p className="fictional-notice">{workspace.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Required signers</dt>
                <dd>{workspace.requiredSigners.length}</dd>
              </div>
              <div>
                <dt>Current signatures</dt>
                <dd>
                  {
                    workspace.gate.signers.filter(({ current }) => current)
                      .length
                  }
                </dd>
              </div>
              <div>
                <dt>Acceptance gate</dt>
                <dd>
                  <StatusBadge tone="ready">Complete</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>

          <section className="signoff-policy" aria-labelledby="policy-title">
            <div>
              <span>Policy</span>
              <strong id="policy-title">{workspace.policy.version}</strong>
            </div>
            <div>
              <span>Scope version</span>
              <strong>v{workspace.policy.currentScopeVersion}</strong>
            </div>
            <div>
              <span>Known issues</span>
              <strong>{workspace.knownIssues.length} disclosed</strong>
            </div>
          </section>

          <section className="data-section" aria-labelledby="signers-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="signers-title">Required signer record</h2>
                <p>
                  A test result or deadline cannot satisfy this register. Each
                  current signature is an explicit event.
                </p>
              </div>
              <StatusBadge tone="ready">All required roles current</StatusBadge>
            </header>
            <ol className="signer-ledger">
              {workspace.gate.signers.map(({ requirement, current, event }) => (
                <li key={requirement.id}>
                  <article>
                    <header>
                      <div>
                        <span>Configured signer</span>
                        <h3>{requirement.role}</h3>
                      </div>
                      <StatusBadge tone={current ? 'ready' : 'blocked'}>
                        {current ? 'Current' : 'Required'}
                      </StatusBadge>
                    </header>
                    <blockquote>{event?.statement}</blockquote>
                    <dl>
                      <div>
                        <dt>Signed scope</dt>
                        <dd>v{event?.scopeVersion}</dd>
                      </div>
                      <div>
                        <dt>Readiness policy</dt>
                        <dd>{event?.readinessPolicyVersion}</dd>
                      </div>
                      <div>
                        <dt>Signed at</dt>
                        <dd>
                          <time dateTime={event?.occurredAt}>
                            23 Aug 2026 · {event?.occurredAt.slice(11, 16)} UTC
                          </time>
                        </dd>
                      </div>
                      <div>
                        <dt>Known issues</dt>
                        <dd>{event?.knownIssueIds.length} disclosed</dd>
                      </div>
                    </dl>
                    <p className="signer-scope">
                      Acceptance scope · {requirement.scope.join(' · ')}
                    </p>
                  </article>
                </li>
              ))}
            </ol>
          </section>

          <section className="data-section" aria-labelledby="history-title">
            <header className="scope-section__heading">
              <div>
                <h2 id="history-title">Superseding history</h2>
                <p>
                  Scope version 3 changed data-migration acceptance after the
                  first customer signature; the affected event was retained and
                  replaced explicitly.
                </p>
              </div>
              <StatusBadge tone="decision">Append-only</StatusBadge>
            </header>
            <ol className="signoff-history">
              {workspace.events.slice(0, 3).map((event) => (
                <li key={event.id}>
                  <span>{event.occurredAt.slice(11, 16)} UTC</span>
                  <strong>{event.outcome}</strong>
                  <p>{event.statement}</p>
                  <small>
                    Scope v{event.scopeVersion} · {event.signerRole}
                  </small>
                </li>
              ))}
            </ol>
          </section>
          <p className="uat-next-link">
            <Link href={`/projects/${projectSlug}/go-live`}>
              Open go-live readiness →
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
