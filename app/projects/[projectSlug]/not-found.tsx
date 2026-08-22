import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { EmptyState } from '@/components/ui/primitives';

export default function ProjectNotFound() {
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="route-state" id="main-content">
        <EmptyState
          action={
            <Link className="button button--primary" href="/projects">
              Return to demo projects
            </Link>
          }
          description="This public project does not exist or is not available within the canonical demo workspace."
          title="Project not found"
        />
      </main>
      <SiteFooter />
    </div>
  );
}
