import { deriveDeliveryPlan } from '../../domain/delivery-plan';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperPlanSeed } from '../../fixtures/juniper-plan';

export function buildPlanWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  const result = deriveDeliveryPlan({
    asOf: juniperPlanSeed.evaluatedAt,
    milestones: juniperPlanSeed.milestones,
    tasks: juniperPlanSeed.tasks,
    risks: juniperPlanSeed.risks,
  });
  if (!result.ok) throw new Error(result.error.message);
  const people = new Map<string, string>(
    juniperMetricsSeed.stakeholders.map((person) => [person.id, person.name]),
  );
  const workstreams = new Map<string, string>(
    juniperMetricsSeed.workstreams.map((workstream) => [
      workstream.id,
      workstream.name,
    ]),
  );
  return {
    ...result.value,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    milestones: result.value.milestones.map((milestone) => ({
      ...milestone,
      owner: milestone.ownerId
        ? (people.get(milestone.ownerId) ?? 'Unassigned')
        : 'Unassigned',
      dependencies: milestone.dependencyIds.map(
        (id) =>
          result.value.milestones.find((candidate) => candidate.id === id)
            ?.name ?? id,
      ),
    })),
    taskGroups: [...workstreams]
      .map(([workstreamId, name]) => ({
        id: workstreamId,
        name,
        tasks: result.value.tasks
          .filter((task) => task.workstreamId === workstreamId)
          .map((task) => ({
            ...task,
            owner: task.ownerId
              ? (people.get(task.ownerId) ?? 'Unassigned')
              : 'Unassigned',
          })),
      }))
      .filter(({ tasks }) => tasks.length > 0),
    risks: result.value.risks.map((risk) => ({
      ...risk,
      owner: risk.ownerId
        ? (people.get(risk.ownerId) ?? 'Unassigned')
        : 'Unassigned',
    })),
  } as const;
}
