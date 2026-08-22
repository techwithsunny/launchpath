import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperUatSeed } from '../../fixtures/juniper-uat';
import type { LaunchPathDatabase } from '../client';
import {
  seedVersions,
  uatCaseRequirements,
  uatCases,
  uatResultEvents,
  uatRuns,
  uatSuites,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_UAT_SEED_ID = 'launchpath.public.juniper-metrics.uat';
export const JUNIPER_UAT_SEED_CHECKSUM =
  'sha256:be17fe6f0fb9d23b8227745718fbe7a81e5dc8f256a03f0eb900037942f188aa';
const appliedAt = new Date('2026-08-23T12:00:00.000Z');

export async function seedJuniperUat(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_UAT_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_UAT_SEED_CHECKSUM
      )
        throw new Error('The Juniper UAT seed has an unexpected checksum.');
      return { id: JUNIPER_UAT_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(uatSuites).values({
      id: juniperUatSeed.suite.id,
      workspaceId,
      projectId,
      name: juniperUatSeed.suite.name,
      versionNumber: 1,
      createdAt: appliedAt,
    });
    await transaction.insert(uatCases).values(
      juniperUatSeed.cases.map((testCase, index) => ({
        id: testCase.id,
        workspaceId,
        projectId,
        suiteId: juniperUatSeed.suite.id,
        title: testCase.title,
        owner: testCase.owner,
        testData: testCase.testData,
        steps: testCase.steps,
        expected: testCase.expected,
        coverageException: testCase.coverageException ?? null,
        sortOrder: index + 1,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(uatCaseRequirements).values(
      juniperUatSeed.cases.flatMap((testCase) =>
        testCase.requirementIds.map((requirementId) => ({
          id: deterministicId<'uat-case-requirement'>(
            'uat-case-requirement',
            `${testCase.id} ${requirementId}`,
          ),
          workspaceId,
          projectId,
          caseId: testCase.id,
          requirementId,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(uatRuns).values({
      id: juniperUatSeed.run.id,
      workspaceId,
      projectId,
      suiteId: juniperUatSeed.suite.id,
      createdAt: appliedAt,
    });
    await transaction.insert(uatResultEvents).values(
      juniperUatSeed.results.map((result) => ({
        ...result,
        workspaceId,
        projectId,
        recordedAt: new Date(result.recordedAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_UAT_SEED_ID,
      version: 1,
      checksum: JUNIPER_UAT_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_UAT_SEED_ID, version: 1, status: 'applied' };
  });
}
