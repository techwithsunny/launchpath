import { deterministicId } from '../domain/determinism';
import type { Defect } from '../domain/defects';
import { juniperUatSeed } from './juniper-uat';

const roleDefectId = deterministicId<'defect'>(
  'defect',
  'Juniper contributor export permission',
);
export const juniperDefectSeed = {
  projectId: juniperUatSeed.run.id,
  defects: [
    {
      id: roleDefectId,
      title: 'Contributor could export restricted pipeline records',
      severity: 'S1',
      state: 'closed',
      owner: 'Platform lead',
      fixTarget: 'Permission policy v3',
      evidence:
        'Synthetic UAT-08 recorded the denied-result expectation and original failure.',
      resolution:
        'The export permission now requires the operations-lead role before file generation.',
      exception: null,
      retests: [
        {
          id: deterministicId<'retest'>('retest', `${roleDefectId} failed`),
          outcome: 'failed',
          recordedAt: '2026-08-23T13:00:00.000Z',
          evidence:
            'Synthetic contributor still received an export in policy v2.',
        },
        {
          id: deterministicId<'retest'>('retest', `${roleDefectId} passed`),
          outcome: 'passed',
          recordedAt: '2026-08-23T15:00:00.000Z',
          evidence:
            'Synthetic contributor received denied; no file or export event was created.',
        },
      ],
    },
    {
      id: deterministicId<'defect'>('defect', 'Juniper renewal timezone label'),
      title: 'Renewal date tooltip omits timezone label',
      severity: 'S3',
      state: 'accepted-known-issue',
      owner: 'Product lead',
      fixTarget: 'Post-go-live polish',
      evidence:
        'Synthetic UAT-05 shows the correct UTC date but an unlabeled tooltip.',
      resolution: null,
      retests: [],
      exception: {
        id: deterministicId<'known-issue'>(
          'known-issue',
          'Juniper renewal timezone label',
        ),
        reason:
          'Date value is correct and the missing label does not alter workflow or export evidence.',
        approvedByRole: 'customer-test-lead',
        approvedAt: '2026-08-23T15:30:00.000Z',
      },
    },
  ] as const satisfies readonly Defect[],
} as const;
