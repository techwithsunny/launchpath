import { deterministicId } from '../domain/determinism';

export const NORTHSTAR_SEED_ID = 'launchpath.public.northstar-freight';
export const NORTHSTAR_SEED_VERSION = 1;
export const NORTHSTAR_SEED_CHECKSUM =
  'sha256:6d44c0c76ed8d608e7692d8b4b96180135a4e0111d85dd1ae7d1114316ee62f4';

const workspaceId = deterministicId<'workspace'>(
  'workspace',
  'LaunchPath public portfolio demo',
);
const customerId = deterministicId<'customer'>('customer', 'Northstar Freight');
const projectId = deterministicId<'implementation-project'>(
  'project',
  'Northstar Freight RelayCRM Enterprise rollout',
);

const person = (name: string) => ({
  id: deterministicId<'stakeholder'>('stakeholder', `Northstar ${name}`),
  name,
});
const imani = person('Imani Cole');
const dev = person('Dev Malhotra');
const greta = person('Greta Novak');
const owen = person('Owen Price');

const stream = (name: string, sortOrder: number) => ({
  id: deterministicId<'project-workstream'>('workstream', `Northstar ${name}`),
  name,
  sortOrder,
});
const discovery = stream('Discovery and scope', 1);
const configuration = stream('Configuration', 2);
const migration = stream('Data migration', 3);
const integrations = stream('Integrations', 4);
const uat = stream('UAT and defects', 5);
const training = stream('Training and adoption', 6);
const governance = stream('Delivery governance', 7);

const missingIdsTask = {
  id: deterministicId<'task'>('task', 'Northstar missing external IDs'),
  workstreamId: migration.id,
  title: 'Resolve 1,842 missing external account identifiers',
  kind: 'delivery' as const,
  status: 'blocked' as const,
  dueDate: '2026-10-09',
  ownerStakeholderId: greta.id,
  isBlocker: true,
};
const s1Task = {
  id: deterministicId<'task'>('task', 'Northstar S1 regional access defect'),
  workstreamId: uat.id,
  title: 'Retest S1 regional account access boundary',
  kind: 'delivery' as const,
  status: 'blocked' as const,
  dueDate: '2026-10-10',
  ownerStakeholderId: owen.id,
  isBlocker: true,
};
const webhookTask = {
  id: deterministicId<'task'>('task', 'Northstar webhook signature failure'),
  workstreamId: integrations.id,
  title: 'Stabilise event-webhook signature failure handling',
  kind: 'delivery' as const,
  status: 'in-progress' as const,
  dueDate: '2026-10-11',
  ownerStakeholderId: owen.id,
  isBlocker: true,
};

