import { and, eq } from 'drizzle-orm';

import { deriveDeliveryPlan } from '../../domain/delivery-plan';
import type { HandoverExportRow } from '../../domain/go-live-handover';
import type { ReadinessCalculation } from '../../domain/readiness-policy';
import {
  adoptionTrend,
  summarizeTraining,
} from '../../domain/training-adoption';
import { handoverVersions } from '../schema';
import { sha256 } from './readiness';
import type { AssuranceRecords, ProjectScope, Reader } from './records';

/** Key order is fixed here because PostgreSQL does not keep it in jsonb. */
export function handoverDigest(
  input: Readonly<{
    versionNumber: number;
    issuedAt: Date;
    rows: readonly HandoverExportRow[];
  }>,
): string {
  return sha256([
    input.versionNumber,
    input.issuedAt.toISOString(),
    input.rows.map((row) => [row.section, row.item, row.value, row.version]),
  ]);
}

export function buildHandoverRows(
  records: AssuranceRecords,
  evidence: Readonly<{
    readiness: AssuranceRecords['calculations'][number];
    goLive: AssuranceRecords['goLiveRecords'][number] | null;
    issuedBy: string;
    today: string;
  }>,
): readonly HandoverExportRow[] {
  const { readiness, goLive, issuedBy, today } = evidence;
  const row = (
    section: string,
    item: string,
    value: string,
    version: string | number = 1,
  ): HandoverExportRow => ({ section, item, value, version: `v${version}` });
  const plan = deriveDeliveryPlan({ ...records, asOf: today });
  if (!plan.ok) throw new Error(plan.error.message);
  const exposure = new Map(
    plan.value.risks.map((risk) => [risk.id, risk.exposure]),
  );
  const training = summarizeTraining(records.trainingSessions);
  const scopeVersion = records.publishedScope?.versionNumber ?? 0;
  const decidedOn = (value: Date) => value.toISOString().slice(0, 10);

  return [
    row('Project', 'Name', records.project.name, records.project.version),
    row(
      'Project',
      'Objective',
      records.project.objective,
      records.project.version,
    ),
    row('Project', 'Issued by', issuedBy, records.project.version),
    row('Project', 'Phase', records.project.phase, records.project.version),
    ...records.scopeItems.map((item) =>
      row('Scope', `${item.key} (${item.type})`, item.statement, scopeVersion),
    ),
    ...records.decisions.map((item) =>
      row(
        'Decisions',
        `${item.key} ${item.title}`,
        `${item.status}${item.selectedOption ? `: ${item.selectedOption}` : ''}`,
        item.version,
      ),
    ),
    ...records.mappings.map((item) =>
      row(
        'Data mapping',
        item.name,
        `${item.balanced ? 'Reconciled' : 'Not reconciled'}, ${item.approved ? 'preview approved' : 'preview not approved'}, ${item.acceptedRows} rows accepted`,
        item.versionNumber,
      ),
    ),
    ...records.integrations.map((item) =>
      row(
        'Integrations',
        item.name,
        `${item.critical ? 'Critical' : 'Not critical'}, ${item.ready ? 'every mock contract check passes' : 'mock contract checks are incomplete'}`,
        item.version,
      ),
    ),
    ...records.cases
      .filter(({ retiredAt }) => retiredAt === null)
      .map((item) => row('Testing', item.title, item.outcome, item.version)),
    ...records.defects.map((item) =>
      row(
        'Defects',
        `${item.severity} ${item.title}`,
        `${item.state.replaceAll('-', ' ')}${item.resolution ? `${item.state === 'open' ? ', last fix tried' : ''}: ${item.resolution}` : ''}`,
        item.version,
      ),
    ),
    row(
      'Readiness',
      'Score and label',
      `${readiness.finalScore} out of 100, ${readiness.label.replaceAll('-', ' ')}`,
      readiness.policyVersion,
    ),
    row(
      'Readiness',
      'Worked out on',
      goLive
        ? `${decidedOn(readiness.calculatedAt)}. This is the result that allowed go-live. Every other row shows the records on ${today}, so newer problems can appear beside it.`
        : `${decidedOn(readiness.calculatedAt)}, from the same records as this handover.`,
      readiness.policyVersion,
    ),
    ...(readiness.explanation as readonly string[]).map((line) =>
      row('Readiness', 'Why', line, readiness.policyVersion),
    ),
    ...(
      readiness.dimensionResults as ReadinessCalculation['dimensions']
    ).flatMap(({ checks }) =>
      checks.map((check) =>
        row(
          'Readiness',
          check.label,
          `${check.state.replaceAll('-', ' ')} (${check.points} points): ${check.evidence}`,
          readiness.policyVersion,
        ),
      ),
    ),
    ...records.milestones.map((item) =>
      row(
        'Plan',
        item.name,
        `Target ${item.targetDate}, ${item.actualDate ? `finished ${item.actualDate}` : 'not finished'}`,
        item.version,
      ),
    ),
    ...records.risks.map((item) =>
      row(
        'Risks',
        item.title,
        `${item.status}, exposure ${exposure.get(item.id)}, owner ${item.ownerName ?? 'none'}${item.mitigation ? `, mitigation: ${item.mitigation}` : ''}`,
        item.version,
      ),
    ),
    row(
      'Training',
      'Completion',
      `${training.completed} of ${training.invited} invited people finished`,
    ),
    ...records.metrics.map((metric) => {
      const trend = adoptionTrend(metric);
      return row(
        'Adoption',
        metric.name,
        `Baseline ${metric.baseline}, target ${metric.target}, latest ${trend.measurements.length > 0 ? trend.current : 'not measured'} (${metric.unit})`,
      );
    }),
    ...records.signOffGate.signers.map(({ requirement, event, current }) =>
      row(
        'Sign-off',
        requirement.role,
        event
          ? `${event.outcome} by ${requirement.memberName} on ${event.occurredAt.slice(0, 10)}${current ? '' : ' (out of date)'}: ${event.statement}`
          : `Waiting for ${requirement.memberName}`,
        event?.scopeVersion ?? scopeVersion,
      ),
    ),
    ...(goLive
      ? [
          row(
            'Go-live',
            'Decision',
            `${goLive.decision.replaceAll('-', ' ')} on ${decidedOn(goLive.decidedAt)}: ${goLive.decisionStatement}`,
          ),
          ...goLive.conditions.map((condition) =>
            row('Go-live', 'Condition', condition),
          ),
          row('Go-live', 'Rollback', goLive.rollbackReference),
        ]
      : [row('Go-live', 'Decision', 'The project is not live yet.')]),
  ];
}

export async function loadHandover(
  database: Reader,
  scope: ProjectScope,
  versionNumber: number,
) {
  const [record] = await database
    .select({
      versionNumber: handoverVersions.versionNumber,
      issuedAt: handoverVersions.issuedAt,
      contentDigest: handoverVersions.contentDigest,
      rows: handoverVersions.rows,
    })
    .from(handoverVersions)
    .where(
      and(
        eq(handoverVersions.workspaceId, scope.workspaceId),
        eq(handoverVersions.projectId, scope.projectId),
        eq(handoverVersions.versionNumber, versionNumber),
      ),
    )
    .limit(1);
  return record
    ? { ...record, verified: handoverDigest(record) === record.contentDigest }
    : null;
}
