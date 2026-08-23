import { redactAuditSummary } from '../../domain/audit-redaction';
import type { AuditScalar } from '../../domain/contracts';
import type { ProjectSource } from '../projects/overview';
import {
  resolvePublicEntityReference,
  type PublicEntityReference,
} from '../projects/public-records';

const actionLabels: Readonly<Record<string, string>> = {
  'integration.webhook.failed': 'Webhook contract failed',
  'migration.rehearsal.blocked': 'Migration rehearsal blocked',
  'project.configuration.approved': 'Configuration approved',
  'project.discovery.confirmed': 'Discovery confirmed',
  'uat.defect.s1_opened': 'Severity-one defect opened',
  'uat.case.retested': 'UAT case retested',
};

const fieldLabels: Readonly<Record<string, string>> = {
  actualDate: 'Actual date',
  approved: 'Approved',
  blocking: 'Blocking',
  decision: 'Decision',
  dueDate: 'Due date',
  forecastDate: 'Forecast date',
  impact: 'Impact',
  outcome: 'Outcome',
  owner: 'Owner',
  phase: 'Phase',
  probability: 'Probability',
  readiness: 'Readiness',
  retest: 'Retest',
  score: 'Score',
  status: 'Status',
  targetDate: 'Target date',
  version: 'Version',
};

export type AuditChange = Readonly<{
  field: string;
  label: string;
  before: string;
  after: string;
}>;

export type ProjectAuditEvent = Readonly<{
  id: string;
  action: string;
  actor: string;
  actorKind: string;
  occurredAt: string;
  reason: string;
  correlationId: string;
  source: string;
  entity: PublicEntityReference;
  changes: readonly AuditChange[];
}>;

export type ProjectAuditTimeline = Readonly<{
  projectSlug: string;
  projectName: string;
  customerName: string;
  fictionalNotice: string;
  events: readonly ProjectAuditEvent[];
}>;

export interface PublicProjectAuditRepository {
  findBySlug(slug: string): Promise<ProjectAuditTimeline | null>;
}

function formatAuditValue(
  value: AuditScalar | readonly AuditScalar[] | undefined,
): string {
  if (value === undefined || value === null) return 'Not set';
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function buildChanges(
  beforeInput: unknown,
  afterInput: unknown,
): readonly AuditChange[] {
  const before = redactAuditSummary(beforeInput);
  const after = redactAuditSummary(afterInput);
  const fields = [
    ...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
  ].sort();

  return fields
    .filter((field) => before?.[field] !== after?.[field])
    .map((field) => ({
      field,
      label: fieldLabels[field] ?? field,
      before: formatAuditValue(before?.[field]),
      after: formatAuditValue(after?.[field]),
    }));
}

function actorName(
  source: ProjectSource,
  actorId: string,
  kind: string,
): string {
  const actor = source.stakeholders.find((person) => person.id === actorId);
  if (actor !== undefined) return actor.name;
  if (kind === 'system') return 'LaunchPath system';
  throw new Error('Public audit event references an unpublished actor.');
}

export function buildProjectAuditTimeline(
  source: ProjectSource,
): ProjectAuditTimeline {
  const events = [...source.activity]
    .sort(
      (left, right) =>
        right.occurredAt.localeCompare(left.occurredAt) ||
        left.id.localeCompare(right.id),
    )
    .map((event) => ({
      id: event.id,
      action:
        actionLabels[event.action] ??
        event.action
          .split('.')
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' '),
      actor: actorName(source, event.actorId, event.actorKind),
      actorKind: event.actorKind,
      occurredAt: event.occurredAt,
      reason: event.reason,
      correlationId: event.correlationId,
      source: event.source,
      entity: resolvePublicEntityReference(
        source,
        event.entityType,
        event.entityId,
      ),
      changes: buildChanges(event.beforeSummary, event.afterSummary),
    }));

  return {
    projectSlug: source.project.slug,
    projectName: source.project.name,
    customerName: source.customer.name,
    fictionalNotice: source.project.fictionalNotice,
    events,
  };
}
