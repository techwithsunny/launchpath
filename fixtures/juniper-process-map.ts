import { deterministicId } from '../domain/determinism';
import { juniperDiscoverySeed } from './juniper-discovery';
import { juniperMetricsSeed } from './juniper-metrics';

export const JUNIPER_PROCESS_SEED_ID =
  'launchpath.public.juniper-metrics.process-map';
export const JUNIPER_PROCESS_SEED_VERSION = 1;
export const JUNIPER_PROCESS_SEED_CHECKSUM =
  'sha256:7c566a3b22e29da09840b08740c9f75f4a6533e3215555b4fc134351a30ccf4c';

const mapId = deterministicId<'process-map'>(
  'process-map',
  'Juniper lead to renewal',
);

const requirementId = (key: string) => {
  const requirement = juniperDiscoverySeed.requirements.find(
    (record) => record.key === key,
  );
  if (requirement === undefined) throw new Error(`Missing ${key}.`);
  return requirement.id;
};

const step = (
  key: string,
  lane: 'current' | 'future',
  sortOrder: number,
  name: string,
  actor: string,
  input: string,
  output: string,
  systems: readonly string[],
  painPoints: readonly string[],
  futureStateNote: string,
  requirementKeys: readonly string[],
) => ({
  id: deterministicId<'process-step'>('process-step', `Juniper ${lane} ${key}`),
  key,
  lane,
  sortOrder,
  name,
  actor,
  inputs: [input],
  outputs: [output],
  systems,
  painPoints,
  futureStateNote,
  deletedAt: null,
  requirementIds: requirementKeys.map(requirementId),
});

const currentSteps = [
  step(
    'capture',
    'current',
    1,
    'Capture inbound lead',
    'Marketing operations',
    'Website form and event list',
    'Lead spreadsheet row',
    ['Forms', 'Spreadsheet'],
    [
      'Qualification evidence is incomplete and ownership is assigned manually.',
    ],
    'RelayCRM validates the required qualification fields before assignment.',
    ['REQ-001'],
  ),
  step(
    'qualify',
    'current',
    2,
    'Qualify and route',
    'Sales operations',
    'Lead spreadsheet row',
    'Assigned sales lead',
    ['Spreadsheet', 'Team chat'],
    ['Lifecycle terms differ between sales and marketing.'],
    'A deterministic lifecycle rule routes the lead and records the evidence.',
    ['REQ-001', 'REQ-002'],
  ),
  step(
    'progress',
    'current',
    3,
    'Progress opportunity',
    'Account executive',
    'Qualified lead',
    'Won or lost opportunity',
    ['Spreadsheet', 'Calendar'],
    ['Forecast notes are fragmented across files.'],
    'RelayCRM holds one opportunity record with an accountable owner.',
    ['REQ-002'],
  ),
  step(
    'handoff',
    'current',
    4,
    'Handoff new customer',
    'Customer success operations',
    'Won opportunity',
    'Customer onboarding row',
    ['Email', 'Spreadsheet'],
    ['Customer context is copied manually during handoff.'],
    'The approved customer record carries lifecycle and commercial context.',
    ['REQ-002'],
  ),
  step(
    'renew',
    'current',
    5,
    'Review renewal',
    'Customer success manager',
    'Calendar reminder and billing export',
    'Renewal forecast',
    ['Calendar', 'Billing export', 'Spreadsheet'],
    ['Usage, billing, and ownership are reviewed in separate sources.'],
    'One renewal queue combines the approved operational signals.',
    ['REQ-003', 'REQ-004'],
  ),
] as const;

const futureSteps = [
  step(
    'capture',
    'future',
    1,
    'Validate inbound evidence',
    'Marketing operations',
    'Website form payload',
    'Qualified or visibly blocked lead',
    ['RelayCRM'],
    [],
    'Required fields are validated before ownership assignment.',
    ['REQ-001'],
  ),
  step(
    'qualify',
    'future',
    2,
    'Assign lifecycle and owner',
    'Sales operations',
    'Validated lead',
    'Routed lead with evidence',
    ['RelayCRM'],
    [],
    'The seven approved lifecycle stages drive deterministic routing.',
    ['REQ-001', 'REQ-002'],
  ),
  step(
    'progress',
    'future',
    3,
    'Manage opportunity',
    'Account executive',
    'Sales-qualified lead',
    'Accountable opportunity record',
    ['RelayCRM'],
    [],
    'Commercial activity and forecast state stay on one record.',
    ['REQ-002'],
  ),
  step(
    'handoff',
    'future',
    4,
    'Create customer handoff',
    'Customer success operations',
    'Won opportunity',
    'Owned customer record',
    ['RelayCRM'],
    [],
    'Lifecycle and commercial context transfer without manual copying.',
    ['REQ-002'],
  ),
  step(
    'renew',
    'future',
    5,
    'Operate renewal queue',
    'Customer success manager',
    'Usage, billing, renewal date, and owner',
    'Renewal decision and forecast',
    ['RelayCRM', 'Synthetic billing connector'],
    [],
    'The renewal queue exposes all approved signals with export permissions.',
    ['REQ-003', 'REQ-004'],
  ),
] as const;

const retiredStep = {
  ...step(
    'manual-enrichment',
    'current',
    3,
    'Manually enrich lead',
    'Sales coordinator',
    'Incomplete lead row',
    'Enriched spreadsheet row',
    ['Spreadsheet'],
    ['A transient enrichment step duplicated qualification work.'],
    'Removed from the confirmed current-state map after review.',
    ['REQ-001'],
  ),
  deletedAt: '2026-08-13T13:30:00.000Z',
};

export const juniperProcessMapSeed = {
  projectId: juniperMetricsSeed.project.id,
  map: {
    id: mapId,
    name: 'Lead-to-renewal',
    version: 1,
    status: 'confirmed' as const,
    confirmedAt: '2026-08-14T10:15:00.000Z',
  },
  steps: [...currentSteps, retiredStep, ...futureSteps],
  revisions: [
    {
      id: deterministicId<'process-step-revision'>(
        'process-step-revision',
        'Juniper manual enrichment retired',
      ),
      stepId: retiredStep.id,
      revisionNumber: 2,
      changeKind: 'deleted' as const,
      previousSortOrder: 3,
      nextSortOrder: 3,
      snapshot: {
        name: retiredStep.name,
        actor: retiredStep.actor,
        lane: retiredStep.lane,
      },
      reason:
        'The fictional review confirmed that qualification already covers this work.',
      occurredAt: retiredStep.deletedAt,
    },
  ],
} as const;

export type JuniperProcessMapSeed = typeof juniperProcessMapSeed;
