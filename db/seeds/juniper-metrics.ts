import { and, eq } from 'drizzle-orm';

import {
  JUNIPER_SEED_CHECKSUM,
  JUNIPER_SEED_ID,
  JUNIPER_SEED_VERSION,
  juniperMetricsSeed,
} from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  customers,
  implementationProjects,
  milestones,
  projectWorkstreams,
  risks,
  seedVersions,
  stakeholders,
  tasks,
  workspaces,
} from '../schema';

export type SeedResult = Readonly<{
  id: string;
  version: number;
  status: 'applied' | 'current';
}>;

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperMetrics(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existingVersion] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_SEED_ID))
      .limit(1);

    if (existingVersion !== undefined) {
      if (
        existingVersion.version !== JUNIPER_SEED_VERSION ||
        existingVersion.checksum !== JUNIPER_SEED_CHECKSUM
      ) {
        throw new Error(
          'The Juniper Metrics seed version exists with an unexpected checksum.',
        );
      }

      return {
        id: JUNIPER_SEED_ID,
        version: JUNIPER_SEED_VERSION,
        status: 'current',
      };
    }

    const { workspace, customer, project } = juniperMetricsSeed;

    await transaction
      .insert(workspaces)
      .values(workspace)
      .onConflictDoNothing();
    await transaction
      .insert(customers)
      .values({ ...customer, workspaceId: workspace.id })
      .onConflictDoNothing();
    await transaction
      .insert(implementationProjects)
      .values({
        id: project.id,
        workspaceId: workspace.id,
        customerId: customer.id,
        name: project.name,
        objective: project.objective,
        phase: project.phase,
        targetGoLiveDate: project.targetGoLiveDate,
        isCanonicalSeed: false,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })
      .onConflictDoNothing();

    await transaction
      .insert(stakeholders)
      .values(
        juniperMetricsSeed.stakeholders.map((record) => ({
          id: record.id,
          workspaceId: workspace.id,
          projectId: project.id,
          name: record.name,
          role: record.role,
          organisation: record.organisation,
          createdAt: appliedAt,
          updatedAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(projectWorkstreams)
      .values(
        juniperMetricsSeed.workstreams.map((record) => ({
          ...record,
          workspaceId: workspace.id,
          projectId: project.id,
          createdAt: appliedAt,
          updatedAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(milestones)
      .values(
        juniperMetricsSeed.milestones.map((record) => ({
          ...record,
          workspaceId: workspace.id,
          projectId: project.id,
          createdAt: appliedAt,
          updatedAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(tasks)
      .values(
        juniperMetricsSeed.tasks.map((record) => ({
          ...record,
          workspaceId: workspace.id,
          projectId: project.id,
          createdAt: appliedAt,
          updatedAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(risks)
      .values(
        juniperMetricsSeed.risks.map((record) => ({
          ...record,
          workspaceId: workspace.id,
          projectId: project.id,
          createdAt: appliedAt,
          updatedAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(auditEvents)
      .values(
        juniperMetricsSeed.activity.map((record) => ({
          ...record,
          workspaceId: workspace.id,
          projectId: project.id,
          occurredAt: new Date(record.occurredAt),
          createdAt: appliedAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .update(implementationProjects)
      .set({ isCanonicalSeed: true })
      .where(
        and(
          eq(implementationProjects.workspaceId, workspace.id),
          eq(implementationProjects.id, project.id),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      );

    await transaction.insert(seedVersions).values({
      id: JUNIPER_SEED_ID,
      version: JUNIPER_SEED_VERSION,
      checksum: JUNIPER_SEED_CHECKSUM,
      appliedAt,
    });

    return {
      id: JUNIPER_SEED_ID,
      version: JUNIPER_SEED_VERSION,
      status: 'applied',
    };
  });
}
