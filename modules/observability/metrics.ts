export const metricNames = [
  'request_error',
  'query_latency_ms',
  'validation_duration_ms',
  'sandbox_count',
  'upload_expiry',
  'export_failure',
  'readiness_recalculation_ms',
  'background_job_duration_ms',
] as const;

export type MetricName = (typeof metricNames)[number];
export type MetricPoint = Readonly<{
  name: MetricName;
  value: number;
  recordedAt: string;
  outcome: 'success' | 'failure';
}>;

export class OperationalMetrics {
  readonly #points: MetricPoint[] = [];

  record(point: MetricPoint): void {
    if (!Number.isFinite(point.value) || point.value < 0)
      throw new Error('Metric values must be finite and non-negative.');
    this.#points.push(Object.freeze({ ...point }));
  }

  snapshot(): readonly MetricPoint[] {
    return this.#points.map((point) => ({ ...point }));
  }
}

export const operationalMetrics = new OperationalMetrics();
