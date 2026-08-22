import type {
  PlanMilestone,
  PlanRisk,
  PlanTask,
} from '../domain/delivery-plan';
import { juniperMetricsSeed } from './juniper-metrics';

const [kickoff, discovery, configuration, migration, uat, goLive] =
  juniperMetricsSeed.milestones;
const milestoneDependencies = new Map([
  [kickoff.id, []],
  [discovery.id, [kickoff.id]],
  [configuration.id, [discovery.id]],
  [migration.id, [configuration.id]],
  [uat.id, [migration.id]],
  [goLive.id, [uat.id]],
] as const);

const taskDependencies = new Map([
  [juniperMetricsSeed.tasks[4].id, [juniperMetricsSeed.tasks[2].id]],
] as const);

export const juniperPlanSeed = {
  evaluatedAt: '2026-09-02',
  milestones: juniperMetricsSeed.milestones.map((milestone) => ({
    id: milestone.id,
    name: milestone.name,
    targetDate: milestone.targetDate,
    forecastDate: milestone.forecastDate,
    actualDate: milestone.actualDate,
    ownerId: milestone.ownerStakeholderId,
    dependencyIds: milestoneDependencies.get(milestone.id) ?? [],
  })) satisfies readonly PlanMilestone[],
  tasks: juniperMetricsSeed.tasks.map((task) => ({
    id: task.id,
    title: task.title,
    workstreamId: task.workstreamId,
    kind: task.kind,
    status: task.status,
    dueDate: task.dueDate,
    ownerId: task.ownerStakeholderId,
    isBlocker: task.isBlocker,
    dependencyIds: taskDependencies.get(task.id) ?? [],
  })) satisfies readonly PlanTask[],
  risks: juniperMetricsSeed.risks.map((risk) => ({
    id: risk.id,
    title: risk.title,
    status: risk.status,
    probability: risk.probability,
    impact: risk.impact,
    trigger: risk.trigger,
    mitigation: risk.mitigation,
    contingency: risk.contingency,
    ownerId: risk.ownerStakeholderId,
    dueDate: risk.dueDate,
    reviewDate: risk.reviewDate,
  })) satisfies readonly PlanRisk[],
} as const;
