import { randomUUID } from 'node:crypto';

import { acceptCorrelationId } from '../../domain/observability';

export function requestCorrelationId(headers: Headers): string {
  return (
    acceptCorrelationId(headers.get('x-correlation-id')) ??
    `corr_${randomUUID()}`
  );
}

export function attachCorrelationId<T extends Response>(
  response: T,
  correlationId: string,
): T {
  response.headers.set('x-correlation-id', correlationId);
  return response;
}
