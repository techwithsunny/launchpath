import type { Metadata } from 'next';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { EmptyState, PageHeading, Panel } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/status-badge';

export const metadata: Metadata = {
  title: 'Demo projects',
  description:
    'The LaunchPath project workspace before its first fictional seed arrives.',
};

export default function ProjectsPage() {
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation basePath="/projects" planned />
        <div className="project-page">
          <PageHeading
            actions={<StatusBadge tone="planned">Seed planned</StatusBadge>}
            description="The responsive workspace and its information architecture are ready. Juniper Metrics arrives in WP-1.2 with an idempotent fictional seed and reconciled overview figures."
            meta={<span>Public demo · Read-only</span>}
            title="Demo project workspace"
          />

          <div className="project-layout-grid">
            <Panel
              title="Project narrative"
              description="Current phase, evidence, and owner actions will lead this view."
            >
              <EmptyState
                action={
                  <Link className="text-link" href="/about">
                    See what exists now <span aria-hidden="true">→</span>
                  </Link>
                }
                description="No project records are being improvised in the shell packet. The first deterministic seed belongs to the next build."
                title="Waiting for the Juniper seed"
              />
            </Panel>
            <aside
              className="project-aside"
              aria-label="Planned overview contents"
            >
              <h2>Overview contract</h2>
              <ul className="check-list">
                <li>Current phase and target date</li>
                <li>Owner and customer actions</li>
                <li>Critical blockers and decisions due</li>
                <li>Milestone timeline</li>
                <li>Explainable readiness placeholder</li>
              </ul>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
