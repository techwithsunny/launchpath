import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperIntegrationSeed } from '../../fixtures/juniper-integrations';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  integrationContractTests,
  integrationReadinessChecks,
  integrations,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_INTEGRATION_SEED_ID =
  'launchpath.public.juniper-metrics.integrations';
export const JUNIPER_INTEGRATION_SEED_VERSION = 1;
export const JUNIPER_INTEGRATION_SEED_CHECKSUM =
  'sha256:847d62ecb2148bf02c8594353b1381da653522208585e96a7e86f71f56839545';
const appliedAt = new Date('2026-08-23T11:00:00.000Z');

export async function seedJuniperIntegrations(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_INTEGRATION_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_INTEGRATION_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper integration seed has an unexpected checksum.',
        );
      return { id: JUNIPER_INTEGRATION_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(integrations).values(
      juniperIntegrationSeed.integrations.map((integration) => ({
        id: integration.id,
        workspaceId,
        projectId,
        name: integration.name,
        kind: integration.kind,
        critical: integration.critical,
        owner: integration.owner,
        fixtureVersion: integration.fixtureVersion,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(integrationReadinessChecks).values(
      juniperIntegrationSeed.integrations.flatMap((integration) =>
        integration.checks.map((check) => ({
          ...check,
          workspaceId,
          projectId,
          integrationId: integration.id,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(integrationContractTests).values(
      juniperIntegrationSeed.integrations.flatMap((integration) =>
        integration.tests.map((test) => ({
          id: deterministicId<'integration-test'>(
            'integration-test',
            `${integration.id} ${test.scenario}`,
          ),
          workspaceId,
          projectId,
          integrationId: integration.id,
          scenario: test.scenario,
          passed: test.passed,
          attempts: test.attempts,
          idempotencyKey: test.idempotencyKey ?? null,
          evidence: test.evidence,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_INTEGRATION_SEED_ID,
      version: 1,
      checksum: JUNIPER_INTEGRATION_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_INTEGRATION_SEED_ID, version: 1, status: 'applied' };
  });
}
