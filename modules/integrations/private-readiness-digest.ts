import { createHash } from 'node:crypto';

import type {
  PrivateIntegrationCheckType,
  PrivateIntegrationPlanFields,
  PrivateIntegrationRunPins,
} from '../../domain/integration-readiness';
import {
  privateIntegrationPlanProjection,
  stablePrivateIntegrationSerialize,
} from '../../domain/integration-readiness';

export function privateIntegrationPlanDigest(
  plan: PrivateIntegrationPlanFields,
): string {
  return `sha256:${createHash('sha256')
    .update(
      stablePrivateIntegrationSerialize(privateIntegrationPlanProjection(plan)),
    )
    .digest('hex')}`;
}

export function privateIntegrationEvidenceDigest(
  input: Readonly<{
    integrationId: string;
    checkType: PrivateIntegrationCheckType;
    outcome: 'passed' | 'failed';
    attempts: number;
    evidenceCode: string;
    planSnapshotDigest: string;
    pins: PrivateIntegrationRunPins;
  }>,
): string {
  const canonical = stablePrivateIntegrationSerialize({
    integrationId: input.integrationId,
    checkType: input.checkType,
    outcome: input.outcome,
    attempts: input.attempts,
    evidenceCode: input.evidenceCode,
    planSnapshotDigest: input.planSnapshotDigest,
    pins: input.pins,
  });
  return `sha256:${createHash('sha256').update(canonical).digest('hex')}`;
}
