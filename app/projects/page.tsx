import type { Metadata } from 'next';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { northstarFreightSeed } from '@/fixtures/northstar-freight';
import { northstarCurrentReadiness } from '@/fixtures/northstar-readiness';

export const metadata: Metadata = {
  title: 'Demo projects',
  description:
    'Explore fictional, read-only SaaS implementation projects in LaunchPath.',
};

export default function ProjectsPage() {
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-index" id="main-content">
        <header className="project-index__heading">
          <h1>Demo implementation projects</h1>
          <p>
            Explore a complete fictional rollout without an account. Canonical
            records are read-only and every company, person, date, and outcome
            is synthetic.
          </p>
        </header>

        <section
          className="project-directory"
          aria-label="Available demo projects"
        >
          <article>
            <div>
              <h2>{juniperMetricsSeed.customer.name}</h2>
              <p>{juniperMetricsSeed.project.objective}</p>
              <div className="project-directory__meta">
                <span>{juniperMetricsSeed.project.product}</span>
                <span>Target 14 Sep 2026</span>
                <StatusBadge tone="risk">Validation at risk</StatusBadge>
              </div>
            </div>
            <Link
              className="button button--primary"
              href="/projects/juniper-metrics"
            >
              Explore the rollout
            </Link>
          </article>

          <article>
            <div>
              <h2>{northstarFreightSeed.customer.name}</h2>
              <p>{northstarFreightSeed.project.objective}</p>
              <div className="project-directory__meta">
                <span>{northstarFreightSeed.project.product}</span>
                <span>Target 16 Oct 2026</span>
                <StatusBadge tone="blocked">
                  {northstarCurrentReadiness.finalScore} · Not ready
                </StatusBadge>
              </div>
            </div>
            <Link
              className="button button--primary"
              href="/projects/northstar-freight"
            >
              Explore the at-risk rollout
            </Link>
          </article>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
