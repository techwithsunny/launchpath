export const SANDBOX_TTL_HOURS = 24;
export const SANDBOX_CREATION_LIMIT = 4;
export const SANDBOX_RATE_WINDOW_MINUTES = 60;

export const sandboxSources = ['juniper-metrics', 'northstar-freight'] as const;
export type SandboxSource = (typeof sandboxSources)[number];

export type SandboxMutation =
  | Readonly<{ kind: 'mapping'; outcome: 'pass' | 'fail' }>
  | Readonly<{ kind: 'uat'; outcome: 'pass' | 'fail' }>
  | Readonly<{ kind: 'risk'; outcome: 'accepted' | 'open' }>;

export type SandboxSnapshot = Readonly<{
  source: SandboxSource;
  projectName: string;
  productName: string;
  mappingOutcome: 'pass' | 'fail';
  uatOutcome: 'pass' | 'fail';
  riskOutcome: 'accepted' | 'open';
  readiness: Readonly<{
    rawScore: number;
    activeGateCount: number;
    finalScore: number;
    label: 'ready' | 'not-ready';
  }>;
  revision: number;
  audit: readonly Readonly<{
    action: string;
    occurredAt: string;
    summary: string;
  }>[];
}>;

const sourceProfiles: Record<
  SandboxSource,
  Readonly<{
    projectName: string;
    productName: string;
    baseRawScore: number;
    baseGateCount: number;
    mappingOutcome: 'pass' | 'fail';
    uatOutcome: 'pass' | 'fail';
    riskOutcome: 'accepted' | 'open';
  }>
> = {
  'juniper-metrics': {
    projectName: 'Juniper Metrics',
    productName: 'RelayCRM Growth rollout',
    baseRawScore: 91,
    baseGateCount: 0,
    mappingOutcome: 'pass',
    uatOutcome: 'pass',
    riskOutcome: 'accepted',
  },
  'northstar-freight': {
    projectName: 'Northstar Freight',
    productName: 'RelayCRM Enterprise rollout',
    baseRawScore: 81,
    baseGateCount: 4,
    mappingOutcome: 'fail',
    uatOutcome: 'fail',
    riskOutcome: 'open',
  },
};

function calculateReadiness(
  source: SandboxSource,
  outcomes: Pick<
    SandboxSnapshot,
    'mappingOutcome' | 'uatOutcome' | 'riskOutcome'
  >,
): SandboxSnapshot['readiness'] {
  const profile = sourceProfiles[source];
  const changedGateCount =
    Number(outcomes.mappingOutcome === 'fail') +
    Number(outcomes.uatOutcome === 'fail') +
    Number(outcomes.riskOutcome === 'open');
  const profileGateCount =
    Number(profile.mappingOutcome === 'fail') +
    Number(profile.uatOutcome === 'fail') +
    Number(profile.riskOutcome === 'open');
  const activeGateCount = Math.max(
    0,
    profile.baseGateCount - profileGateCount + changedGateCount,
  );
  const rawScore = Math.max(
    0,
    Math.min(
      100,
      profile.baseRawScore -
        (outcomes.mappingOutcome === 'fail' ? 8 : 0) -
        (outcomes.uatOutcome === 'fail' ? 7 : 0) -
        (outcomes.riskOutcome === 'open' ? 5 : 0) +
        (profile.mappingOutcome === 'fail' ? 8 : 0) +
        (profile.uatOutcome === 'fail' ? 7 : 0) +
        (profile.riskOutcome === 'open' ? 5 : 0),
    ),
  );
  const finalScore = activeGateCount > 0 ? Math.min(rawScore, 59) : rawScore;
  return {
    rawScore,
    activeGateCount,
    finalScore,
    label: finalScore >= 85 ? 'ready' : 'not-ready',
  };
}

export function cloneSandboxSource(
  source: SandboxSource,
  occurredAt: string,
): SandboxSnapshot {
  const profile = sourceProfiles[source];
  const outcomes = {
    mappingOutcome: profile.mappingOutcome,
    uatOutcome: profile.uatOutcome,
    riskOutcome: profile.riskOutcome,
  } as const;
  return {
    source,
    projectName: profile.projectName,
    productName: profile.productName,
    ...outcomes,
    readiness: calculateReadiness(source, outcomes),
    revision: 1,
    audit: [
      {
        action: 'sandbox.created',
        occurredAt,
        summary: 'Disposable copy created from a read-only fictional seed.',
      },
    ],
  };
}

export function mutateSandbox(
  snapshot: SandboxSnapshot,
  mutation: SandboxMutation,
  occurredAt: string,
): SandboxSnapshot {
  const outcomes = {
    mappingOutcome:
      mutation.kind === 'mapping' ? mutation.outcome : snapshot.mappingOutcome,
    uatOutcome:
      mutation.kind === 'uat' ? mutation.outcome : snapshot.uatOutcome,
    riskOutcome:
      mutation.kind === 'risk' ? mutation.outcome : snapshot.riskOutcome,
  } as const;
  return {
    ...snapshot,
    ...outcomes,
    readiness: calculateReadiness(snapshot.source, outcomes),
    revision: snapshot.revision + 1,
    audit: [
      ...snapshot.audit,
      {
        action: `sandbox.${mutation.kind}.changed`,
        occurredAt,
        summary: `Synthetic ${mutation.kind} outcome changed to ${mutation.outcome}.`,
      },
    ],
  };
}

export function expiresSandboxAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + SANDBOX_TTL_HOURS * 60 * 60 * 1000);
}

export function isSandboxExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function sandboxExpiryNotice(
  expiresAt: Date,
  now: Date,
): 'expired' | 'expires-soon' | 'active' {
  const remaining = expiresAt.getTime() - now.getTime();
  if (remaining <= 0) return 'expired';
  return remaining <= 60 * 60 * 1000 ? 'expires-soon' : 'active';
}
