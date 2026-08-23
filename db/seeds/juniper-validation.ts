import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperMappingSeed } from '../../fixtures/juniper-mappings';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperValidationSeed } from '../../fixtures/juniper-validation';
import type { LaunchPathDatabase } from '../client';
import {
  seedVersions,
  validationIssues,
  validationRules,
  validationRuns,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_VALIDATION_SEED_ID =
  'launchpath.public.juniper-metrics.validation';
export const JUNIPER_VALIDATION_SEED_VERSION = 1;
export const JUNIPER_VALIDATION_SEED_CHECKSUM =
  'sha256:64a2fe7a36a739d88c3386be6dfcae402b7ecf676e91e7143263ea20b00976f7';
const appliedAt = new Date('2026-08-23T09:20:00.000Z');

export async function seedJuniperValidation(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_VALIDATION_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== JUNIPER_VALIDATION_SEED_VERSION ||
        existing.checksum !== JUNIPER_VALIDATION_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper validation seed has an unexpected checksum.',
        );
      return {
        id: JUNIPER_VALIDATION_SEED_ID,
        version: JUNIPER_VALIDATION_SEED_VERSION,
        status: 'current',
      };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    const dealMapping = juniperMappingSeed.mappingSets.find(
      ({ objectKey }) => objectKey === 'deal',
    );
    if (!dealMapping) throw new Error('The deal mapping set is required.');
    await transaction.insert(validationRuns).values({
      id: juniperValidationSeed.run.id,
      workspaceId,
      projectId,
      mappingSetId: dealMapping.id,
      validatorVersion: 1,
      inputRows: 3,
      durationMs: 8,
      executedAt: appliedAt,
      createdAt: appliedAt,
    });
    await transaction.insert(validationRules).values(
      juniperValidationSeed.rules.map((rule) => ({
        id: rule.id,
        workspaceId,
        projectId,
        validationRunId: juniperValidationSeed.run.id,
        fieldKey: rule.field,
        ruleKind: rule.kind,
        severity: rule.severity,
        configuration: rule.parameter ?? {},
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(validationIssues).values(
      juniperValidationSeed.issues.map((issue) => {
        const linked = juniperValidationSeed.rules.find(
          (rule) => rule.kind === issue.ruleKind && rule.field === issue.field,
        );
        if (!linked) throw new Error(`Missing validator for ${issue.field}.`);
        return {
          id: deterministicId<'validation-issue'>(
            'validation-issue',
            `${juniperValidationSeed.run.id} ${issue.rowNumber} ${issue.field}`,
          ),
          workspaceId,
          projectId,
          validationRunId: juniperValidationSeed.run.id,
          validationRuleId: linked.id,
          rowNumber: issue.rowNumber,
          fieldKey: issue.field,
          severity: issue.severity,
          disposition: issue.disposition,
          safePreview: issue.safeValue,
          message: issue.message,
          createdAt: appliedAt,
        };
      }),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_VALIDATION_SEED_ID,
      version: 1,
      checksum: JUNIPER_VALIDATION_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_VALIDATION_SEED_ID, version: 1, status: 'applied' };
  });
}
