import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import {
  JUNIPER_PROCESS_SEED_CHECKSUM,
  JUNIPER_PROCESS_SEED_ID,
  JUNIPER_PROCESS_SEED_VERSION,
  juniperProcessMapSeed,
} from '../../fixtures/juniper-process-map';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  processMaps,
  processStepRequirements,
  processStepRevisions,
  processSteps,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperProcessMap(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_PROCESS_SEED_ID))
      .limit(1);
    if (existing !== undefined) {
      if (
        existing.version !== JUNIPER_PROCESS_SEED_VERSION ||
        existing.checksum !== JUNIPER_PROCESS_SEED_CHECKSUM
      ) {
        throw new Error('The Juniper process seed has an unexpected checksum.');
      }
      return {
        id: JUNIPER_PROCESS_SEED_ID,
        version: JUNIPER_PROCESS_SEED_VERSION,
        status: 'current',
      };
    }

    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(processMaps).values({
      id: juniperProcessMapSeed.map.id,
      workspaceId,
      projectId,
      name: juniperProcessMapSeed.map.name,
      versionNumber: juniperProcessMapSeed.map.version,
      status: juniperProcessMapSeed.map.status,
      confirmedAt: new Date(juniperProcessMapSeed.map.confirmedAt),
      createdAt: appliedAt,
      updatedAt: appliedAt,
    });
    await transaction.insert(processSteps).values(
      juniperProcessMapSeed.steps.map((record) => ({
        id: record.id,
        workspaceId,
        projectId,
        processMapId: juniperProcessMapSeed.map.id,
        lane: record.lane,
        name: record.name,
        actor: record.actor,
        inputs: record.inputs,
        outputs: record.outputs,
        systems: record.systems,
        painPoints: record.painPoints,
        futureStateNote: record.futureStateNote,
        sortOrder: record.sortOrder,
        deletedAt: record.deletedAt ? new Date(record.deletedAt) : null,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(processStepRevisions).values(
      juniperProcessMapSeed.revisions.map((revision) => ({
        id: revision.id,
        workspaceId,
        projectId,
        processStepId: revision.stepId,
        revisionNumber: revision.revisionNumber,
        changeKind: revision.changeKind,
        previousSortOrder: revision.previousSortOrder,
        nextSortOrder: revision.nextSortOrder,
        snapshot: revision.snapshot,
        reason: revision.reason,
        occurredAt: new Date(revision.occurredAt),
        createdAt: appliedAt,
      })),
    );

    const links = juniperProcessMapSeed.steps.flatMap((record) =>
      record.requirementIds.map((requirementId) => ({
        id: deterministicId<'process-step-requirement'>(
          'process-step-requirement',
          `${record.id} ${requirementId}`,
        ),
        workspaceId,
        projectId,
        processStepId: record.id,
        requirementId,
        context:
          record.painPoints.length > 0
            ? ('pain-point' as const)
            : ('stage' as const),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(processStepRequirements).values(links);
    await transaction.insert(seedVersions).values({
      id: JUNIPER_PROCESS_SEED_ID,
      version: JUNIPER_PROCESS_SEED_VERSION,
      checksum: JUNIPER_PROCESS_SEED_CHECKSUM,
      appliedAt,
    });

    return {
      id: JUNIPER_PROCESS_SEED_ID,
      version: JUNIPER_PROCESS_SEED_VERSION,
      status: 'applied',
    };
  });
}
