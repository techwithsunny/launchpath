import { eq } from 'drizzle-orm';

import {
  JUNIPER_DATA_SEED_CHECKSUM,
  JUNIPER_DATA_SEED_ID,
  JUNIPER_DATA_SEED_VERSION,
  juniperDataMigrationSeed,
} from '../../fixtures/juniper-data-migration';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  dataSources,
  dataUploads,
  seedVersions,
  targetFields,
  targetObjects,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

const appliedAt = new Date('2026-08-22T00:00:00.000Z');

export async function seedJuniperDataMigration(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_DATA_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== JUNIPER_DATA_SEED_VERSION ||
        existing.checksum !== JUNIPER_DATA_SEED_CHECKSUM
      )
        throw new Error('The Juniper data seed has an unexpected checksum.');
      return {
        id: JUNIPER_DATA_SEED_ID,
        version: JUNIPER_DATA_SEED_VERSION,
        status: 'current',
      };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(targetObjects).values(
      juniperDataMigrationSeed.targetObjects.map((object) => ({
        id: object.id,
        workspaceId,
        projectId,
        key: object.key,
        name: object.name,
        versionNumber: object.version,
        status: object.status,
        publishedAt: new Date(object.publishedAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(targetFields).values(
      juniperDataMigrationSeed.targetObjects.flatMap((object) =>
        object.fields.map((field) => ({
          id: field.id,
          workspaceId,
          projectId,
          targetObjectId: object.id,
          key: field.key,
          label: field.label,
          dataType: field.dataType,
          required: field.required,
          referenceObjectKey: field.referenceObjectKey,
          sortOrder: field.sortOrder,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(dataSources).values(
      juniperDataMigrationSeed.files.map((file) => ({
        id: file.sourceId,
        workspaceId,
        projectId,
        name: `${file.objectKey} synthetic source`,
        format: 'csv',
        isSynthetic: true,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(dataUploads).values(
      juniperDataMigrationSeed.files.map((file) => ({
        id: file.uploadId,
        workspaceId,
        projectId,
        dataSourceId: file.sourceId,
        safeFilename: file.filename,
        storageKey: file.storageKey,
        mimeType: 'text/csv',
        byteSize: file.byteSize,
        rowCount: file.rows,
        columnCount: file.columns,
        checksum: file.checksum,
        expiresAt: new Date(file.expiresAt),
        syntheticDataDeclared: file.syntheticDataDeclared,
        processingAuthorityDeclared: true,
        status: 'validated' as const,
        lifecycleOutcome: 'canonical-synthetic-fixture',
        validatedAt: appliedAt,
        createdAt: appliedAt,
        updatedAt: appliedAt,
      })),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_DATA_SEED_ID,
      version: JUNIPER_DATA_SEED_VERSION,
      checksum: JUNIPER_DATA_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: JUNIPER_DATA_SEED_ID,
      version: JUNIPER_DATA_SEED_VERSION,
      status: 'applied',
    };
  });
}
