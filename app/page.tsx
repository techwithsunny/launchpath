import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { StatusBadge } from '@/components/ui/status-badge';

const evidenceStages = [
  {
    number: '01',
    title: 'Discovery confirms the need',
    detail: 'Source, owner, acceptance criteria',
  },
  {
    number: '02',
    title: 'Scope records the decision',
    detail: 'Baseline, rationale, approval history',
  },
  {
    number: '03',
    title: 'Delivery produces evidence',
    detail: 'Mappings, integration checks, UAT retests',
  },
  {
    number: '04',
    title: 'Rules explain readiness',
    detail: 'Weighted checks, gates, sign-offs',
  },
] as const;

const productMoves = [
  {
    marker: 'Trace',
    title: 'Keep the reason attached to the work.',
    body: 'Requirements stay connected to scope, configuration, test coverage, training, and the decision history that shaped them.',
  },
  {
    marker: 'Prove',
    title: 'Make completed mean evidenced.',
    body: 'Migration previews reconcile, integration checks retain their results, and a failed UAT case cannot quietly become a pass.',
  },
  {
    marker: 'Decide',
    title: 'Show the gate, not just the score.',
    body: 'Versioned policy calculates readiness deterministically and keeps critical blockers visible when an average looks healthy.',
  },
] as const;

export default function Home() {
  return (
    <div className="site-frame">
      <GlobalHeader current="product" />
      <main id="main-content">
        <section className="landing-hero" aria-labelledby="page-title">
          <div className="landing-hero__copy">
            <h1 id="page-title">Every go-live claim should have receipts.</h1>
            <p>
              LaunchPath connects customer requirements to the decisions,
              delivery evidence, retests, and approvals that make SaaS
              implementation readiness defensible.
            </p>
            <div className="button-row">
              <Link
                className="button button--primary"
                href="/projects/juniper-metrics"
              >
                Explore the Juniper rollout
                <span aria-hidden="true">↗</span>
              </Link>
              <Link className="text-link" href="/about">
                About this build <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="availability-note">
              Juniper Metrics is a complete fictional, synthetic rollout. Its
              canonical public records are read-only.
            </p>
          </div>

          <div
            className="evidence-spine"
            aria-label="LaunchPath evidence model"
          >
            <div className="evidence-spine__header">
              <span>Implementation evidence</span>
              <StatusBadge tone="planned">Product model</StatusBadge>
            </div>
            <ol>
              {evidenceStages.map((stage) => (
                <li key={stage.number}>
                  <span className="evidence-spine__number" aria-hidden="true">
                    {stage.number}
                  </span>
                  <span>
                    <strong>{stage.title}</strong>
                    <small>{stage.detail}</small>
                  </span>
                  <span className="evidence-spine__mark" aria-hidden="true">
                    ✓
                  </span>
                </li>
              ))}
            </ol>
            <p>
              Rules decide. AI may assist later, but it never owns a readiness
              transition.
            </p>
          </div>
        </section>

        <section className="product-story" aria-labelledby="story-title">
          <div className="section-heading">
            <h2 id="story-title">
              From a stated need to a decision you can defend.
            </h2>
            <p>
              The work stays readable as a project narrative first. Dense data
              appears only where comparison and reconciliation need it.
            </p>
          </div>
          <div className="product-story__steps">
            {productMoves.map((move, index) => (
              <article key={move.marker}>
                <span className="product-story__index">
                  {String(index + 1).padStart(2, '0')} / {move.marker}
                </span>
                <h3>{move.title}</h3>
                <p>{move.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="safety-band"
          id="data-safety"
          aria-labelledby="safety-title"
        >
          <div>
            <h2 id="safety-title">
              A public demo with a hard safety boundary.
            </h2>
            <p>
              LaunchPath uses only visibly fictional, synthetic records. The
              public experience cannot contact customer systems, store live
              credentials, send messages, or execute a production migration.
            </p>
          </div>
          <dl>
            <div>
              <dt>Canonical seeds</dt>
              <dd>Read-only</dd>
            </div>
            <div>
              <dt>External systems</dt>
              <dd>Never called</dd>
            </div>
            <div>
              <dt>Readiness decisions</dt>
              <dd>Deterministic</dd>
            </div>
          </dl>
        </section>

        <section className="build-note" aria-labelledby="build-title">
          <div>
            <StatusBadge tone="progress">WP-1.2 in this branch</StatusBadge>
            <h2 id="build-title">The foundation is inspectable.</h2>
          </div>
          <p>
            Strict domain policies, PostgreSQL workspace boundaries, audited
            transactions, locked dependencies, and shared interface primitives
            are already part of the repository. The Juniper overview derives its
            figures from deterministic seed records rather than placeholder
            metrics.
          </p>
          <Link className="text-link" href="/about">
            Inspect the build record <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
