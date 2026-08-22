import { deterministicId } from '../domain/determinism';

export const JUNIPER_SEED_ID = 'launchpath.public.juniper-metrics';
export const JUNIPER_SEED_VERSION = 1;
export const JUNIPER_SEED_CHECKSUM =
  'sha256:df12978ba288ea098b62ae86df2ae4805f8180fae7e3a0d3cd48c0f6b0840104';

export const JUNIPER_WORKSPACE_ID = deterministicId<'workspace'>(
  'workspace',
  'LaunchPath public portfolio demo',
);
export const JUNIPER_CUSTOMER_ID = deterministicId<'customer'>(
  'customer',
  'Juniper Metrics',
);
export const JUNIPER_PROJECT_ID = deterministicId<'implementation-project'>(
  'project',
  'Juniper Metrics RelayCRM rollout',
);

const stakeholder = (name: string) => ({
  id: deterministicId<'stakeholder'>('stakeholder', `Juniper Metrics ${name}`),
  name,
});

const mara = stakeholder('Mara Chen');
const priya = stakeholder('Priya Nair');
const luis = stakeholder('Luis Ortega');
const naomi = stakeholder('Naomi Brooks');
const theo = stakeholder('Theo Kim');

const workstream = (name: string, sortOrder: number) => ({
  id: deterministicId<'project-workstream'>(
    'workstream',
    `Juniper Metrics ${name}`,
  ),
  name,
  sortOrder,
});

const discovery = workstream('Discovery and scope', 1);
const configuration = workstream('Configuration', 2);
const migration = workstream('Data migration', 3);
const integrations = workstream('Integrations', 4);
const uat = workstream('UAT and change', 5);
const readiness = workstream('Go-live readiness', 6);

export type JuniperTaskKind = 'customer-action' | 'decision' | 'delivery';
export type JuniperTaskStatus = 'blocked' | 'done' | 'in-progress' | 'to-do';

