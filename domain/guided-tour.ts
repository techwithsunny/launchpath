export const GUIDED_TOUR_VERSION = 1;
export const GUIDED_TOUR_STORAGE_KEY = 'launchpath.guided-tour.v1';

export const guidedTourSteps = [
  {
    id: 'orient',
    title: 'Read the implementation room',
    href: '/projects/juniper-metrics',
    durationMinutes: 1,
    explanation:
      'Start with the project objective, owner, phase, and readiness. LaunchPath treats these as a summary of evidence—not a substitute for it.',
  },
  {
    id: 'trace-requirement',
    title: 'Follow a requirement to proof',
    href: '/projects/juniper-metrics/discovery',
    durationMinutes: 1,
    explanation:
      'The discovery record preserves source, response, confirmation, and requirement lineage so delivery decisions do not rely on meeting memory.',
  },
  {
    id: 'inspect-reconciliation',
    title: 'Interrogate a migration result',
    href: '/projects/juniper-metrics/data-migration/reconciliation',
    durationMinutes: 1,
    explanation:
      'A row count is not approval. Reconciliation keeps totals, mismatches, exception disposition, and the approver visible as separate evidence.',
  },
  {
    id: 'confront-blocker',
    title: 'Confront the healthy average',
    href: '/projects/northstar-freight',
    durationMinutes: 1,
    explanation:
      'Northstar scores 81 before policy. Four release-critical gates cap the displayed result at 59 because a weighted average cannot cancel an S1 defect.',
  },
  {
    id: 'verify-source-record',
    title: 'Close on the source record',
    href: '/projects/northstar-freight/activity',
    durationMinutes: 1,
    explanation:
      'The last step leaves the summary and opens the trace. Every visible change points back to a bounded, fictional record with a redacted audit summary.',
  },
] as const;

export type GuidedTourStatus = 'active' | 'paused' | 'completed';
export type GuidedTourProgress = Readonly<{
  version: typeof GUIDED_TOUR_VERSION;
  status: GuidedTourStatus;
  stepIndex: number;
}>;

export function guidedTourStepAt(index: number) {
  const step = guidedTourSteps[index];
  if (step === undefined)
    throw new RangeError('Guided tour step is out of range.');
  return step;
}

export function startGuidedTour(): GuidedTourProgress {
  return { version: GUIDED_TOUR_VERSION, status: 'active', stepIndex: 0 };
}

export function parseGuidedTourProgress(
  value: string | null,
): GuidedTourProgress | null {
  if (value === null) return null;
  try {
    const candidate = JSON.parse(value) as Partial<GuidedTourProgress>;
    if (
      candidate.version !== GUIDED_TOUR_VERSION ||
      !['active', 'paused', 'completed'].includes(candidate.status ?? '') ||
      !Number.isInteger(candidate.stepIndex) ||
      (candidate.stepIndex ?? -1) < 0 ||
      (candidate.stepIndex ?? guidedTourSteps.length) >= guidedTourSteps.length
    )
      return null;
    return candidate as GuidedTourProgress;
  } catch {
    return null;
  }
}

export function moveGuidedTour(
  progress: GuidedTourProgress,
  direction: 'previous' | 'next',
): GuidedTourProgress {
  if (direction === 'previous')
    return {
      ...progress,
      status: 'active',
      stepIndex: Math.max(0, progress.stepIndex - 1),
    };
  if (progress.stepIndex === guidedTourSteps.length - 1)
    return { ...progress, status: 'completed' };
  return { ...progress, status: 'active', stepIndex: progress.stepIndex + 1 };
}
