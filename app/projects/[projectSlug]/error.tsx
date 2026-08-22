'use client';

import { ErrorState } from '@/components/ui/primitives';

export default function ProjectOverviewError({ reset }: { reset: () => void }) {
  return (
    <main className="route-state" id="main-content">
      <ErrorState
        action={
          <button
            className="button button--secondary"
            onClick={reset}
            type="button"
          >
            Try the overview again
          </button>
        }
        description="The project record was preserved, but its overview could not be assembled. Retry the server-side query."
        title="Project overview unavailable"
      />
    </main>
  );
}
