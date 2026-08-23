import { juniperCurrentReadiness } from '../../fixtures/juniper-readiness';
import { northstarCurrentReadiness } from '../../fixtures/northstar-readiness';
import { criticalRiskGate } from '../../domain/delivery-plan';
import { resolvePublicEntityReference } from './public-records';

export type ProjectActivitySourceRecord = Readonly<{
  id: string;
  actorId: string;
  actorKind: 'anonymous-demo' | 'authenticated-member' | 'system';
  occurredAt: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  correlationId: string;
  source: 'application' | 'migration' | 'scheduled-job' | 'seed';
  beforeSummary?: unknown;
  afterSummary?: unknown;
}>;

export type ProjectSource = Readonly<{
  workspace: Readonly<{ id: string; slug: string; name: string }>;
  customer: Readonly<{ id: string; name: string; isFictional: boolean }>;
  project: Readonly<{
    id: string;
    slug: string;
    name: string;
    objective: string;
    product: string;
    phase: 'validate';
    targetGoLiveDate: string;
    ownerStakeholderId: string;
    isCanonicalSeed: boolean;
    fictionalNotice: string;
  }>;
  activity: readonly ProjectActivitySourceRecord[];
  milestones: ReadonlyArray<
    Readonly<{
      id: string;
      name: string;
      status: 'at-risk' | 'complete' | 'on-track' | 'planned';
      targetDate: string;
      forecastDate: string | null;
      actualDate: string | null;
      ownerStakeholderId: string;
    }>
  >;
  risks: ReadonlyArray<
    Readonly<{
      id: string;
      title: string;
      status: 'mitigating' | 'open';
      probability: number;
      impact: 'high' | 'medium';
      trigger: string;
      mitigation: string;
      contingency: string;
      ownerStakeholderId: string;
      dueDate: string;
      reviewDate: string;
    }>
  >;
  stakeholders: ReadonlyArray<
    Readonly<{
      id: string;
      name: string;
      role: string;
      organisation: string;
      side: 'customer' | 'internal';
    }>
  >;
  tasks: ReadonlyArray<
    Readonly<{
      id: string;
      workstreamId: string;
      title: string;
      kind: 'customer-action' | 'decision' | 'delivery';
      status: 'blocked' | 'done' | 'in-progress' | 'to-do';
      dueDate: string | null;
      ownerStakeholderId: string;
      isBlocker: boolean;
    }>
  >;
  workstreams: ReadonlyArray<
    Readonly<{ id: string; name: string; sortOrder: number }>
  >;
  evidence?: ReadonlyArray<
    Readonly<{
      module: string;
      state: string;
      proof: string;
      measure: string;
    }>
  >;
}>;

export type OverviewTask = Readonly<{
  id: string;
  title: string;
  dueDate: string | null;
  owner: string;
  status: 'blocked' | 'done' | 'in-progress' | 'to-do';
  workstream: string;
}>;

export type ProjectOverview = Readonly<{
  slug: string;
  customerName: string;
  projectName: string;
  productName: string;
  objective: string;
  phase: 'validate';
  targetGoLiveDate: string;
  owner: Readonly<{ name: string; role: string }>;
  fictionalNotice: string;
  summary: Readonly<{
    blockerCount: number;
    decisionCount: number;
    customerActionCount: number;
    overdueCustomerActionCount: number;
    unownedCriticalRiskCount: number;
    completedMilestoneCount: number;
    milestoneCount: number;
  }>;
  blockers: readonly OverviewTask[];
  decisionsDue: readonly OverviewTask[];
  customerActions: readonly OverviewTask[];
  milestones: ReadonlyArray<
    Readonly<{
      id: string;
      name: string;
      status: 'at-risk' | 'complete' | 'on-track' | 'planned';
      targetDate: string;
      forecastDate: string | null;
      actualDate: string | null;
      owner: string;
    }>
  >;
  workstreams: ReadonlyArray<
    Readonly<{
      id: string;
      name: string;
      completeTaskCount: number;
      taskCount: number;
    }>
  >;
  risks: ReadonlyArray<
    Readonly<{
      id: string;
      title: string;
      status: 'mitigating' | 'open';
      impact: 'high' | 'medium';
      owner: string;
      mitigation: string;
    }>
  >;
  stakeholders: ReadonlyArray<
    Readonly<{
      id: string;
      name: string;
      role: string;
      organisation: string;
      side: 'customer' | 'internal';
    }>
  >;
  recentActivity: ReadonlyArray<
    Readonly<{
      id: string;
      action: string;
      occurredAt: string;
      actor: string;
      reason: string;
      href: string;
    }>
  >;
  evidence: ReadonlyArray<
    Readonly<{
      module: string;
      state: string;
      proof: string;
      measure: string;
    }>
  >;
  readiness: Readonly<{
    state: 'current';
    label: 'Not ready' | 'Ready' | 'Ready with conditions';
    score: number;
    explanation: string;
    rawScore: number;
    activeGateCount: number;
  }>;
}>;

