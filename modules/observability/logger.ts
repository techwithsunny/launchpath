export type OperationalLog = Readonly<{
  level: 'info' | 'warn' | 'error';
  event: string;
  occurredAt: string;
  correlationId: string;
  route?: string;
  method?: string;
  workspaceId?: string;
  projectId?: string;
  sessionId?: string;
  component?: 'application' | 'database' | 'storage' | 'worker';
  outcome?: 'success' | 'failure';
  durationMs?: number;
  errorCode?: string;
}>;

export type LogSink = (serialized: string) => void;

const safeIdentifier = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{2,159}$/;

export function serializeOperationalLog(entry: OperationalLog): string {
  for (const value of [
    entry.event,
    entry.correlationId,
    entry.workspaceId,
    entry.projectId,
    entry.sessionId,
    entry.errorCode,
  ]) {
    if (value !== undefined && !safeIdentifier.test(value))
      throw new Error('Operational log identifiers must use the safe schema.');
  }
  return JSON.stringify(entry);
}

export function writeOperationalLog(
  entry: OperationalLog,
  sink: LogSink = (serialized) => console.log(serialized),
): void {
  sink(serializeOperationalLog(entry));
}
