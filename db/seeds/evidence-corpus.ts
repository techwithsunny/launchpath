import { eq } from 'drizzle-orm';

import { evidenceCorpusSeed } from '../../fixtures/evidence-corpus';
import { CorpusIngestionService } from '../../modules/copilot/corpus-ingestion';
import type { LaunchPathDatabase } from '../client';
import { PostgresCorpusRepository } from '../repositories/corpus-repository';
import { seedVersions } from '../schema';
import type { SeedResult } from './juniper-metrics';

export const EVIDENCE_CORPUS_SEED_ID = 'launchpath.public.evidence-corpus';
export const EVIDENCE_CORPUS_SEED_VERSION = 1;
export const EVIDENCE_CORPUS_SEED_CHECKSUM =
  'sha256:ced88661e06df722db8cd2e1f0ef5e3ab5e9dac4254df57c3412785025f2c770';
const indexedAt = '2026-10-12T17:10:00.000Z';

export async function seedEvidenceCorpus(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  const [existing] = await database
    .select()
    .from(seedVersions)
    .where(eq(seedVersions.id, EVIDENCE_CORPUS_SEED_ID))
    .limit(1);
  if (existing) {
    if (
      existing.version !== EVIDENCE_CORPUS_SEED_VERSION ||
      existing.checksum !== EVIDENCE_CORPUS_SEED_CHECKSUM
    )
      throw new Error('The evidence corpus seed has an unexpected checksum.');
    return {
      id: EVIDENCE_CORPUS_SEED_ID,
      version: EVIDENCE_CORPUS_SEED_VERSION,
      status: 'current',
    };
  }
  const service = new CorpusIngestionService(
    new PostgresCorpusRepository(database),
  );
  for (const record of evidenceCorpusSeed)
    await service.ingest(record, indexedAt);
  await database.insert(seedVersions).values({
    id: EVIDENCE_CORPUS_SEED_ID,
    version: EVIDENCE_CORPUS_SEED_VERSION,
    checksum: EVIDENCE_CORPUS_SEED_CHECKSUM,
    appliedAt: new Date(indexedAt),
  });
  return {
    id: EVIDENCE_CORPUS_SEED_ID,
    version: EVIDENCE_CORPUS_SEED_VERSION,
    status: 'applied',
  };
}
