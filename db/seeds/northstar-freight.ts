import { and, eq } from 'drizzle-orm';

import {
  NORTHSTAR_SEED_CHECKSUM,
  NORTHSTAR_SEED_ID,
  NORTHSTAR_SEED_VERSION,
  northstarFreightSeed,
} from '../../fixtures/northstar-freight';
import { northstarCurrentReadiness } from '../../fixtures/northstar-readiness';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  customers,
  implementationProjects,
  milestones,
  projectWorkstreams,
  readinessCalculations,
  risks,
  seedVersions,
  stakeholders,
  tasks,
  workspaces,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-10-12T17:05:00.000Z');

export async function seedNorthstarFreight(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, NORTHSTAR_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== NORTHSTAR_SEED_VERSION ||
        existing.checksum !== NORTHSTAR_SEED_CHECKSUM
      )
        throw new Error('The Northstar seed has an unexpected checksum.');
      return {
        id: NORTHSTAR_SEED_ID,
        version: NORTHSTAR_SEED_VERSION,
        status: 'current',
      };
    }

    const { workspace, customer, project } = northstarFreightSeed;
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
    await transaction.insert(stakeholders).values(
      northstarFreightSeed.stakeholders.map((record) => ({
        id: record.id,
        workspaceId: workspace.id,
        projectId: project.id,
        name: record.name,
        role: record.role,
        organisation: record.organisation,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(projectWorkstreams).values(
      northstarFreightSeed.workstreams.map((record) => ({
        ...record,
        workspaceId: workspace.id,
        projectId: project.id,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(milestones).values(
      northstarFreightSeed.milestones.map((record) => ({
        ...record,
        workspaceId: workspace.id,
        projectId: project.id,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(tasks).values(
      northstarFreightSeed.tasks.map((record) => ({
        ...record,
        workspaceId: workspace.id,
        projectId: project.id,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(risks).values(
      northstarFreightSeed.risks.map((record) => ({
        ...record,
        workspaceId: workspace.id,
        projectId: project.id,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(auditEvents).values(
      northstarFreightSeed.activity.map((record) => ({
        ...record,
        workspaceId: workspace.id,
        projectId: project.id,
        occurredAt: new Date(record.occurredAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(readinessCalculations).values({
      id: northstarCurrentReadiness.id,
      workspaceId: workspace.id,
      projectId: project.id,
      policyVersion: northstarCurrentReadiness.policyVersion,
      previousCalculationId: null,
      inputs: northstarCurrentReadiness.inputs,
      dimensionResults: northstarCurrentReadiness.dimensions,
      rawWeightedScore: northstarCurrentReadiness.rawWeightedScore,
      activeCaps: northstarCurrentReadiness.activeCaps,
      finalScore: northstarCurrentReadiness.finalScore,
      label: northstarCurrentReadiness.label,
      explanation: northstarCurrentReadiness.explanation,
      changedRecordIds: northstarCurrentReadiness.changedRecordIds,
      calculatedAt: new Date(northstarCurrentReadiness.calculatedAt),
      createdAt: appliedAt,
    });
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
      id: NORTHSTAR_SEED_ID,
      version: NORTHSTAR_SEED_VERSION,
      checksum: NORTHSTAR_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: NORTHSTAR_SEED_ID,
      version: NORTHSTAR_SEED_VERSION,
      status: 'applied',
    };
  });
}
