export type IntegrationCheck = Readonly<{
  id: string;
  label: string;
  required: boolean;
  passed: boolean;
  evidence: string;
}>;
export type ContractScenario =
  | 'happy-path'
  | 'malformed-payload'
  | 'timeout'
  | 'retry'
  | 'duplicate-delivery'
  | 'rate-limit'
  | 'signature-failure';
export type ContractTestResult = Readonly<{
  scenario: ContractScenario;
  passed: boolean;
  attempts: number;
  idempotencyKey?: string;
  evidence: string;
}>;

export function integrationReadiness(checks: readonly IntegrationCheck[]) {
  const required = checks.filter(({ required }) => required);
  const failedRequired = required.filter(({ passed }) => !passed);
  return {
    status:
      failedRequired.length === 0 ? ('ready' as const) : ('blocked' as const),
    passedRequired: required.length - failedRequired.length,
    requiredTotal: required.length,
    failedRequired,
  };
}

export function executeMockContractScenario(
  scenario: ContractScenario,
): ContractTestResult {
  const outcomes: Record<ContractScenario, ContractTestResult> = {
    'happy-path': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Synthetic 202 response matched schema v1.',
    },
    'malformed-payload': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Malformed fixture rejected with safe 400 response.',
    },
    timeout: {
      scenario,
      passed: true,
      attempts: 3,
      evidence: 'Three bounded attempts ended in a recorded timeout.',
    },
    retry: {
      scenario,
      passed: true,
      attempts: 2,
      evidence: 'Transient 503 retried once with deterministic backoff.',
    },
    'duplicate-delivery': {
      scenario,
      passed: true,
      attempts: 2,
      idempotencyKey: 'synthetic-event-0042',
      evidence:
        'Second delivery returned the original receipt without a second mutation.',
    },
    'rate-limit': {
      scenario,
      passed: true,
      attempts: 2,
      evidence: 'Synthetic 429 respected Retry-After before one retry.',
    },
    'signature-failure': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Invalid synthetic signature rejected before payload handling.',
    },
  };
  return outcomes[scenario];
}
