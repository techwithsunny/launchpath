import { operationalMetrics, type MetricName } from './metrics';
import { writeOperationalLog, type LogSink } from './logger';

export async function traceOperation<T>(input: {
  name: string;
  correlationId: string;
  component: 'application' | 'database' | 'storage' | 'worker';
  metric?: MetricName;
  now?: () => Date;
  sink?: LogSink;
  run: () => Promise<T>;
}): Promise<T> {
  const now = input.now ?? (() => new Date());
  const started = now();
  try {
    const result = await input.run();
    const durationMs = Math.max(0, now().getTime() - started.getTime());
    writeOperationalLog(
      {
        level: 'info',
        event: input.name,
        occurredAt: now().toISOString(),
        correlationId: input.correlationId,
        component: input.component,
        outcome: 'success',
        durationMs,
      },
      input.sink,
    );
    if (input.metric)
      operationalMetrics.record({
        name: input.metric,
        value: durationMs,
        recordedAt: now().toISOString(),
        outcome: 'success',
      });
    return result;
  } catch (error) {
    const durationMs = Math.max(0, now().getTime() - started.getTime());
    writeOperationalLog(
      {
        level: 'error',
        event: input.name,
        occurredAt: now().toISOString(),
        correlationId: input.correlationId,
        component: input.component,
        outcome: 'failure',
        durationMs,
        errorCode: 'operation_failed',
      },
      input.sink,
    );
    if (input.metric)
      operationalMetrics.record({
        name: input.metric,
        value: durationMs,
        recordedAt: now().toISOString(),
        outcome: 'failure',
      });
    throw error;
  }
}
