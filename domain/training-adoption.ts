export type TrainingAsset = Readonly<{
  id: string;
  title: string;
  audience: string;
  format: string;
  owner: string;
  version: number;
  requirementIds: readonly string[];
}>;

export type TrainingCohort = Readonly<{
  id: string;
  name: string;
  audience: string;
}>;

export type TrainingSession = Readonly<{
  id: string;
  cohortId: string;
  assetIds: readonly string[];
  scheduledDate: string;
  facilitator: string;
  inviteCount: number;
  attendanceCount: number;
  completionCount: number;
  feedbackAverage: number;
}>;

export type AdoptionMetric = Readonly<{
  id: string;
  name: string;
  owner: string;
  source: string;
  baseline: number;
  target: number;
  unit: '%' | 'tickets/week';
  cadence: string;
  caveat: string;
  direction: 'increase' | 'decrease';
  definedAt: string;
  measurements: readonly Readonly<{
    id: string;
    measuredAt: string;
    value: number;
  }>[];
}>;

export function summarizeTraining(sessions: readonly TrainingSession[]) {
  const invited = sessions.reduce(
    (total, session) => total + session.inviteCount,
    0,
  );
  const attended = sessions.reduce(
    (total, session) => total + session.attendanceCount,
    0,
  );
  const completed = sessions.reduce(
    (total, session) => total + session.completionCount,
    0,
  );
  const feedbackWeight = sessions.reduce(
    (total, session) =>
      total + session.feedbackAverage * session.attendanceCount,
    0,
  );
  return {
    invited,
    attended,
    completed,
    attendanceRate: invited === 0 ? 0 : Math.round((attended / invited) * 100),
    completionRate: invited === 0 ? 0 : Math.round((completed / invited) * 100),
    feedbackAverage:
      attended === 0 ? null : Number((feedbackWeight / attended).toFixed(1)),
  } as const;
}

export function requirementTrainingCoverage(
  requirementIds: readonly string[],
  assets: readonly TrainingAsset[],
) {
  const covered = new Set(assets.flatMap(({ requirementIds: links }) => links));
  const uncoveredRequirementIds = requirementIds.filter(
    (id) => !covered.has(id),
  );
  return {
    coveredCount: requirementIds.length - uncoveredRequirementIds.length,
    requirementCount: requirementIds.length,
    uncoveredRequirementIds,
    complete: uncoveredRequirementIds.length === 0,
  } as const;
}

export function adoptionTrend(metric: AdoptionMetric) {
  const measurements = [...metric.measurements].sort((left, right) =>
    left.measuredAt.localeCompare(right.measuredAt),
  );
  const current = measurements.at(-1)?.value ?? metric.baseline;
  const change = current - metric.baseline;
  const targetMet =
    metric.direction === 'increase'
      ? current >= metric.target
      : current <= metric.target;
  return { ...metric, measurements, current, change, targetMet } as const;
}