export interface PublicProjectOverviewRepository {
  findBySlug(slug: string): Promise<ProjectOverview | null>;
}

function active(status: OverviewTask['status']): boolean {
  return status !== 'done';
}

export function buildProjectOverview(source: ProjectSource): ProjectOverview {
  const people = new Map<string, ProjectSource['stakeholders'][number]>(
    source.stakeholders.map((person) => [person.id, person] as const),
  );
  const workstreams = new Map<string, ProjectSource['workstreams'][number]>(
    source.workstreams.map((record) => [record.id, record] as const),
  );

  const ownerName = (id: string): string => {
    const person = people.get(id);
    if (person === undefined) {
      throw new Error(`Overview source references missing stakeholder ${id}.`);
    }
    return person.name;
  };

  const toTask = (task: ProjectSource['tasks'][number]): OverviewTask => {
    const taskWorkstream = workstreams.get(task.workstreamId);
    if (taskWorkstream === undefined) {
      throw new Error(
        `Overview source references missing workstream ${task.workstreamId}.`,
      );
    }

    return {
      id: task.id,
      title: task.title,
      dueDate: task.dueDate,
      owner: ownerName(task.ownerStakeholderId),
      status: task.status,
      workstream: taskWorkstream.name,
    };
  };

  const blockers = source.tasks
    .filter((task) => task.isBlocker && active(task.status))
    .map(toTask);
  const decisionsDue = source.tasks
    .filter((task) => task.kind === 'decision' && active(task.status))
    .map(toTask);
  const customerActions = source.tasks
    .filter((task) => task.kind === 'customer-action' && active(task.status))
    .map(toTask);
  const overviewAsOf = '2026-09-02';
  const overdueCustomerActionCount = source.tasks.filter(
    (task) =>
      task.kind === 'customer-action' &&
      active(task.status) &&
      Boolean(task.dueDate && task.dueDate < overviewAsOf),
  ).length;
  const unownedCriticalRiskCount = criticalRiskGate(
    source.risks.map((risk) => ({
      ...risk,
      ownerId: risk.ownerStakeholderId,
    })),
  ).risks.length;
  const projectOwner = people.get(source.project.ownerStakeholderId);
  const readiness =
    source.project.slug === 'northstar-freight'
      ? northstarCurrentReadiness
      : juniperCurrentReadiness;

  if (projectOwner === undefined) {
    throw new Error('Overview source does not contain the project owner.');
  }

  return {
    slug: source.project.slug,
    customerName: source.customer.name,
    projectName: source.project.name,
    productName: source.project.product,
    objective: source.project.objective,
    phase: source.project.phase,
    targetGoLiveDate: source.project.targetGoLiveDate,
    owner: { name: projectOwner.name, role: projectOwner.role },
    fictionalNotice: source.project.fictionalNotice,
    summary: {
      blockerCount: blockers.length,
      decisionCount: decisionsDue.length,
      customerActionCount: customerActions.length,
      overdueCustomerActionCount,
      unownedCriticalRiskCount,
      completedMilestoneCount: source.milestones.filter(
        (milestone) => milestone.status === 'complete',
      ).length,
      milestoneCount: source.milestones.length,
    },
    blockers,
    decisionsDue,
    customerActions,
    milestones: source.milestones.map((milestone) => ({
      ...milestone,
      owner: ownerName(milestone.ownerStakeholderId),
    })),
    workstreams: source.workstreams.map((record) => {
      const relatedTasks = source.tasks.filter(
        (task) => task.workstreamId === record.id,
      );
      return {
        id: record.id,
        name: record.name,
        completeTaskCount: relatedTasks.filter((task) => task.status === 'done')
          .length,
        taskCount: relatedTasks.length,
      };
    }),
    risks: source.risks.map((risk) => ({
      id: risk.id,
      title: risk.title,
      status: risk.status,
      impact: risk.impact,
      owner: ownerName(risk.ownerStakeholderId),
      mitigation: risk.mitigation,
    })),
    stakeholders: source.stakeholders.map((person) => ({ ...person })),
    recentActivity: [...source.activity]
      .sort(
        (left, right) =>
          right.occurredAt.localeCompare(left.occurredAt) ||
          left.id.localeCompare(right.id),
      )
      .map((event) => ({
        id: event.id,
        action: event.action,
        occurredAt: event.occurredAt,
        actor: ownerName(event.actorId),
        reason: event.reason,
        href:
          resolvePublicEntityReference(source, event.entityType, event.entityId)
            .href ??
          `/projects/${source.project.slug}/activity#event-${event.correlationId}`,
      })),
    evidence: source.evidence ?? [],
    readiness: {
      state: 'current',
      label:
        readiness.label === 'ready'
          ? 'Ready'
          : readiness.label === 'ready-with-conditions'
            ? 'Ready with conditions'
            : 'Not ready',
      score: readiness.finalScore,
      rawScore: readiness.rawWeightedScore,
      activeGateCount: readiness.activeCaps.length,
      explanation: readiness.explanation.join(' '),
    },
  };
}
