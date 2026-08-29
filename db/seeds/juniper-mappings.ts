import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperDataMigrationSeed } from '../../fixtures/juniper-data-migration';
import { juniperMappingSeed } from '../../fixtures/juniper-mappings';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import { mappingRules, mappingSets, seedVersions } from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_MAPPING_SEED_ID =
  'launchpath.public.juniper-metrics.mappings';
export const JUNIPER_MAPPING_SEED_VERSION = 1;
export const JUNIPER_MAPPING_SEED_CHECKSUM =
  'sha256:71b6950d2bb5245c15c9ac3abec715598668aad317001f59639926ade1c65b75';
const appliedAt = new Date('2026-08-23T00:00:00.000Z');

export async function seedJuniperMappings(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_MAPPING_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== JUNIPER_MAPPING_SEED_VERSION ||
        existing.checksum !== JUNIPER_MAPPING_SEED_CHECKSUM
      )
        throw new Error('The Juniper mapping seed has an unexpected checksum.');
      return {
        id: JUNIPER_MAPPING_SEED_ID,
        version: JUNIPER_MAPPING_SEED_VERSION,
        status: 'current',
      };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    for (const set of juniperMappingSeed.mappingSets) {
      const targetObject = juniperDataObject(set.objectKey);
      await transaction.insert(mappingSets).values({
        id: set.id,
        workspaceId,
        projectId,
        targetObjectId: targetObject.id,
        versionNumber: set.version,
        status: 'published',
        publishedAt: appliedAt,
        createdAt: appliedAt,
      });
      await transaction.insert(mappingRules).values(
        set.mappings.map((mapping, index) => ({
          id: deterministicId<'mapping-rule'>(
            'mapping-rule',
            `${set.id} ${mapping.target}`,
          ),
          workspaceId,
          projectId,
          mappingSetId: set.id,
          targetFieldKey: mapping.target,
          ruleKind: mapping.rules[0]?.kind ?? 'copy',
          configuration: mapping.rules[0] ?? {},
          sortOrder: index + 1,
          createdAt: appliedAt,
        })),
      );
    }
    await transaction.insert(seedVersions).values({
      id: JUNIPER_MAPPING_SEED_ID,
      version: JUNIPER_MAPPING_SEED_VERSION,
      checksum: JUNIPER_MAPPING_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: JUNIPER_MAPPING_SEED_ID,
      version: JUNIPER_MAPPING_SEED_VERSION,
      status: 'applied',
    };
  });
}

function juniperDataObject(objectKey: string) {
  const object = juniperDataMigrationSeed.targetObjects.find(
    (candidate) => candidate.key === objectKey,
  );
  if (!object) throw new Error(`Missing target object ${objectKey}.`);
  return object;
}
