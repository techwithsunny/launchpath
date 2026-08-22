import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import {
  JUNIPER_SCOPE_SEED_CHECKSUM,
  JUNIPER_SCOPE_SEED_ID,
  JUNIPER_SCOPE_SEED_VERSION,
  juniperScopeSeed,
} from '../../fixtures/juniper-scope';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  approvalEvents,
  auditEvents,
  changeRequests,
  scopeBaselines,
  scopeItemRequirements,
  scopeItems,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperScope(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_SCOPE_SEED_ID))
      .limit(1);
    if (existing !== undefined) {
      if (
        existing.version !== JUNIPER_SCOPE_SEED_VERSION ||
        existing.checksum !== JUNIPER_SCOPE_SEED_CHECKSUM
      ) {
        throw new Error('The Juniper scope seed has an unexpected checksum.');
      }
      return {
        id: JUNIPER_SCOPE_SEED_ID,
        version: JUNIPER_SCOPE_SEED_VERSION,
        status: 'current',
      };
    }

    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(scopeBaselines).values(
      juniperScopeSeed.baselines.map((baseline) => ({
        id: baseline.id,
        workspaceId,
        projectId,
        versionNumber: baseline.version,
        status: baseline.status,
        previousBaselineId: baseline.previousBaselineId,
        publishedAt: new Date(baseline.publishedAt),
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );

    const allItems = juniperScopeSeed.baselines.flatMap(
      (baseline) => baseline.items,
    );
    await transaction.insert(scopeItems).values(
      allItems.map((item) => ({
        id: item.id,
        workspaceId,
        projectId,
        baselineId: item.baselineId,
        key: item.key,
        type: item.type,
        statement: item.statement,
        ownerStakeholderId: item.ownerStakeholderId,
        ownerException: item.ownerException,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );

    const links = allItems.flatMap((item) =>
      item.requirementIds.map((requirementId) => ({
        id: deterministicId<'scope-item-requirement'>(
          'scope-item-requirement',
          `${item.id} ${requirementId}`,
        ),
        workspaceId,
        projectId,
        scopeItemId: item.id,
        requirementId,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(scopeItemRequirements).values(links);

    await transaction.insert(changeRequests).values(
      juniperScopeSeed.changeRequests.map((change) => ({
        id: change.id,
        workspaceId,
        projectId,
        key: change.key,
        reason: change.reason,
        scheduleImpactDays: change.scheduleImpactDays,
        effortImpact: change.effortImpact,
        riskImpact: change.riskImpact,
        status: change.status,
        sourceBaselineId: change.sourceBaselineId,
        resultingBaselineId: change.resultingBaselineId,
        ownerStakeholderId: change.ownerStakeholderId,
        decidedAt: new Date(change.decidedAt),
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(approvalEvents).values(
      juniperScopeSeed.changeRequests.map((change) => ({
        id: change.approval.id,
        workspaceId,
        projectId,
        subjectType: 'change-request',
        subjectId: change.id,
        actorStakeholderId: change.approval.actorStakeholderId,
        outcome: change.approval.outcome,
        statement: change.approval.statement,
        occurredAt: new Date(change.approval.occurredAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(auditEvents).values(
      juniperScopeSeed.changeRequests.map((change) => ({
        id: change.audit.id,
        workspaceId,
        projectId,
        actorId: change.audit.actorId,
        actorKind: 'authenticated-member',
        occurredAt: new Date(change.audit.occurredAt),
        action: change.audit.action,
        entityType: 'change-request',
        entityId: change.id,
        reason: change.audit.reason,
        correlationId: change.audit.correlationId,
        source: 'seed',
        beforeSummary: { version: 1, status: 'proposed' },
        afterSummary: { version: 2, status: 'approved' },
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_SCOPE_SEED_ID,
      version: JUNIPER_SCOPE_SEED_VERSION,
      checksum: JUNIPER_SCOPE_SEED_CHECKSUM,
      appliedAt,
    });

    return {
      id: JUNIPER_SCOPE_SEED_ID,
      version: JUNIPER_SCOPE_SEED_VERSION,
      status: 'applied',
    };
  });
}
