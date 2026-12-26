import type { Instrumentation } from 'next';

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  _request,
  { routePath },
) => {
  // The request holds the real address, headers, and query, so it is not used.
  if (process.env.NEXT_RUNTIME === 'edge') return;
  const { reportEvent, saveEvent } =
    await import('./adapters/observability/telemetry');
  const event = {
    kind: 'server-error',
    route: routePath,
    error,
    digest: (error as { digest?: unknown } | null)?.digest,
  } as const;
  if (!reportEvent(event)) await saveEvent(event);
};
