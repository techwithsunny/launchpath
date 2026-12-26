import { createHash } from 'node:crypto';

import type { PolicyVersion } from '../../domain/contracts';
import {
  calculateReadiness,
  DEFAULT_READINESS_POLICY_V1,
  type ReadinessCalculation,
  type ReadinessCheckInput,
} from '../../domain/readiness-policy';
import { deriveReadinessEvidence } from '../../domain/readiness-evidence';
import { readinessFacts, type AssuranceRecords } from './records';

export function sha256(value: unknown): string {
  return `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
}

/**
 * The exact records behind a result. Two different sets of evidence can read the
 * same in words, so an approval has to follow the records and not the wording.
 */
function evidenceSources(records: AssuranceRecords) {
  const versions = (
    rows: readonly Readonly<{ id: string; version: number }>[],
  ) => rows.map(({ id, version }) => [id, version]).sort();
  const ids = (rows: readonly Readonly<{ id: string }>[]) =>
    rows.map(({ id }) => id).sort();
  return {
    scope: records.publishedScope?.id ?? null,
    requirements: versions(records.requirements),
    decisions: versions(records.decisions),
    mappings: records.mappings
      .map((row) => [row.id, row.previewId, row.previewDecisionId])
      .sort(),
    integrations: records.integrations
      .map((row) => [row.id, row.version, ...row.evidenceRunIds])
      .sort(),
    cases: records.cases
      .filter(({ retiredAt }) => retiredAt === null)
      .map((row) => [row.id, row.version, row.latest?.id ?? null])
      .sort(),
    defects: versions(records.defects),
    signOffPolicy: records.signOffPolicy?.id ?? null,
    signatures: records.signOffGate.signers
      .map(({ event }) => event?.id ?? null)
      .sort(),
    trainingAssets: ids(records.trainingAssets),
    trainingSessions: versions(records.trainingSessions),
    metrics: ids(records.metrics),
    milestones: versions(records.milestones),
    tasks: versions(records.tasks),
    risks: versions(records.risks),
    statements: ids(records.statements),
  };
}

type StoredCalculation = AssuranceRecords['calculations'][number];

function storedCalculation(row: StoredCalculation): ReadinessCalculation {
  return {
    id: row.id,
    calculatedAt: row.calculatedAt.toISOString(),
    policyVersion: row.policyVersion as PolicyVersion,
    inputs: row.inputs as readonly ReadinessCheckInput[],
    dimensions: row.dimensionResults as ReadinessCalculation['dimensions'],
    rawWeightedScore: row.rawWeightedScore,
    activeCaps: row.activeCaps as ReadinessCalculation['activeCaps'],
    finalScore: row.finalScore,
    label: row.label as ReadinessCalculation['label'],
    explanation: row.explanation as readonly string[],
    changedRecordIds: row.changedRecordIds as readonly string[],
  };
}

/** Works out readiness now and compares it with the last stored calculation. */
export function currentReadiness(
  records: AssuranceRecords,
  at: Readonly<{ id: string; now: Date }>,
) {
  const evidence = deriveReadinessEvidence(
    readinessFacts(records, at.now.toISOString().slice(0, 10)),
  );
  const digest = sha256({
    policy: DEFAULT_READINESS_POLICY_V1.policyVersion,
    ...evidence,
    sources: evidenceSources(records),
  });
  const row = records.calculations.at(-1) ?? null;
  const stored = row ? storedCalculation(row) : null;
  const result = calculateReadiness({
    id: at.id,
    calculatedAt: at.now.toISOString(),
    ...evidence,
    ...(stored ? { previous: stored } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return {
    live: result.value,
    digest,
    stored,
    /** True while the stored calculation still matches the records. */
    isCurrent: row !== null && row.evidenceDigest === digest,
  } as const;
}
