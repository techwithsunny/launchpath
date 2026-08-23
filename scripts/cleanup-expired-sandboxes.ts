import { createRuntimeSandboxService } from '../adapters/sandbox/runtime';
import { traceOperation } from '../modules/observability/trace';

const runtime = createRuntimeSandboxService();

try {
  const deleted = await traceOperation({
    name: 'sandbox.cleanup',
    correlationId: `corr_job_${Date.now()}`,
    component: 'worker',
    metric: 'background_job_duration_ms',
    run: () => runtime.service.cleanup(new Date()),
  });
  process.stdout.write(`Deleted ${deleted} expired sandbox session(s).\n`);
} finally {
  await runtime.close();
}
