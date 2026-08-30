import { createHash } from 'node:crypto';

import type { PrivateValidationEvidence } from '../../domain/private-validation';

export function privateValidationEvidenceDigest(
  input: Readonly<{
    evidence: PrivateValidationEvidence;
    actorUserId: string;
    startedAt: string;
    completedAt: string;
  }>,
): string {
  return `sha256:${createHash('sha256')
    .update(
      JSON.stringify({
        evidence: input.evidence,
        actorUserId: input.actorUserId,
        startedAt: input.startedAt,
        completedAt: input.completedAt,
      }),
    )
    .digest('hex')}`;
}
