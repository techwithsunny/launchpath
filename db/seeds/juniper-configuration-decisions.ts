import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import {
  JUNIPER_DECISIONS_SEED_CHECKSUM,
  JUNIPER_DECISIONS_SEED_ID,
  JUNIPER_DECISIONS_SEED_VERSION,
  juniperConfigurationDecisionsSeed,
} from '../../fixtures/juniper-configuration-decisions';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  approvalEvents,
  auditEvents,
  configurationDecisionOptions,
  configurationDecisionRequirements,
  configurationDecisions,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperConfigurationDecisions(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_DECISIONS_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== JUNIPER_DECISIONS_SEED_VERSION ||
        existing.checksum !== JUNIPER_DECISIONS_SEED_CHECKSUM
      ) {
        throw new Error(
          'The Juniper decision seed has an unexpected checksum.',
        );
      }
      return {
        id: JUNIPER_DECISIONS_SEED_ID,
        version: JUNIPER_DECISIONS_SEED_VERSION,
        status: 'current',
      };
    }

    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(configurationDecisions).values(
      juniperConfigurationDecisionsSeed.decisions.map((decision) => ({
        id: decision.id,
        workspaceId,
        projectId,
        key: decision.key,
        title: decision.title,
        rationale: decision.rationale,
        selectedOption: decision.selectedOption,
        ownerStakeholderId: decision.ownerStakeholderId,
        dueDate: decision.dueDate,
        status: decision.status,
        decidedAt: decision.decidedAt ? new Date(decision.decidedAt) : null,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(configurationDecisionOptions).values(
      juniperConfigurationDecisionsSeed.decisions.flatMap((decision) =>
        decision.options.map((option) => ({
          ...option,
          workspaceId,
          projectId,
          decisionId: decision.id,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(configurationDecisionRequirements).values(
      juniperConfigurationDecisionsSeed.decisions.flatMap((decision) =>
        decision.requirementIds.map((requirementId) => ({
          id: deterministicId<'configuration-decision-requirement'>(
            'configuration-decision-requirement',
            `${decision.id} ${requirementId}`,
          ),
          workspaceId,
          projectId,
          decisionId: decision.id,
          requirementId,
          createdAt: appliedAt,
        })),
      ),
    );

    const approved = juniperConfigurationDecisionsSeed.decisions.filter(
      (decision) => decision.approval !== null,
    );
    await transaction.insert(approvalEvents).values(
      approved.map((decision) => {
        const approval = decision.approval;
        if (!approval) throw new Error('Missing decision approval.');
        return {
          id: approval.id,
          workspaceId,
          projectId,
          subjectType: 'configuration-decision',
          subjectId: decision.id,
          actorStakeholderId: approval.actorStakeholderId,
          outcome: approval.outcome,
          statement: approval.statement,
          occurredAt: new Date(approval.occurredAt),
          createdAt: appliedAt,
        };
      }),
    );
    await transaction.insert(auditEvents).values(
      approved.map((decision) => {
        const approval = decision.approval;
        if (!approval) throw new Error('Missing decision approval.');
        return {
          id: deterministicId<'audit-event'>(
            'audit-event',
            `${decision.id} approved`,
          ),
          workspaceId,
          projectId,
          actorId: approval.actorStakeholderId,
          actorKind: 'authenticated-member' as const,
          occurredAt: new Date(approval.occurredAt),
          action: 'configuration.decision.approved',
          entityType: 'configuration-decision',
          entityId: decision.id,
          reason: `Fictional approval recorded for ${decision.key}.`,
          correlationId: `seed-juniper-${decision.key.toLowerCase()}-approved`,
          source: 'seed' as const,
          beforeSummary: { status: 'proposed' },
          afterSummary: {
            status: 'approved',
            decision: decision.selectedOption,
          },
          createdAt: appliedAt,
        };
      }),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_DECISIONS_SEED_ID,
      version: JUNIPER_DECISIONS_SEED_VERSION,
      checksum: JUNIPER_DECISIONS_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: JUNIPER_DECISIONS_SEED_ID,
      version: JUNIPER_DECISIONS_SEED_VERSION,
      status: 'applied',
    };
  });
}
