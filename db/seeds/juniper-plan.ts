import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperPlanSeed } from '../../fixtures/juniper-plan';
import type { LaunchPathDatabase } from '../client';
import {
  milestoneDependencies,
  seedVersions,
  taskDependencies,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_PLAN_SEED_ID = 'launchpath.public.juniper-metrics.plan';
export const JUNIPER_PLAN_SEED_CHECKSUM =
  'sha256:2f279b6ef72d12cfd032024fd36566f2d91dd254692704706c8c29d5f1d18cc3';
const appliedAt = new Date('2026-09-02T09:00:00.000Z');

export async function seedJuniperPlan(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_PLAN_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_PLAN_SEED_CHECKSUM
      )
        throw new Error('The Juniper plan seed has an unexpected checksum.');
      return { id: JUNIPER_PLAN_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    const milestoneEdges = juniperPlanSeed.milestones.flatMap((milestone) =>
      milestone.dependencyIds.map((dependsOnMilestoneId) => ({
        id: deterministicId<'milestone-dependency'>(
          'milestone-dependency',
          `${milestone.id} ${dependsOnMilestoneId}`,
        ),
        workspaceId,
        projectId,
        milestoneId: milestone.id,
        dependsOnMilestoneId,
        createdAt: appliedAt,
      })),
    );
    const taskEdges = juniperPlanSeed.tasks.flatMap((task) =>
      task.dependencyIds.map((dependsOnTaskId) => ({
        id: deterministicId<'task-dependency'>(
          'task-dependency',
          `${task.id} ${dependsOnTaskId}`,
        ),
        workspaceId,
        projectId,
        taskId: task.id,
        dependsOnTaskId,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(milestoneDependencies).values(milestoneEdges);
    await transaction.insert(taskDependencies).values(taskEdges);
    await transaction.insert(seedVersions).values({
      id: JUNIPER_PLAN_SEED_ID,
      version: 1,
      checksum: JUNIPER_PLAN_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_PLAN_SEED_ID, version: 1, status: 'applied' };
  });
}