export const northstarFreightSeed = {
  workspace: {
    id: workspaceId,
    slug: 'launchpath-public-demo',
    name: 'LaunchPath Public Portfolio Demo',
  },
  customer: { id: customerId, name: 'Northstar Freight', isFictional: true },
  project: {
    id: projectId,
    slug: 'northstar-freight',
    name: 'RelayCRM Enterprise rollout',
    objective:
      'Unify regional account data and standardise onboarding handoffs without hiding release-critical defects.',
    product: 'RelayCRM Enterprise',
    phase: 'validate' as const,
    targetGoLiveDate: '2026-10-16',
    ownerStakeholderId: imani.id,
    isCanonicalSeed: true,
    fictionalNotice:
      'Northstar Freight, RelayCRM Enterprise, every person, date, record, and outcome shown here are fictional and synthetic.',
  },
  stakeholders: [
    {
      ...imani,
      role: 'Enterprise implementation lead',
      organisation: 'RelayCRM',
      side: 'internal' as const,
    },
    {
      ...dev,
      role: 'Transformation director',
      organisation: 'Northstar Freight',
      side: 'customer' as const,
    },
    {
      ...greta,
      role: 'Regional data lead',
      organisation: 'Northstar Freight',
      side: 'customer' as const,
    },
    {
      ...owen,
      role: 'Enterprise solutions engineer',
      organisation: 'RelayCRM',
      side: 'internal' as const,
    },
  ],
  workstreams: [
    discovery,
    configuration,
    migration,
    integrations,
    uat,
    training,
    governance,
  ],
  milestones: [
    {
      id: deterministicId<'milestone'>('milestone', 'Northstar discovery'),
      name: 'Regional discovery confirmed',
      status: 'complete' as const,
      targetDate: '2026-08-21',
      forecastDate: '2026-08-21',
      actualDate: '2026-08-21',
      ownerStakeholderId: dev.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Northstar design'),
      name: 'Enterprise design baseline',
      status: 'complete' as const,
      targetDate: '2026-09-04',
      forecastDate: '2026-09-04',
      actualDate: '2026-09-04',
      ownerStakeholderId: imani.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Northstar rehearsal'),
      name: '47,000-row migration rehearsal',
      status: 'at-risk' as const,
      targetDate: '2026-10-06',
      forecastDate: '2026-10-13',
      actualDate: null,
      ownerStakeholderId: greta.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Northstar sign-off'),
      name: 'Executive UAT sign-off',
      status: 'at-risk' as const,
      targetDate: '2026-10-10',
      forecastDate: null,
      actualDate: null,
      ownerStakeholderId: dev.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Northstar go live'),
      name: 'Enterprise go-live',
      status: 'planned' as const,
      targetDate: '2026-10-16',
      forecastDate: null,
      actualDate: null,
      ownerStakeholderId: imani.id,
    },
  ],
  tasks: [
    missingIdsTask,
    s1Task,
    webhookTask,
    {
      id: deterministicId<'task'>('task', 'Northstar executive sign-off'),
      workstreamId: governance.id,
      title: 'Record executive go-live sign-off',
      kind: 'customer-action' as const,
      status: 'to-do' as const,
      dueDate: '2026-10-10',
      ownerStakeholderId: dev.id,
      isBlocker: true,
    },
    {
      id: deterministicId<'task'>('task', 'Northstar west training'),
      workstreamId: training.id,
      title: 'Recover West region training completion from 54%',
      kind: 'customer-action' as const,
      status: 'in-progress' as const,
      dueDate: '2026-10-14',
      ownerStakeholderId: greta.id,
      isBlocker: false,
    },
    {
      id: deterministicId<'task'>('task', 'Northstar security decision'),
      workstreamId: configuration.id,
      title: 'Approve the pending SSO session policy',
      kind: 'decision' as const,
      status: 'in-progress' as const,
      dueDate: '2026-10-08',
      ownerStakeholderId: dev.id,
      isBlocker: false,
    },
  ],
  risks: [
    {
      id: deterministicId<'risk'>('risk', 'Northstar identifier coverage'),
      title: 'Missing identifiers could mis-attach regional locations',
      status: 'open' as const,
      probability: 5,
      impact: 'high' as const,
      trigger: 'Any regional export remains below 99.5% identifier coverage.',
      mitigation:
        'Hold release approval while the deterministic exception queue remains open.',
      contingency: 'Exclude unmatched accounts from the release batch.',
      ownerStakeholderId: greta.id,
      dueDate: '2026-10-09',
      reviewDate: '2026-10-08',
    },
    {
      id: deterministicId<'risk'>('risk', 'Northstar webhook delivery'),
      title: 'Webhook instability could duplicate onboarding events',
      status: 'mitigating' as const,
      probability: 4,
      impact: 'high' as const,
      trigger: 'Signature or retry fixtures produce a duplicate delivery.',
      mitigation: 'Require a passing signature-failure and idempotency run.',
      contingency: 'Disable the event webhook and use the bounded export.',
      ownerStakeholderId: owen.id,
      dueDate: '2026-10-11',
      reviewDate: '2026-10-09',
    },
  ],
  activity: [
    {
      id: deterministicId<'audit-event'>(
        'audit',
        'Northstar rehearsal blocked',
      ),
      actorId: greta.id,
      actorKind: 'authenticated-member' as const,
      occurredAt: '2026-10-07T15:20:00.000Z',
      action: 'migration.rehearsal.blocked',
      entityType: 'task',
      entityId: missingIdsTask.id,
      reason: '1,842 synthetic account identifiers remain missing.',
      correlationId: 'seed-northstar-missing-identifiers',
      source: 'seed' as const,
      beforeSummary: { status: 'pending' },
      afterSummary: { status: 'blocked', blocking: true },
    },
    {
      id: deterministicId<'audit-event'>('audit', 'Northstar S1 opened'),
      actorId: owen.id,
      actorKind: 'authenticated-member' as const,
      occurredAt: '2026-10-08T11:40:00.000Z',
      action: 'uat.defect.s1_opened',
      entityType: 'task',
      entityId: s1Task.id,
      reason: 'Synthetic West-region user accessed an East-region account.',
      correlationId: 'seed-northstar-s1-access',
      source: 'seed' as const,
      beforeSummary: { status: 'not-open', blocking: false },
      afterSummary: { status: 'open', blocking: true },
    },
    {
      id: deterministicId<'audit-event'>('audit', 'Northstar webhook failed'),
      actorId: owen.id,
      actorKind: 'authenticated-member' as const,
      occurredAt: '2026-10-09T14:10:00.000Z',
      action: 'integration.webhook.failed',
      entityType: 'task',
      entityId: webhookTask.id,
      reason: 'Synthetic signature-failure fixture did not reject the payload.',
      correlationId: 'seed-northstar-webhook-failure',
      source: 'seed' as const,
      beforeSummary: { outcome: 'pending' },
      afterSummary: { outcome: 'fail' },
    },
  ],
  evidence: [
    {
      module: 'Discovery & scope',
      state: 'Complete',
      proof:
        'Five regional discovery sources reconcile to one approved enterprise baseline.',
      measure: '5 regions',
    },
    {
      module: 'Data migration',
      state: 'Blocked',
      proof:
        'Bounded summaries represent 47,000 rows; 1,842 accounts lack external IDs.',
      measure: '47,000 rows',
    },
    {
      module: 'Integrations',
      state: 'Blocked',
      proof:
        'SSO and warehouse export pass; the event-webhook signature fixture fails.',
      measure: '1 failed contract',
    },
    {
      module: 'UAT & defects',
      state: 'Blocked',
      proof:
        '32 cases retain coverage; three defects remain open, including one S1.',
      measure: '32 cases · 3 open',
    },
    {
      module: 'Sign-off',
      state: 'Incomplete',
      proof:
        'Implementation sign-off is recorded; required executive sign-off is absent.',
      measure: '1 of 2',
    },
    {
      module: 'Training',
      state: 'At risk',
      proof:
        'Three regional cohorts clear target; West remains at 54% completion.',
      measure: '54% West',
    },
  ],
} as const;

export type NorthstarFreightSeed = typeof northstarFreightSeed;
