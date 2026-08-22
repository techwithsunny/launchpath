import { eq } from 'drizzle-orm';

import {
  JUNIPER_DISCOVERY_SEED_CHECKSUM,
  JUNIPER_DISCOVERY_SEED_ID,
  JUNIPER_DISCOVERY_SEED_VERSION,
  juniperDiscoverySeed,
} from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  questionnaireQuestions,
  questionnaireResponses,
  questionnaireRuns,
  questionnaireTemplates,
  requirements,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperDiscovery(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_DISCOVERY_SEED_ID))
      .limit(1);

    if (existing !== undefined) {
      if (
        existing.version !== JUNIPER_DISCOVERY_SEED_VERSION ||
        existing.checksum !== JUNIPER_DISCOVERY_SEED_CHECKSUM
      ) {
        throw new Error(
          'The Juniper discovery seed exists with an unexpected checksum.',
        );
      }
      return {
        id: JUNIPER_DISCOVERY_SEED_ID,
        version: JUNIPER_DISCOVERY_SEED_VERSION,
        status: 'current',
      };
    }

    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    const respondentStakeholderId = juniperMetricsSeed.stakeholders.find(
      (stakeholder) => stakeholder.name === 'Priya Nair',
    )?.id;
    if (respondentStakeholderId === undefined) {
      throw new Error(
        'The Juniper discovery seed needs its fictional respondent.',
      );
    }

    await transaction.insert(questionnaireTemplates).values({
      id: juniperDiscoverySeed.template.id,
      workspaceId,
      name: juniperDiscoverySeed.template.name,
      versionNumber: juniperDiscoverySeed.template.version,
      status: juniperDiscoverySeed.template.status,
      publishedAt: new Date(juniperDiscoverySeed.run.startedAt),
      createdAt: appliedAt,
      updatedAt: appliedAt,
    });
    await transaction.insert(questionnaireQuestions).values(
      juniperDiscoverySeed.questions.map((question) => ({
        ...question,
        workspaceId,
        templateId: juniperDiscoverySeed.template.id,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(questionnaireRuns).values({
      id: juniperDiscoverySeed.run.id,
      workspaceId,
      projectId,
      templateId: juniperDiscoverySeed.template.id,
      status: juniperDiscoverySeed.run.status,
      startedAt: new Date(juniperDiscoverySeed.run.startedAt),
      confirmedAt: new Date(juniperDiscoverySeed.run.confirmedAt),
      createdAt: appliedAt,
      updatedAt: appliedAt,
    });
    await transaction.insert(questionnaireResponses).values(
      juniperDiscoverySeed.responses.map((response) => ({
        id: response.id,
        workspaceId,
        projectId,
        runId: juniperDiscoverySeed.run.id,
        questionId: response.questionId,
        respondentStakeholderId,
        answer: response.answer,
        status: response.state,
        clarification: response.clarification ?? null,
        supersedesResponseId: response.supersedesResponseId ?? null,
        respondedAt: new Date(response.respondedAt),
        confirmedAt:
          response.state === 'confirmed'
            ? new Date(response.respondedAt)
            : null,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(requirements).values(
      juniperDiscoverySeed.requirements.map((requirement) => ({
        ...requirement,
        workspaceId,
        projectId,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_DISCOVERY_SEED_ID,
      version: JUNIPER_DISCOVERY_SEED_VERSION,
      checksum: JUNIPER_DISCOVERY_SEED_CHECKSUM,
      appliedAt,
    });

    return {
      id: JUNIPER_DISCOVERY_SEED_ID,
      version: JUNIPER_DISCOVERY_SEED_VERSION,
      status: 'applied',
    };
  });
}
