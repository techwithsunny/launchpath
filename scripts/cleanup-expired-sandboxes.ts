import { createRuntimeSandboxService } from '../adapters/sandbox/runtime';

const runtime = createRuntimeSandboxService();

try {
  const deleted = await runtime.service.cleanup(new Date());
  process.stdout.write(`Deleted ${deleted} expired sandbox session(s).\n`);
} finally {
  await runtime.close();
}
