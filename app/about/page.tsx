import type { Metadata } from 'next';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { StatusBadge } from '@/components/ui/status-badge';

export const metadata: Metadata = {
  title: 'About this build',
  description:
    'What exists in LaunchPath today, what is planned, and how the portfolio build stays honest.',
};

const foundations = [
  ['Repository', 'Private GitHub repository with locked CI checks'],
  ['Domain', 'Typed contracts and deterministic transition guards'],
  ['Data', 'Workspace-scoped PostgreSQL schema and atomic audit writes'],
  ['Interface', 'Responsive shell and accessible shared primitives'],
] as const;

export default function AboutPage() {
  return (
    <div className="site-frame">
      <GlobalHeader current="about" />
      <main className="about-page" id="main-content">
        <header className="about-intro">
          <StatusBadge tone="progress">Active build · WP-1.1</StatusBadge>
          <h1>Built in public logic, before public claims.</h1>
          <p>
            LaunchPath is a portfolio product in active development. Its source
            of truth, delivery sequence, architecture decisions, policies, and
            tests are treated as part of the product—not an appendix added at
            release time.
          </p>
        </header>

        <section className="build-ledger" aria-labelledby="foundation-title">
          <div className="section-heading">
            <h2 id="foundation-title">What exists in this branch</h2>
            <p>
              Each statement maps to implementation and verification in the
              repository.
            </p>
          </div>
          <dl>
            {foundations.map(([term, description]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{description}</dd>
                <StatusBadge tone="ready">Implemented</StatusBadge>
              </div>
            ))}
          </dl>
        </section>

        <section className="about-columns">
          <div>
            <h2>What is deliberately absent</h2>
            <p>
              There are no live customer records, credentials, external-system
              mutations, paid model calls, or invented success metrics. The
              Juniper Metrics project remains planned until WP-1.2 seeds it and
              proves its totals.
            </p>
          </div>
          <div>
            <h2>How decisions are made</h2>
            <p>
              The specification owns product and technical behaviour; the
              roadmap owns delivery order. Domain rules remain pure, runtime
              boundaries are validated, and readiness transitions are versioned
              deterministic policies.
            </p>
          </div>
        </section>

        <section className="about-actions" aria-labelledby="inspect-title">
          <div>
            <h2 id="inspect-title">Inspect the interface contract.</h2>
            <p>
              The component room demonstrates status, panels, tabs, drawers,
              dialogs, forms, tables, and honest empty and error states.
            </p>
          </div>
          <Link className="button button--primary" href="/about/interface">
            Open the component room <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
