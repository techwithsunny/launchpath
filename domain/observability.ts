export const operationalComponents = [
  'application',
  'database',
  'storage',
  'worker',
] as const;

export type OperationalComponent = (typeof operationalComponents)[number];
export type OperationalState = 'ok' | 'degraded' | 'failed' | 'disabled';

export type ComponentHealth = Readonly<{
  component: OperationalComponent;
  state: OperationalState;
  required: boolean;
  latencyMs: number;
  code: string;
}>;

export type HealthReport = Readonly<{
  status: 'ready' | 'not-ready';
  checkedAt: string;
  correlationId: string;
  components: readonly ComponentHealth[];
}>;

const correlationPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{7,127}$/;
const safeCodePattern = /^[a-z][a-z0-9_]{2,63}$/;

export function acceptCorrelationId(value: string | null): string | null {
  if (value === null || !correlationPattern.test(value)) return null;
  return value;
}

export function buildHealthReport(
  input: Readonly<{
    checkedAt: string;
    correlationId: string;
    components: readonly ComponentHealth[];
  }>,
): HealthReport {
  const byName = new Map(
    input.components.map((item) => [item.component, item]),
  );
  const components = operationalComponents.map((component) => {
    const result = byName.get(component);
    if (!result)
      return {
        component,
        state: 'failed',
        required: true,
        latencyMs: 0,
        code: `${component}_check_missing`,
      } satisfies ComponentHealth;
    if (!safeCodePattern.test(result.code))
      throw new Error('Operational health codes must be safe identifiers.');
    return { ...result, latencyMs: Math.max(0, Math.round(result.latencyMs)) };
  });
  return {
    status: components.some(({ state, required }) => required && state !== 'ok')
      ? 'not-ready'
      : 'ready',
    checkedAt: input.checkedAt,
    correlationId: input.correlationId,
    components,
  };
}
