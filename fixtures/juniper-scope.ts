import { deterministicId } from '../domain/determinism';
import { juniperDiscoverySeed } from './juniper-discovery';
import { juniperMetricsSeed } from './juniper-metrics';

export const JUNIPER_SCOPE_SEED_ID = 'launchpath.public.juniper-metrics.scope';
export const JUNIPER_SCOPE_SEED_VERSION = 1;
export const JUNIPER_SCOPE_SEED_CHECKSUM =
  'sha256:28f68708893144b60312097ba894e5d67d5d66b7168664910449829d29d6c83c';

const baseline1Id = deterministicId<'scope-baseline'>(
  'scope-baseline',
  'Juniper baseline v1',
);
const baseline2Id = deterministicId<'scope-baseline'>(
  'scope-baseline',
  'Juniper baseline v2',
);

const owner = (name: string) => {
  const person = juniperMetricsSeed.stakeholders.find(
    (item) => item.name === name,
  );
  if (person === undefined) throw new Error(`Missing ${name}.`);
  return person.id;
};

const requirement = (key: string) => {
  const record = juniperDiscoverySeed.requirements.find(
    (item) => item.key === key,
  );
  if (record === undefined) throw new Error(`Missing ${key}.`);
  return record.id;
};

const scopeItem = (
  baseline: 1 | 2,
  key: string,
  type:
    'assumption' | 'constraint' | 'dependency' | 'in-scope' | 'out-of-scope',
  statement: string,
  ownerName: string | null,
  ownerException: string | null,
  requirementKeys: readonly string[],
) => ({
  id: deterministicId<'scope-item'>(
    'scope-item',
    `Juniper v${baseline} ${key}`,
  ),
  baselineId: baseline === 1 ? baseline1Id : baseline2Id,
  key,
  type,
  statement,
  ownerStakeholderId: ownerName ? owner(ownerName) : null,
  ownerException,
  requirementIds: requirementKeys.map(requirement),
});

const baseline1Items = [
  scopeItem(
    1,
    'SCP-001',
    'in-scope',
    'Validate and route inbound leads in RelayCRM.',
    'Luis Ortega',
    null,
    ['REQ-001'],
  ),
  scopeItem(
    1,
    'SCP-002',
    'in-scope',
    'Configure the seven approved lifecycle stages.',
    'Priya Nair',
    null,
    ['REQ-002'],
  ),
  scopeItem(
    1,
    'SCP-003',
    'in-scope',
    'Build the renewal operations queue.',
    'Naomi Brooks',
    null,
    ['REQ-003'],
  ),
  scopeItem(
    1,
    'SCP-004',
    'out-of-scope',
    'Replace the fictional billing platform.',
    null,
    null,
    [],
  ),
] as const;

const baseline2Items = [
  scopeItem(
    2,
    'SCP-001',
    'in-scope',
    'Validate and route inbound leads in RelayCRM.',
    'Luis Ortega',
    null,
    ['REQ-001'],
  ),
  scopeItem(
    2,
    'SCP-002',
    'in-scope',
    'Configure the seven approved lifecycle stages.',
    'Priya Nair',
    null,
    ['REQ-002'],
  ),
  scopeItem(
    2,
    'SCP-003',
    'in-scope',
    'Build the renewal operations queue.',
    'Naomi Brooks',
    null,
    ['REQ-003'],
  ),
  scopeItem(
    2,
    'SCP-004',
    'out-of-scope',
    'Replace the fictional billing platform.',
    null,
    null,
    [],
  ),
  scopeItem(
    2,
    'SCP-005',
    'in-scope',
    'Restrict pipeline and renewal exports to operations leads.',
    'Theo Kim',
    null,
    ['REQ-004'],
  ),
  scopeItem(
    2,
    'SCP-006',
    'assumption',
    'The synthetic billing connector keeps its approved status vocabulary through UAT.',
    null,
    'Reviewed by the integration owner at the UAT entry gate.',
    [],
  ),
] as const;

const changeRequestId = deterministicId<'change-request'>(
  'change-request',
  'Juniper restricted export scope',
);

export const juniperScopeSeed = {
  projectId: juniperMetricsSeed.project.id,
  baselines: [
    {
      id: baseline1Id,
      version: 1,
      status: 'superseded' as const,
      previousBaselineId: null,
      publishedAt: '2026-08-15T11:00:00.000Z',
      items: baseline1Items,
    },
    {
      id: baseline2Id,
      version: 2,
      status: 'published' as const,
      previousBaselineId: baseline1Id,
      publishedAt: '2026-08-20T12:00:00.000Z',
      items: baseline2Items,
    },
  ],
  changeRequests: [
    {
      id: changeRequestId,
      key: 'CR-001',
      reason:
        'Add the confirmed export-control requirement to the delivery baseline.',
      scheduleImpactDays: 2,
      effortImpact: 'low' as const,
      riskImpact: 'medium' as const,
      status: 'approved' as const,
      sourceBaselineId: baseline1Id,
      resultingBaselineId: baseline2Id,
      ownerStakeholderId: owner('Mara Chen'),
      decidedAt: '2026-08-20T12:00:00.000Z',
      approval: {
        id: deterministicId<'approval-event'>(
          'approval-event',
          'Juniper CR-001 approved',
        ),
        actorStakeholderId: owner('Priya Nair'),
        outcome: 'approved' as const,
        statement:
          'Approve CR-001 and publish scope baseline v2 with the export-control item.',
        occurredAt: '2026-08-20T12:00:00.000Z',
      },
      audit: {
        id: deterministicId<'audit-event'>(
          'audit-event',
          'Juniper CR-001 scope approved',
        ),
        actorId: owner('Priya Nair'),
        occurredAt: '2026-08-20T12:00:00.000Z',
        action: 'scope.change.approved',
        reason: 'Fictional scope change approval published baseline v2.',
        correlationId: 'seed-juniper-scope-change-approved',
      },
    },
  ],
} as const;

export type JuniperScopeSeed = typeof juniperScopeSeed;
