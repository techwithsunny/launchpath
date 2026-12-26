import { failure, success, type DomainResult } from './errors';

export type PlanMilestone = Readonly<{
  id: string;
  name: string;
  targetDate: string;
  forecastDate: string | null;
  actualDate: string | null;
  ownerId: string | null;
  dependencyIds: readonly string[];
}>;

export type PlanTask = Readonly<{
  id: string;
  title: string;
  workstreamId: string | null;
  kind: 'customer-action' | 'decision' | 'delivery';
  status: 'blocked' | 'done' | 'in-progress' | 'to-do';
  dueDate: string | null;
  ownerId: string | null;
  isBlocker: boolean;
  dependencyIds: readonly string[];
}>;

export type PlanRisk = Readonly<{
  id: string;
  title: string;
  status: 'open' | 'mitigating' | 'accepted' | 'closed';
  probability: number;
  impact: 'low' | 'medium' | 'high' | 'critical';
  trigger: string | null;
  mitigation: string | null;
  contingency: string | null;
  ownerId: string | null;
  dueDate: string | null;
  reviewDate: string | null;
}>;

export function validateTaskDependencies<
  Task extends Pick<PlanTask, 'id' | 'dependencyIds'>,
>(tasks: readonly Task[]): DomainResult<readonly Task[]> {
  const taskIds = new Set(tasks.map(({ id }) => id));
  if (
    tasks.some(({ dependencyIds }) =>
      dependencyIds.some((id) => !taskIds.has(id)),
    )
  ) {
    return failure(
      'missing-evidence',
      'Every task dependency must resolve inside the scoped project.',
    );
  }

  const dependencies = new Map(
    tasks.map(({ id, dependencyIds }) => [id, dependencyIds]),
  );
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function hasCycle(id: string): boolean {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    if ((dependencies.get(id) ?? []).some(hasCycle)) return true;
    visiting.delete(id);
    visited.add(id);
    return false;
  }

  return tasks.some(({ id }) => hasCycle(id))
    ? failure(
        'invariant-violation',
        'Circular task dependencies are not allowed.',
      )
    : success(tasks);
}

export function deriveMilestoneStatus(
  milestone: PlanMilestone,
  milestones: readonly PlanMilestone[],
  asOf: string,
): 'complete' | 'blocked' | 'at-risk' | 'on-track' | 'planned' {
  if (milestone.actualDate) return 'complete';
  const records = new Map(milestones.map((record) => [record.id, record]));
  if (milestone.dependencyIds.some((id) => !records.get(id)?.actualDate))
    return 'blocked';
  if (!milestone.forecastDate) return 'planned';
  if (
    milestone.forecastDate > milestone.targetDate ||
    milestone.targetDate < asOf
  )
    return 'at-risk';
  return 'on-track';
}

export function criticalRiskGate(risks: readonly PlanRisk[]) {
  const unowned = risks.filter(
    ({ status, impact, ownerId, mitigation }) =>
      status !== 'closed' &&
      impact === 'critical' &&
      (!ownerId || !mitigation?.trim()),
  );
  return {
    active: unowned.length > 0,
    gateId: unowned.length > 0 ? 'unowned-unmitigated-critical-risk' : null,
    risks: unowned,
  } as const;
}

export function deriveDeliveryPlan(
  input: Readonly<{
    asOf: string;
    milestones: readonly PlanMilestone[];
    tasks: readonly PlanTask[];
    risks: readonly PlanRisk[];
  }>,
) {
  const dependencyResult = validateTaskDependencies(input.tasks);
  if (!dependencyResult.ok) return dependencyResult;
  const impactMultiplier = { low: 1, medium: 2, high: 3, critical: 4 } as const;
  const milestones = input.milestones.map((milestone) => ({
    ...milestone,
    derivedStatus: deriveMilestoneStatus(
      milestone,
      input.milestones,
      input.asOf,
    ),
  }));
  const risks = input.risks.map((risk) => ({
    ...risk,
    exposure: risk.probability * impactMultiplier[risk.impact],
  }));
  const overdueCustomerActions = input.tasks.filter(
    ({ kind, status, dueDate }) =>
      kind === 'customer-action' &&
      status !== 'done' &&
      Boolean(dueDate && dueDate < input.asOf),
  );
  return success({
    asOf: input.asOf,
    milestones,
    tasks: input.tasks,
    risks,
    rollups: {
      overdueCustomerActions,
      criticalRiskGate: criticalRiskGate(input.risks),
      blockers: input.tasks.filter(
        ({ isBlocker, status }) => isBlocker && status !== 'done',
      ),
    },
  } as const);
}
