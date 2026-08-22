import { describe, expect, it } from 'vitest';

import { redactAuditSummary } from '../../domain/audit-redaction';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { buildProjectAuditTimeline } from '../../modules/audit/timeline';
import {
  findPublicProjectRecord,
  resolvePublicEntityReference,
} from '../../modules/projects/public-records';

describe('public project audit timeline', () => {
  it('orders equal timestamps by stable event identifier', () => {
    const template = juniperMetricsSeed.activity[0];
    const timestamp = '2026-08-30T10:00:00.000Z';
    const source = {
      ...juniperMetricsSeed,
      activity: [
        {
          ...template,
          id: 'audit_z',
          occurredAt: timestamp,
          correlationId: 'corr-z',
        },
        {
          ...template,
          id: 'audit_a',
          occurredAt: timestamp,
          correlationId: 'corr-a',
        },
      ],
    };

    const timeline = buildProjectAuditTimeline(source);
    expect(timeline.events.map((event) => event.id)).toEqual([
      'audit_a',
      'audit_z',
    ]);
  });

  it('omits hidden fields and rejects nested values', () => {
    expect(
      redactAuditSummary({
        phase: 'validate',
        password: 'synthetic-secret-that-must-not-appear',
        apiToken: 'synthetic-token-that-must-not-appear',
      }),
    ).toEqual({ phase: 'validate' });
    expect(() =>
      redactAuditSummary({ status: { rawRow: 'synthetic hidden row' } }),
    ).toThrow('must be a safe public scalar');
    expect(() =>
      redactAuditSummary({ status: 'token=synthetic-do-not-store' }),
    ).toThrow('must be a safe public scalar');
  });

  it('never creates a public link for an unpublished or cross-project record', () => {
    const unpublished = resolvePublicEntityReference(
      juniperMetricsSeed,
      'task',
      'task_from_another_project',
    );
    expect(unpublished).toEqual({
      label: 'Unpublished record',
      typeLabel: 'Record',
      href: null,
    });

    const timeline = buildProjectAuditTimeline(juniperMetricsSeed);
    expect(
      timeline.events.every(
        (event) =>
          event.entity.href === null ||
          event.entity.href.startsWith('/projects/juniper-metrics'),
      ),
    ).toBe(true);
    expect(
      findPublicProjectRecord(
        juniperMetricsSeed,
        'task',
        'record-from-another-project',
      ),
    ).toBeNull();
  });

  it('renders a human action, actor, reason, correlation and redacted delta', () => {
    const timeline = buildProjectAuditTimeline(juniperMetricsSeed);
    const event = timeline.events[0];

    expect(event).toMatchObject({
      action: 'UAT case retested',
      actor: 'Mara Chen',
      reason: 'Fictional role-permission correction verified.',
      correlationId: 'seed-juniper-uat-role-retest',
      changes: [
        { label: 'Outcome', before: 'fail', after: 'pass' },
        { label: 'Retest', before: 'Not set', after: 'Yes' },
      ],
    });
  });
});