export const juniperMetricsSeed = {
  workspace: {
    id: JUNIPER_WORKSPACE_ID,
    slug: 'launchpath-public-demo',
    name: 'LaunchPath Public Portfolio Demo',
  },
  customer: {
    id: JUNIPER_CUSTOMER_ID,
    name: 'Juniper Metrics',
    isFictional: true,
  },
  project: {
    id: JUNIPER_PROJECT_ID,
    slug: 'juniper-metrics',
    name: 'RelayCRM rollout',
    objective:
      'Replace spreadsheets with a shared lead-to-renewal process before the next quarter.',
    product: 'RelayCRM',
    phase: 'validate' as const,
    targetGoLiveDate: '2026-09-14',
    ownerStakeholderId: mara.id,
    isCanonicalSeed: true,
    fictionalNotice:
      'Juniper Metrics, RelayCRM, every person, date, record, and outcome shown here are fictional and synthetic.',
  },
  stakeholders: [
    {
      ...mara,
      role: 'Implementation lead',
      organisation: 'RelayCRM',
      side: 'internal' as const,
    },
    {
      ...priya,
      role: 'Customer project lead',
      organisation: 'Juniper Metrics',
      side: 'customer' as const,
    },
    {
      ...luis,
      role: 'Sales operations lead',
      organisation: 'Juniper Metrics',
      side: 'customer' as const,
    },
    {
      ...naomi,
      role: 'Customer success operations lead',
      organisation: 'Juniper Metrics',
      side: 'customer' as const,
    },
    {
      ...theo,
      role: 'Solutions engineer',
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
    readiness,
  ],
  milestones: [
    {
      id: deterministicId<'milestone'>('milestone', 'Juniper kickoff'),
      name: 'Implementation kickoff',
      status: 'complete' as const,
      targetDate: '2026-08-03',
      forecastDate: '2026-08-03',
      actualDate: '2026-08-03',
      ownerStakeholderId: mara.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Juniper discovery'),
      name: 'Discovery baseline confirmed',
      status: 'complete' as const,
      targetDate: '2026-08-14',
      forecastDate: '2026-08-14',
      actualDate: '2026-08-14',
      ownerStakeholderId: priya.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Juniper configuration'),
      name: 'Configuration design approved',
      status: 'complete' as const,
      targetDate: '2026-08-24',
      forecastDate: '2026-08-24',
      actualDate: '2026-08-24',
      ownerStakeholderId: mara.id,
    },
    {
      id: deterministicId<'milestone'>(
        'milestone',
        'Juniper migration rehearsal',
      ),
      name: 'Migration rehearsal reconciled',
      status: 'at-risk' as const,
      targetDate: '2026-09-02',
      forecastDate: '2026-09-04',
      actualDate: null,
      ownerStakeholderId: luis.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Juniper UAT signoff'),
      name: 'UAT and sign-off complete',
      status: 'on-track' as const,
      targetDate: '2026-09-08',
      forecastDate: '2026-09-08',
      actualDate: null,
      ownerStakeholderId: priya.id,
    },
    {
      id: deterministicId<'milestone'>('milestone', 'Juniper go live'),
      name: 'RelayCRM go-live',
      status: 'planned' as const,
      targetDate: '2026-09-14',
      forecastDate: '2026-09-14',
      actualDate: null,
      ownerStakeholderId: mara.id,
    },
  ],
  tasks: [
    {
      id: deterministicId<'task'>('task', 'Juniper duplicate domain decision'),
      workstreamId: migration.id,
      title: 'Approve the duplicate-domain exception rule',
      kind: 'decision' as JuniperTaskKind,
      status: 'blocked' as JuniperTaskStatus,
      dueDate: '2026-09-01',
      ownerStakeholderId: luis.id,
      isBlocker: true,
    },
    {
      id: deterministicId<'task'>(
        'task',
        'Juniper lifecycle automation decision',
      ),
      workstreamId: configuration.id,
      title: 'Confirm lifecycle automation entry criteria',
      kind: 'decision' as JuniperTaskKind,
      status: 'in-progress' as JuniperTaskStatus,
      dueDate: '2026-09-02',
      ownerStakeholderId: priya.id,
      isBlocker: false,
    },
    {
      id: deterministicId<'task'>('task', 'Juniper billing status source'),
      workstreamId: integrations.id,
      title: 'Confirm the billing-status source fields',
      kind: 'customer-action' as JuniperTaskKind,
      status: 'to-do' as JuniperTaskStatus,
      dueDate: '2026-09-01',
      ownerStakeholderId: naomi.id,
      isBlocker: false,
    },
    {
      id: deterministicId<'task'>('task', 'Juniper training roster'),
      workstreamId: readiness.id,
      title: 'Approve the sales and CS training roster',
      kind: 'customer-action' as JuniperTaskKind,
      status: 'in-progress' as JuniperTaskStatus,
      dueDate: '2026-09-03',
      ownerStakeholderId: priya.id,
      isBlocker: false,
    },
    {
      id: deterministicId<'task'>('task', 'Juniper webhook retry fixture'),
      workstreamId: integrations.id,
      title: 'Complete the product-usage webhook retry fixture',
      kind: 'delivery' as JuniperTaskKind,
      status: 'in-progress' as JuniperTaskStatus,
      dueDate: '2026-09-02',
      ownerStakeholderId: theo.id,
      isBlocker: false,
    },
    {
      id: deterministicId<'task'>('task', 'Juniper UAT role retest'),
      workstreamId: uat.id,
      title: 'Retest the corrected role-permission case',
      kind: 'delivery' as JuniperTaskKind,
      status: 'done' as JuniperTaskStatus,
      dueDate: '2026-08-28',
      ownerStakeholderId: mara.id,
      isBlocker: false,
    },
  ],
  risks: [
    {
      id: deterministicId<'risk'>('risk', 'Juniper duplicate domains'),
      title: 'Duplicate domains could delay migration approval',
      status: 'mitigating' as const,
      probability: 4,
      impact: 'high' as const,
      trigger: 'Reconciliation contains unresolved duplicate organisations.',
      mitigation:
        'Approve and test the deterministic merge-or-reject rule before rehearsal sign-off.',
      contingency: 'Move unmatched organisations to the rejected-row report.',
      ownerStakeholderId: luis.id,
      dueDate: '2026-09-01',
      reviewDate: '2026-08-31',
    },
    {
      id: deterministicId<'risk'>('risk', 'Juniper billing API schema'),
      title: 'Billing-status schema may change during validation',
      status: 'open' as const,
      probability: 2,
      impact: 'medium' as const,
      trigger: 'Finance publishes a revised status vocabulary.',
      mitigation: 'Freeze the synthetic contract fixture before UAT.',
      contingency: 'Map unknown values to a visible validation warning.',
      ownerStakeholderId: theo.id,
      dueDate: '2026-09-02',
      reviewDate: '2026-09-01',
    },
  ],
  activity: [
    {
      id: deterministicId<'audit-event'>(
        'audit',
        'Juniper discovery confirmed',
      ),
      actorId: priya.id,
      actorKind: 'authenticated-member',
      occurredAt: '2026-08-14T15:30:00.000Z',
      action: 'project.discovery.confirmed',
      entityType: 'implementation-project',
      entityId: JUNIPER_PROJECT_ID,
      reason: 'Fictional discovery review completed.',
      correlationId: 'seed-juniper-discovery-confirmed',
      source: 'seed',
      beforeSummary: { phase: 'discovery' },
      afterSummary: { phase: 'design' },
    },
    {
      id: deterministicId<'audit-event'>(
        'audit',
        'Juniper configuration approved',
      ),
      actorId: mara.id,
      actorKind: 'authenticated-member',
      occurredAt: '2026-08-24T11:00:00.000Z',
      action: 'project.configuration.approved',
      entityType: 'implementation-project',
      entityId: JUNIPER_PROJECT_ID,
      reason: 'Fictional configuration review completed.',
      correlationId: 'seed-juniper-configuration-approved',
      source: 'seed',
      beforeSummary: { phase: 'design' },
      afterSummary: { phase: 'configure' },
    },
    {
      id: deterministicId<'audit-event'>('audit', 'Juniper UAT role retest'),
      actorId: mara.id,
      actorKind: 'authenticated-member',
      occurredAt: '2026-08-28T16:10:00.000Z',
      action: 'uat.case.retested',
      entityType: 'task',
      entityId: deterministicId<'task'>('task', 'Juniper UAT role retest'),
      reason: 'Fictional role-permission correction verified.',
      correlationId: 'seed-juniper-uat-role-retest',
      source: 'seed',
      beforeSummary: { outcome: 'fail' },
      afterSummary: { outcome: 'pass', retest: true },
    },
  ],
} as const;

export type JuniperMetricsSeed = typeof juniperMetricsSeed;
