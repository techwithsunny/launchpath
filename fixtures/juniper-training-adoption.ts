import { deterministicId } from '../domain/determinism';
import type {
  AdoptionMetric,
  TrainingAsset,
  TrainingCohort,
  TrainingSession,
} from '../domain/training-adoption';
import { juniperDiscoverySeed } from './juniper-discovery';

const requirements = juniperDiscoverySeed.requirements;
const salesCohortId = deterministicId<'training-cohort'>(
  'training-cohort',
  'Juniper sales cohort',
);
const successCohortId = deterministicId<'training-cohort'>(
  'training-cohort',
  'Juniper customer success cohort',
);
const salesAssetId = deterministicId<'training-asset'>(
  'training-asset',
  'Juniper qualified lead workflow',
);
const successAssetId = deterministicId<'training-asset'>(
  'training-asset',
  'Juniper renewal queue',
);
const accessAssetId = deterministicId<'training-asset'>(
  'training-asset',
  'Juniper export access',
);

export const juniperTrainingAdoptionSeed = {
  cohorts: [
    {
      id: salesCohortId,
      name: 'Sales operating cohort',
      audience: '38 fictional sales users',
    },
    {
      id: successCohortId,
      name: 'Customer success cohort',
      audience: '16 fictional customer-success users',
    },
  ] as const satisfies readonly TrainingCohort[],
  assets: [
    {
      id: salesAssetId,
      title: 'Qualified lead and lifecycle lab',
      audience: 'Sales',
      format: 'Facilitated lab',
      owner: 'Mara Chen',
      version: 2,
      requirementIds: [requirements[0].id, requirements[1].id],
    },
    {
      id: successAssetId,
      title: 'Renewal queue operating guide',
      audience: 'Customer success',
      format: 'Guide + scenario lab',
      owner: 'Naomi Brooks',
      version: 1,
      requirementIds: [requirements[2].id],
    },
    {
      id: accessAssetId,
      title: 'Export permissions quick reference',
      audience: 'Sales and customer success',
      format: 'One-page reference',
      owner: 'Theo Kim',
      version: 1,
      requirementIds: [requirements[3].id],
    },
  ] as const satisfies readonly TrainingAsset[],
  sessions: [
    {
      id: deterministicId<'training-session'>(
        'training-session',
        'Juniper sales lab 1',
      ),
      cohortId: salesCohortId,
      assetIds: [salesAssetId, accessAssetId],
      scheduledDate: '2026-09-10',
      facilitator: 'Mara Chen',
      inviteCount: 38,
      attendanceCount: 34,
      completionCount: 31,
      feedbackAverage: 4.6,
    },
    {
      id: deterministicId<'training-session'>(
        'training-session',
        'Juniper CS lab 1',
      ),
      cohortId: successCohortId,
      assetIds: [successAssetId, accessAssetId],
      scheduledDate: '2026-09-11',
      facilitator: 'Naomi Brooks',
      inviteCount: 16,
      attendanceCount: 15,
      completionCount: 14,
      feedbackAverage: 4.8,
    },
  ] as const satisfies readonly TrainingSession[],
  metrics: [
    metric(
      'User activation',
      'Priya Nair',
      'Synthetic RelayCRM activation event fixture',
      0,
      85,
      '%',
      'Weekly',
      'Activation means a fictional invited user completed first login and one named workflow.',
      'increase',
      [62, 78, 91],
    ),
    metric(
      'Required-field completeness',
      'Luis Ortega',
      'Synthetic RelayCRM record-quality snapshot',
      72,
      95,
      '%',
      'Weekly',
      'Only the four approved qualification fields are counted.',
      'increase',
      [86, 92, 97],
    ),
    metric(
      'Pipeline hygiene',
      'Luis Ortega',
      'Synthetic RelayCRM pipeline audit',
      58,
      90,
      '%',
      'Weekly',
      'Sample excludes fictional archived opportunities.',
      'increase',
      [70, 84, 93],
    ),
    metric(
      'Workflow usage',
      'Naomi Brooks',
      'Synthetic RelayCRM workflow event fixture',
      0,
      70,
      '%',
      'Weekly',
      'Usage requires one lead or renewal action in the seven-day window.',
      'increase',
      [41, 64, 76],
    ),
    metric(
      'Support volume',
      'Mara Chen',
      'Synthetic support ticket fixture',
      18,
      6,
      'tickets/week',
      'Weekly',
      'Counts implementation-tagged fictional tickets only.',
      'decrease',
      [15, 9, 5],
    ),
  ],
} as const;

function metric(
  name: string,
  owner: string,
  source: string,
  baseline: number,
  target: number,
  unit: AdoptionMetric['unit'],
  cadence: string,
  caveat: string,
  direction: AdoptionMetric['direction'],
  values: readonly number[],
): AdoptionMetric {
  const id = deterministicId<'adoption-metric'>(
    'adoption-metric',
    `Juniper ${name}`,
  );
  return {
    id,
    name,
    owner,
    source,
    baseline,
    target,
    unit,
    cadence,
    caveat,
    direction,
    definedAt: '2026-09-08T12:00:00.000Z',
    measurements: values.map((value, index) => ({
      id: deterministicId<'adoption-measurement'>(
        'adoption-measurement',
        `${id} ${index + 1}`,
      ),
      measuredAt: ['2026-09-18', '2026-09-25', '2026-10-02'][index]!,
      value,
    })),
  };
}
