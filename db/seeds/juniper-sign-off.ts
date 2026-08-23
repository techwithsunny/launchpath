import { eq } from 'drizzle-orm';

import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperSignOffSeed } from '../../fixtures/juniper-sign-off';
import type { LaunchPathDatabase } from '../client';
import {
  seedVersions,
  signOffEvents,
  signOffPolicies,
  signOffScopeChanges,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_SIGN_OFF_SEED_ID =
  'launchpath.public.juniper-metrics.sign-off';
export const JUNIPER_SIGN_OFF_SEED_CHECKSUM =
  'sha256:e94729cfde12ce7200a12c2ac6b87aa58aa583ccacbdff5dbfd16cc681f10672';
const appliedAt = new Date('2026-08-23T17:45:00.000Z');

export async function seedJuniperSignOff(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_SIGN_OFF_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_SIGN_OFF_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper sign-off seed has an unexpected checksum.',
        );
      return { id: JUNIPER_SIGN_OFF_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(signOffPolicies).values({
      ...juniperSignOffSeed.policy,
      workspaceId,
      projectId,
      requiredSigners: juniperSignOffSeed.requiredSigners,
      createdAt: appliedAt,
    });
    await transaction.insert(signOffScopeChanges).values(
      juniperSignOffSeed.changes.map((change) => ({
        ...change,
        workspaceId,
        projectId,
        policyId: juniperSignOffSeed.policy.id,
        occurredAt: new Date(change.occurredAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(signOffEvents).values(
      juniperSignOffSeed.events.map((event) => ({
        ...event,
        workspaceId,
        projectId,
        policyId: juniperSignOffSeed.policy.id,
        occurredAt: new Date(event.occurredAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_SIGN_OFF_SEED_ID,
      version: 1,
      checksum: JUNIPER_SIGN_OFF_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_SIGN_OFF_SEED_ID, version: 1, status: 'applied' };
  });
}
