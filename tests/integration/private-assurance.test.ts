import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runAssuranceCommand } from '../../db/assurance';
import {
  acceptedKnownIssues,
  knownIssuesDigest,
} from '../../db/assurance/commands/go-live';
import { loadHandover } from '../../db/assurance/handover';
import { currentReadiness } from '../../db/assurance/readiness';
import { loadAssuranceRecords } from '../../db/assurance/records';
import { createDatabaseClient, type DatabaseClient } from '../../db/client';
import { PostgresPrivateProjectRepository } from '../../db/repositories/private-project-repository';
import { PostgresPrivateWorkflowsRepository } from '../../db/repositories/private-workflows-repository';
import { PostgresProjectTemplateRepository } from '../../db/repositories/project-template-repository';
import {
  approvalEvents,
  auditEvents,
  implementationProjects,
  uatResultEvents,
  users,
  workspaceMemberships,
  workspaces,
} from '../../db/schema';
import { loadNotices } from '../../db/workspaces/notices';
import {
  correlationId,
  entityId,
  isoTimestamp,
  workspaceId,
} from '../../domain/contracts';
import type { WorkspaceRole } from '../../domain/workspace-permissions';

const POSTGRES_IMAGE =
  'postgres:18.6-alpine3.24@sha256:432b3b824c0769275ec9b0947736ef8b376d6997bcaa9de29818f613819c2feb';

const workspace = workspaceId('assurance_workspace');
const project = entityId<'implementation-project'>('assurance_project');
const people = {
  owner: 'owner',
  lead: 'implementation-lead',
  contributor: 'contributor',
  viewer: 'viewer',
} as const satisfies Record<string, WorkspaceRole>;
type Person = keyof typeof people;
const userId = (person: string) => entityId<'user'>(`assurance_${person}`);

describe.sequential('private assurance', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let client: DatabaseClient | undefined;
  let ticks = Date.parse('2026-10-01T09:00:00.000Z');
  const clock = () => new Date((ticks += 60_000));

  const db = () => client!.db;
  const run = (
    person: Person | 'stranger',
    action: string,
    input: unknown = {},
    target = project,
  ) =>
    runAssuranceCommand(
      db(),
      {
        workspaceId: workspace,
        projectId: target,
        actorUserId: userId(person),
      },
      action,
      input,
      clock,
    );
  const knownIssues = async () => knownIssuesDigest(await load());
  const must = async (...parameters: Parameters<typeof run>) => {
    const result = await run(...parameters);
    expect(result, `${parameters[1]}: ${result.message}`).toMatchObject({
      ok: true,
    });
  };
  const refused = async (
    message: RegExp,
    ...parameters: Parameters<typeof run>
  ) => {
    const audits = await db().select({ total: count() }).from(auditEvents);
    const result = await run(...parameters);
    expect(result.message).toMatch(message);
    expect(result.ok).toBe(false);
    // A refusal leaves nothing behind.
    expect(await db().select({ total: count() }).from(auditEvents)).toEqual(
      audits,
    );
  };
  const load = async () =>
    (await loadAssuranceRecords(db(), {
      workspaceId: workspace,
      projectId: project,
    }))!;

  beforeAll(async () => {
    container = await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase('launchpath_test')
      .withUsername('launchpath_test')
      .withPassword('synthetic_test_only')
      .start();
    client = createDatabaseClient(container.getConnectionUri());
    await migrate(client.db, { migrationsFolder: 'db/migrations' });

    await db().insert(workspaces).values({
      id: workspace,
      slug: 'fictional-assurance',
      name: 'Fictional Assurance Room',
    });
    await db()
      .insert(users)
      .values(
        [...Object.keys(people), 'stranger'].map((person) => ({
          id: userId(person),
          authSubject: `fictional-${person}`,
          displayName: `Fictional ${person}`,
        })),
      );
    await db()
      .insert(workspaceMemberships)
      .values(
        Object.entries(people).map(([person, role]) => ({
          id: `assurance_membership_${person}`,
          workspaceId: workspace,
          userId: userId(person),
          role,
        })),
      );

    const at = isoTimestamp('2026-09-01T09:00:00.000Z');
    const actorUserId = userId('owner');
    const templates = new PostgresProjectTemplateRepository(db());
    const templateId = entityId<'project-template'>('assurance_template');
    await templates.createDraft({
      id: templateId,
      workspaceId: workspace,
      slug: 'fictional-template',
      name: 'Fictional template',
      description: 'A fictional starter template.',
      content: {
        workstreams: ['Discovery'],
        discoveryQuestions: ['What fictional outcome defines success?'],
        initialScope: {
          inScope: ['Synthetic workflow'],
          outOfScope: ['Production migration'],
          assumptions: ['Fictional data only'],
        },
      },
      actorUserId,
      eventId: entityId<'workspace-access-event'>('assurance_event_1'),
      occurredAt: at,
    });
    await templates.publish({
      workspaceId: workspace,
      templateId,
      versionId: entityId<'project-template-version'>('assurance_template_v1'),
      expectedVersion: 1,
      actorUserId,
      eventId: entityId<'workspace-access-event'>('assurance_event_2'),
      occurredAt: at,
    });
    const created = await new PostgresPrivateProjectRepository(
      db(),
    ).createFromTemplate({
      workspaceId: workspace,
      actorUserId,
      projectId: project,
      customerId: entityId<'customer'>('assurance_customer'),
      implementationOwnerId: entityId<'stakeholder'>('assurance_lead'),
      customerOwnerId: entityId<'stakeholder'>('assurance_customer_owner'),
      questionnaireTemplateId: entityId<'questionnaire-template'>(
        'assurance_questionnaire',
      ),
      questionnaireRunId: entityId<'questionnaire-run'>('assurance_run'),
      baselineId: entityId<'scope-baseline'>('assurance_baseline'),
      auditEventId: entityId<'audit-event'>('assurance_audit_created'),
      correlationId: correlationId('assurance-created'),
      templateVersionId: entityId<'project-template-version'>(
        'assurance_template_v1',
      ),
      slug: 'fictional-rollout',
      name: 'Fictional Rollout',
      objective: 'Take one synthetic workflow live.',
      customerName: 'Fictional Company',
      implementationOwnerName: 'Fictional Lead',
      customerOwnerName: 'Fictional Customer',
      targetGoLiveDate: null,
      occurredAt: at,
    });
    expect(created.ok).toBe(true);

    const workflows = new PostgresPrivateWorkflowsRepository(db());
    const discovery = await workflows.loadDiscovery(workspace, project);
    const responseId = entityId<'questionnaire-response'>('assurance_response');
    for (const [index, intent] of (
      ['save', 'submit', 'confirm'] as const
    ).entries())
      expect(
        await workflows.saveResponse({
          workspaceId: workspace,
          projectId: project,
          actorUserId,
          auditEventId: entityId<'audit-event'>(`assurance_response_${intent}`),
          correlationId: correlationId(`assurance-response-${intent}`),
          occurredAt: at,
          questionId: discovery!.questions[0]!.id,
          currentResponseId: index === 0 ? null : responseId,
          nextResponseId: responseId,
          expectedVersion: index,
          answer: 'One fictional intake workflow is finished by the team.',
          clarification: null,
          intent,
        }),
      ).toEqual({ ok: true });
    expect(
      await workflows.saveRequirement({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>('assurance_requirement_audit'),
        correlationId: correlationId('assurance-requirement'),
        occurredAt: at,
        requirementId: entityId<'requirement'>('assurance_requirement'),
        expectedVersion: 0,
        key: 'REQ-1',
        statement: 'The team can finish one intake.',
        rationale: 'It proves the workflow.',
        acceptanceCriteria: 'An intake reaches its last step.',
        priority: 'high',
        ownerStakeholderId: entityId<'stakeholder'>('assurance_lead'),
        sourceResponseId: responseId,
      }),
    ).toEqual({ ok: true });
    await publishScope('assurance_baseline', 'one');
  });

  afterAll(async () => {
    await client?.close();
    await container?.stop();
  });

  async function publishScope(baseline: string, key: string) {
    const workflows = new PostgresPrivateWorkflowsRepository(db());
    const scope = await workflows.loadScope(workspace, project);
    for (const item of scope!.items.filter(({ type }) => type === 'in-scope'))
      await workflows.saveScopeItem({
        workspaceId: workspace,
        projectId: project,
        actorUserId: userId('owner'),
        auditEventId: entityId<'audit-event'>(`assurance_item_${key}`),
        correlationId: correlationId(`assurance-item-${key}`),
        occurredAt: isoTimestamp(clock().toISOString()),
        baselineId: entityId<'scope-baseline'>(baseline),
        scopeItemId: item.id,
        expectedVersion: item.version,
        key: item.key,
        type: item.type,
        statement: item.statement,
        ownerStakeholderId: entityId<'stakeholder'>('assurance_lead'),
        ownerException: null,
      });
    expect(
      await workflows.publishScope({
        workspaceId: workspace,
        projectId: project,
        actorUserId: userId('owner'),
        auditEventId: entityId<'audit-event'>(`assurance_publish_${key}`),
        correlationId: correlationId(`assurance-publish-${key}`),
        occurredAt: isoTimestamp(clock().toISOString()),
        baselineId: entityId<'scope-baseline'>(baseline),
        expectedVersion: scope!.currentBaseline.version,
      }),
    ).toEqual({ ok: true });
  }

  const testCase = {
    caseId: '',
    expectedVersion: '0',
    replacesCaseId: '',
    title: 'Finish an intake',
    objective: 'Show one intake can be finished.',
    preconditions: '',
    testData: 'Fictional intake record A',
    steps: 'Open the intake\nComplete every step',
    expected: 'The intake is marked done.',
    priority: 'high',
    owner: 'Fictional Lead',
    evidenceRequirement: 'A note naming the record.',
    requirementIds: ['assurance_requirement'],
  };
  const decision = {
    key: 'dec-1',
    title: 'Where intakes start',
    rationale: 'The team needs one front door.',
    options: 'Web form\nShared mailbox',
    ownerStakeholderId: 'assurance_lead',
    dueDate: '2026-10-10',
    requirementIds: ['assurance_requirement'],
    replacesDecisionId: '',
  };

  it('refuses people outside the role, the workspace, or an active membership', async () => {
    await refused(
      /role does not allow/,
      'viewer',
      'decision.propose',
      decision,
    );
    await refused(
      /role does not allow/,
      'stranger',
      'decision.propose',
      decision,
    );
    await refused(/role does not allow/, 'contributor', 'signer.add', {
      role: 'Customer lead',
      userId: userId('viewer'),
      scope: ['testing'],
    });
    await refused(/does not exist/, 'owner', 'constructor', {});

    const membership = and(
      eq(workspaceMemberships.workspaceId, workspace),
      eq(workspaceMemberships.userId, userId('contributor')),
    );
    await db()
      .update(workspaceMemberships)
      .set({ status: 'suspended' })
      .where(membership);
    await refused(
      /role does not allow/,
      'contributor',
      'decision.propose',
      decision,
    );
    await db()
      .update(workspaceMemberships)
      .set({ status: 'active' })
      .where(membership);
  });

  it('refuses a canonical project and a project in another workspace', async () => {
    await db().insert(workspaces).values({
      id: 'assurance_other_workspace',
      slug: 'fictional-other',
      name: 'Fictional Other Room',
    });
    await db().execute(
      sql`INSERT INTO customers (id, workspace_id, name, is_fictional) VALUES ('assurance_other_customer', 'assurance_other_workspace', 'Fictional Other', true), ('assurance_seed_customer', ${workspace}, 'Fictional Seed', true)`,
    );
    await db()
      .insert(implementationProjects)
      .values([
        {
          id: 'assurance_other_project',
          workspaceId: 'assurance_other_workspace',
          customerId: 'assurance_other_customer',
          name: 'Fictional Other Project',
          objective: 'Stay out of reach.',
        },
        {
          id: 'assurance_seed_project',
          workspaceId: workspace,
          customerId: 'assurance_seed_customer',
          name: 'Fictional Seed Project',
          objective: 'Stay read-only.',
          isCanonicalSeed: true,
        },
      ]);
    for (const target of ['assurance_other_project', 'assurance_seed_project'])
      await refused(
        /cannot be edited/,
        'owner',
        'decision.propose',
        decision,
        entityId<'implementation-project'>(target),
      );
  });

  it('refuses credentials before they reach a permanent record', async () => {
    await refused(/Remove the password/, 'contributor', 'decision.propose', {
      ...decision,
      options: 'Web form\nShared mailbox, password: fictional',
    });
  });

  it('decides with named approvals and replaces instead of editing', async () => {
    await must('contributor', 'decision.propose', decision);
    await refused(/already used/, 'contributor', 'decision.propose', decision);
    let [row] = (await load()).decisions;
    const step = () => ({
      decisionId: row!.id,
      expectedVersion: row!.version,
      statement: 'Reviewed with the fictional team.',
    });
    await must('contributor', 'decision.needs-information', {
      ...step(),
      statement: 'Who reads the mailbox today?',
    });
    await refused(/Someone changed/, 'lead', 'decision.resolve', {
      ...step(),
      outcome: 'approved',
      optionId: row!.options[0]!.id,
    });
    [row] = (await load()).decisions;
    expect(row!.openQuestion).toBe('Who reads the mailbox today?');
    await refused(/Choose the option/, 'lead', 'decision.resolve', {
      ...step(),
      outcome: 'approved',
    });
    await refused(/role does not allow/, 'contributor', 'decision.resolve', {
      ...step(),
      outcome: 'approved',
      optionId: row!.options[0]!.id,
    });
    await must('lead', 'decision.resolve', {
      ...step(),
      outcome: 'approved',
      optionId: row!.options[0]!.id,
    });
    [row] = (await load()).decisions;
    expect(row).toMatchObject({
      status: 'approved',
      selectedOption: 'Web form',
      approvals: [{ outcome: 'approved', actorName: 'Fictional lead' }],
    });

    const next = { ...decision, key: 'DEC-2', replacesDecisionId: row!.id };
    await refused(
      /role does not allow/,
      'contributor',
      'decision.propose',
      next,
    );
    await must('lead', 'decision.propose', next);
    const [old, replacement] = (await load()).decisions;
    expect(old).toMatchObject({
      status: 'superseded',
      supersededByDecisionId: replacement!.id,
    });
    await must('lead', 'decision.resolve', {
      decisionId: replacement!.id,
      expectedVersion: replacement!.version,
      statement: 'Approved after review.',
      outcome: 'approved',
      optionId: replacement!.options[1]!.id,
    });
    await expect(
      db().update(approvalEvents).set({ statement: 'Rewritten history.' }),
    ).rejects.toThrow();
  });

  it('locks a tested case and never lets result history fork', async () => {
    await refused(/requirement link/, 'contributor', 'uat.case.save', {
      ...testCase,
      requirementIds: [],
    });
    await refused(/role does not allow/, 'contributor', 'uat.case.save', {
      ...testCase,
      requirementIds: [],
      exceptionReason: 'Checks an internal screen only.',
    });
    await must('contributor', 'uat.case.save', testCase);
    let [row] = (await load()).cases;
    expect(row!.outcome).toBe('not run');
    await must('contributor', 'uat.case.save', {
      ...testCase,
      caseId: row!.id,
      expectedVersion: 1,
      title: 'Finish one intake',
    });
    // The tester opened the case before it was edited.
    await refused(/Someone changed/, 'contributor', 'uat.result.record', {
      caseId: row!.id,
      expectedVersion: 1,
      outcome: 'passed',
    });
    await refused(/Say what happened/, 'contributor', 'uat.result.record', {
      caseId: row!.id,
      expectedVersion: 2,
      outcome: 'skipped',
    });

    const attempts = await Promise.all(
      [1, 2].map(() =>
        run('contributor', 'uat.result.record', {
          caseId: row!.id,
          expectedVersion: 2,
          priorResultId: '',
          outcome: 'failed',
          note: 'The last step does not open.',
        }),
      ),
    );
    expect(attempts.map(({ ok }) => ok).sort()).toEqual([false, true]);

    [row] = (await load()).cases;
    expect(row).toMatchObject({
      outcome: 'failed',
      title: 'Finish one intake',
    });
    await refused(/locked/, 'contributor', 'uat.case.save', {
      ...testCase,
      caseId: row!.id,
      expectedVersion: 2,
    });
    await expect(
      db().update(uatResultEvents).set({ outcome: 'passed' }),
    ).rejects.toThrow();

    // A case with no requirement needs a named approval that is kept.
    await must('lead', 'uat.case.save', {
      ...testCase,
      title: 'Check the internal screen',
      requirementIds: [],
      exceptionReason: 'Checks an internal screen only.',
    });
    const internal = (await load()).cases.at(-1)!;
    expect(internal.exceptionApprovals).toMatchObject([
      {
        actorName: 'Fictional lead',
        statement: 'Checks an internal screen only.',
      },
    ]);
    await expect(
      db().execute(
        sql`INSERT INTO uat_result_events (id, workspace_id, project_id, run_id, case_id, outcome, prior_result_id, recorded_at) SELECT 'assurance_foreign_result', workspace_id, project_id, run_id, ${internal.id}, 'passed', id, now() FROM uat_result_events LIMIT 1`,
      ),
    ).rejects.toThrow();
    await must('contributor', 'uat.case.retire', {
      caseId: internal.id,
      expectedVersion: 1,
    });
    await refused(/retired case/, 'contributor', 'uat.result.record', {
      caseId: internal.id,
      expectedVersion: 2,
      outcome: 'passed',
    });
  });

  it('closes a defect only with proof from the current fix', async () => {
    const failed = (await load()).cases[0]!.latest!;
    const report = {
      title: 'Last step does not open',
      severity: 'S1',
      environment: 'Fictional staging',
      expectedBehaviour: 'The step opens.',
      actualBehaviour: 'Nothing happens.',
      reproducibility: 'always',
      owner: 'Fictional Lead',
      fixTarget: 'Next build',
      evidence: 'Seen with intake record A.',
      sourceResultId: failed.id,
    };
    await must('contributor', 'defect.report', report);
    const current = async () => {
      const [row] = (await load()).defects;
      return {
        row: row!,
        step: { defectId: row!.id, expectedVersion: row!.version },
      };
    };
    const reason = 'Everyone agreed to live with it.';
    await refused(/S1 defect cannot/, 'owner', 'defect.accept', {
      ...(await current()).step,
      reason,
    });
    await refused(
      /passing retest/,
      'contributor',
      'defect.close',
      (await current()).step,
    );

    const fix = async () =>
      must('contributor', 'defect.fix', {
        ...(await current()).step,
        resolution: 'The step link was corrected.',
      });
    const retest = async (outcome: string) =>
      must('contributor', 'defect.retest', {
        ...(await current()).step,
        outcome,
        evidence: 'Retested with intake record A.',
      });
    await fix();
    await retest('failed');
    await fix();
    await refused(
      /passing retest/,
      'contributor',
      'defect.close',
      (await current()).step,
    );
    await retest('passed');
    await must('contributor', 'defect.close', (await current()).step);
    await must('contributor', 'defect.reopen', {
      ...(await current()).step,
      reason: 'It came back in a later build.',
    });
    await fix();
    // The passing retest belongs to the earlier fix.
    await refused(
      /passing retest/,
      'contributor',
      'defect.close',
      (await current()).step,
    );
    await retest('passed');
    await must('contributor', 'defect.close', (await current()).step);

    await must('contributor', 'defect.report', {
      ...report,
      title: 'Label is slightly cut off',
      severity: 'S4',
      sourceResultId: '',
    });
    const minor = (await load()).defects.find(
      ({ severity }) => severity === 'S4',
    )!;
    await refused(/role does not allow/, 'contributor', 'defect.accept', {
      defectId: minor.id,
      expectedVersion: 1,
      reason,
    });
    await must('lead', 'defect.accept', {
      defectId: minor.id,
      expectedVersion: 1,
      reason,
    });
  });

  it('refuses circular or foreign dependencies in the plan', async () => {
    const milestone = {
      milestoneId: '',
      expectedVersion: 0,
      name: 'Build finished',
      targetDate: '2026-10-05',
      forecastDate: '2026-10-05',
      actualDate: '',
      ownerStakeholderId: 'assurance_lead',
      dependencyIds: [] as string[],
    };
    await must('contributor', 'milestone.save', milestone);
    const first = (await load()).milestones[0]!;
    await must('contributor', 'milestone.save', {
      ...milestone,
      name: 'Launch day',
      targetDate: '2026-10-20',
      dependencyIds: [first.id],
    });
    const second = (await load()).milestones[1]!;
    expect(second.status).toBe('blocked');
    await refused(/Circular/, 'contributor', 'milestone.save', {
      ...milestone,
      milestoneId: first.id,
      expectedVersion: 1,
      dependencyIds: [second.id],
    });
    await refused(/scoped project/, 'contributor', 'milestone.save', {
      ...milestone,
      dependencyIds: ['someone_elses_milestone'],
    });
    await refused(/depends on first/, 'contributor', 'milestone.save', {
      ...milestone,
      milestoneId: second.id,
      expectedVersion: 1,
      dependencyIds: [first.id],
      actualDate: '2026-10-01',
    });

    const finish = (actualDate: string, expectedVersion: number) => ({
      ...milestone,
      milestoneId: first.id,
      expectedVersion,
      actualDate,
    });
    await must('contributor', 'milestone.save', finish('2026-10-01', 1));
    expect((await load()).milestones[1]!.status).toBe('on-track');
    await must('contributor', 'milestone.save', {
      ...milestone,
      milestoneId: second.id,
      expectedVersion: 1,
      name: 'Launch day',
      targetDate: '2026-10-20',
      dependencyIds: [first.id],
      actualDate: '2026-10-01',
    });
    await refused(
      /finished milestone depends/,
      'contributor',
      'milestone.save',
      finish('', 2),
    );

    const task = {
      taskId: '',
      expectedVersion: 0,
      title: 'Send the fictional user list',
      kind: 'customer-action',
      status: 'in-progress',
      dueDate: '2026-10-30',
      ownerStakeholderId: 'assurance_customer_owner',
      isBlocker: 'on',
      dependencyIds: [],
    };
    await must('contributor', 'task.save', task);
    await must('contributor', 'risk.save', {
      riskId: '',
      expectedVersion: 0,
      title: 'The mailbox owner leaves',
      status: 'mitigating',
      probability: 3,
      impact: 'critical',
      trigger: 'Notice is given.',
      mitigation: 'Train a second person.',
      contingency: 'The lead covers.',
      ownerStakeholderId: 'assurance_lead',
      reviewDate: '2026-10-15',
    });
  });

  it('keeps training counts honest and measures defined up front', async () => {
    await must('contributor', 'training.asset.add', {
      title: 'Intake guide',
      audience: 'Intake team',
      format: 'Guide',
      owner: 'Fictional Lead',
      requirementIds: ['assurance_requirement'],
    });
    await must('contributor', 'training.cohort.add', {
      name: 'Intake team',
      audience: 'Everyone who handles intakes.',
    });
    const { cohorts, trainingAssets } = await load();
    const session = {
      sessionId: '',
      expectedVersion: 0,
      cohortId: cohorts[0]!.id,
      assetIds: [trainingAssets[0]!.id],
      scheduledDate: '2026-10-01',
      facilitator: 'Fictional Lead',
      inviteCount: 10,
      attendanceCount: 9,
      completionCount: 9,
      feedbackAverage: 4.5,
    };
    await refused(
      /attended than were invited/,
      'contributor',
      'training.session.save',
      {
        ...session,
        attendanceCount: 11,
      },
    );
    await refused(
      /finished than attended/,
      'contributor',
      'training.session.save',
      {
        ...session,
        completionCount: 10,
      },
    );
    await refused(
      /after the session has happened/,
      'contributor',
      'training.session.save',
      { ...session, scheduledDate: '2026-10-02' },
    );
    await must('contributor', 'training.session.save', session);
    await must('contributor', 'adoption.metric.define', {
      name: 'Intakes through the form',
      owner: 'Fictional Lead',
      source: 'Weekly fictional count.',
      baseline: 10,
      target: 80,
      unit: '%',
      cadence: 'Weekly',
      caveat: 'Counts one team only.',
      direction: 'increase',
    });
  });

  it('refuses go-live until evidence, signatures, and a current calculation agree', async () => {
    const decide = async (
      message: RegExp | null,
      overrides: Record<string, unknown> = {},
    ) => {
      const input = {
        calculationId: (await load()).calculations.at(-1)?.id ?? 'none',
        decision: 'approved',
        conditions: '',
        statement: 'The fictional team is ready.',
        rollbackReference: 'Go back to the shared mailbox.',
        ...overrides,
      };
      return message
        ? refused(message, 'owner', 'golive.decide', input)
        : must('owner', 'golive.decide', input);
    };
    await decide(/Calculate readiness first/);
    await must('contributor', 'readiness.calculate');
    await refused(/Nothing has changed/, 'contributor', 'readiness.calculate');
    let records = await load();
    expect(records.calculations.at(-1)!.label).toBe('not-ready');
    expect(records.signOffGate.complete).toBe(false);
    await decide(/required signer/);

    // Records decide their own checks; only gaps without records can be stated.
    await refused(
      /worked out from the project records/,
      'lead',
      'readiness.state',
      {
        checkId: 'required-sign-offs-current',
        expectedSequence: 0,
        kind: 'not-applicable',
        statement: 'We do not need signatures.',
      },
    );
    await refused(
      /worked out from the project records/,
      'lead',
      'readiness.state',
      {
        checkId: 'uat-coverage-reconciled',
        expectedSequence: 0,
        kind: 'attested',
        statement: 'Testing went fine.',
      },
    );
    for (const [checkId, kind] of [
      ['optional-automation-note', 'attested'],
      ['reconciliation-balanced', 'not-applicable'],
      ['preview-approved', 'not-applicable'],
      ['legacy-archive-export', 'attested'],
      ['critical-contract-tests', 'not-applicable'],
      ['retry-idempotency-evidence', 'not-applicable'],
      ['production-observability', 'attested'],
    ])
      await must('lead', 'readiness.state', {
        checkId,
        expectedSequence: 0,
        kind,
        statement: 'Checked with the fictional team.',
      });
    // A page opened before that statement cannot withdraw it unread.
    await refused(/newer statement/, 'owner', 'readiness.state', {
      checkId: 'optional-automation-note',
      expectedSequence: 0,
      kind: 'withdrawn',
      statement: 'I did not see the newer one.',
    });

    records = await load();
    await must('contributor', 'uat.result.record', {
      caseId: records.cases[0]!.id,
      expectedVersion: records.cases[0]!.version,
      priorResultId: records.cases[0]!.latest!.id,
      outcome: 'passed',
    });

    await must('lead', 'signer.add', {
      role: 'Customer lead',
      userId: userId('viewer'),
      scope: ['testing', 'go-live'],
    });
    const signer = (await load()).signOffGate.signers[0]!.requirement;
    const signature = {
      requirementId: signer.id,
      policyId: (await load()).signOffPolicy!.id,
      scopeVersion: 1,
      knownIssues: await knownIssues(),
      outcome: 'signed',
      statement: 'I accept the tested workflow.',
    };
    await refused(
      /Only the person named/,
      'owner',
      'signoff.record',
      signature,
    );
    // The issue they reviewed was reopened and accepted again since.
    const before = await load();
    const [issue] = acceptedKnownIssues(before);
    const older = knownIssuesDigest({
      ...before,
      defects: [{ ...issue!, version: issue!.version - 1 }],
    });
    await refused(/known issues changed/, 'viewer', 'signoff.record', {
      ...signature,
      knownIssues: older,
    });
    await must('viewer', 'signoff.record', signature);
    expect((await load()).signOffGate.complete).toBe(true);

    // A newer published scope makes the signature out of date.
    const workflows = new PostgresPrivateWorkflowsRepository(db());
    const scope = (await workflows.loadScope(workspace, project))!;
    expect(
      await workflows.openNextScope({
        workspaceId: workspace,
        projectId: project,
        actorUserId: userId('owner'),
        auditEventId: entityId<'audit-event'>('assurance_next_scope'),
        correlationId: correlationId('assurance-next-scope'),
        occurredAt: isoTimestamp(clock().toISOString()),
        currentBaselineId: scope.currentBaseline.id,
        currentVersionNumber: 1,
        expectedVersion: scope.currentBaseline.version,
        nextBaselineId: entityId<'scope-baseline'>('assurance_baseline_2'),
      }),
    ).toEqual({ ok: true });
    expect((await load()).signOffGate.complete).toBe(true);
    await publishScope('assurance_baseline_2', 'two');
    expect((await load()).signOffGate).toMatchObject({
      complete: false,
      missing: [{ reason: 'material-scope-change' }],
    });
    // Both facts reach the signer, and only the signer.
    const notices = async (person: Person) =>
      (
        await loadNotices(
          db(),
          { workspaceId: workspace, userId: userId(person) },
          clock(),
        )
      ).map(({ text }) => text);
    expect(await notices('viewer')).toEqual([
      expect.stringMatching(/signature is out of date/),
      expect.stringMatching(/You are named to sign/),
    ]);
    expect(await notices('contributor')).toEqual([]);
    // They were still looking at version 1.
    await refused(
      /changed since you opened/,
      'viewer',
      'signoff.record',
      signature,
    );
    await must('viewer', 'signoff.record', { ...signature, scopeVersion: 2 });

    await decide(/records have changed/);
    await must('contributor', 'readiness.calculate');
    records = await load();
    expect(records.calculations.at(-1)).toMatchObject({
      finalScore: 100,
      label: 'ready',
      activeCaps: [],
    });
    const move = async (to: string, reason = '') => ({
      to,
      reason,
      expectedVersion: (await load()).project.version,
    });
    await refused(
      /not allowed/,
      'lead',
      'phase.move',
      await move('ready-for-go-live'),
    );
    await refused(/Someone changed/, 'lead', 'phase.move', {
      ...(await move('discovery')),
      expectedVersion: 0,
    });
    const start = PHASES.indexOf(records.project.phase);
    for (const to of PHASES.slice(
      start + 1,
      PHASES.indexOf('ready-for-go-live') + 1,
    ))
      await must('lead', 'phase.move', await move(to));
    await decide(null, { decision: 'deferred' });
    const latest = async () => (await load()).goLiveRecords.at(-1)!;
    const go = async (actualDate = '2026-10-01') => ({
      goLiveRecordId: (await latest()).id,
      actualDate,
      expectedVersion: (await load()).project.version,
    });
    await refused(/deferred decision/, 'owner', 'golive.go', await go());
    await refused(
      /Use the go-live decision/,
      'owner',
      'phase.move',
      await move('live'),
    );
    await decide(null);
    await refused(/not before/, 'owner', 'golive.go', await go('2027-01-01'));

    // One new defect after the decision is enough to stop it.
    await must('contributor', 'defect.report', {
      title: 'Intakes vanish on save',
      severity: 'S1',
      environment: 'Fictional staging',
      expectedBehaviour: 'The intake is kept.',
      actualBehaviour: 'The intake is gone.',
      reproducibility: 'always',
      owner: 'Fictional Lead',
      fixTarget: 'Today',
      evidence: 'Seen with intake record B.',
      sourceResultId: '',
    });
    await refused(/records have changed/, 'owner', 'golive.go', await go());
    const step = async () => {
      const row = (await load()).defects.find(({ title }) =>
        title.startsWith('Intakes vanish'),
      )!;
      return { defectId: row.id, expectedVersion: row.version };
    };
    await must('contributor', 'defect.fix', {
      ...(await step()),
      resolution: 'Saving now waits for the store.',
    });
    await must('contributor', 'defect.retest', {
      ...(await step()),
      outcome: 'passed',
      evidence: 'Saved record B ten times.',
    });
    await must('contributor', 'defect.close', await step());
    // The score reads the same again, but not from the same records.
    await refused(/records have changed/, 'owner', 'golive.go', await go());
    const again = async () => {
      await must('contributor', 'readiness.calculate');
      expect((await load()).calculations.at(-1)!.finalScore).toBe(100);
      await refused(
        /changed after this decision/,
        'owner',
        'golive.go',
        await go(),
      );
      await decide(null);
    };
    await again();

    // Swapping who signs also needs a new decision.
    await must('lead', 'signer.remove', { requirementId: signer.id });
    await must('lead', 'signer.add', {
      role: 'Customer lead',
      userId: userId('contributor'),
      scope: ['testing', 'go-live'],
    });
    records = await load();
    await must('contributor', 'signoff.record', {
      requirementId: records.signOffGate.signers[0]!.requirement.id,
      policyId: records.signOffPolicy!.id,
      scopeVersion: 2,
      knownIssues: await knownIssues(),
      outcome: 'signed',
      statement: 'I accept the tested workflow.',
    });
    await refused(/records have changed/, 'owner', 'golive.go', await go());
    await again();
    await refused(/Someone changed/, 'owner', 'golive.go', {
      ...(await go()),
      expectedVersion: 1,
    });
    await must('owner', 'golive.go', await go());
    records = await load();
    expect(records.project.phase).toBe('live');
    // Every page starts from this read, in every phase.
    expect(
      await new PostgresPrivateProjectRepository(db()).findBySlug(
        workspace,
        'fictional-rollout',
      ),
    ).toMatchObject({ phase: 'live' });
    expect((await latest()).actualGoLiveAt?.toISOString()).toBe(
      '2026-10-01T00:00:00.000Z',
    );
    await expect(
      db().execute(
        sql`UPDATE go_live_records SET actual_go_live_at = now() WHERE id = ${(await latest()).id}`,
      ),
    ).rejects.toThrow();
    // A finished project can step back to live, but ready still needs evidence.
    await must('lead', 'phase.move', await move('adoption'));
    await must('lead', 'phase.move', await move('live', 'Closed too early.'));
    records = await load();
    await must('contributor', 'milestone.save', {
      milestoneId: '',
      expectedVersion: 0,
      name: 'Second launch',
      targetDate: '2026-11-20',
      ownerStakeholderId: 'assurance_lead',
    });
    await refused(
      /records have changed/,
      'lead',
      'phase.move',
      await move('ready-for-go-live', 'A fictional problem came up.'),
    );
    await must(
      'lead',
      'phase.move',
      await move('validate', 'A fictional problem came up.'),
    );
    await refused(
      /locked once a project has gone live/,
      'contributor',
      'adoption.metric.define',
      {
        name: 'Late measure',
        owner: 'Fictional Lead',
        source: 'Weekly fictional count.',
        baseline: 1,
        target: 2,
        unit: '%',
        cadence: 'Weekly',
        caveat: 'Added too late.',
        direction: 'increase',
      },
    );
    await must('contributor', 'adoption.measure', {
      metricId: records.metrics[0]!.id,
      measuredAt: '2026-10-01',
      value: 40,
    });
  });

  it('issues a handover that stays the same when the project moves on', async () => {
    await refused(/role does not allow/, 'contributor', 'handover.issue');
    await must('lead', 'handover.issue');
    const scope = { workspaceId: workspace, projectId: project };
    const first = (await loadHandover(db(), scope, 1))!;
    expect(first.verified).toBe(true);
    expect(first.rows).toContainEqual(
      expect.objectContaining({
        item: 'Requirements confirmed',
        value: expect.stringMatching(/^satisfied \(\d+ points\)/),
      }),
    );
    expect(new Set(first.rows.map(({ section }) => section))).toEqual(
      new Set([
        'Project',
        'Scope',
        'Decisions',
        'Testing',
        'Defects',
        'Readiness',
        'Plan',
        'Risks',
        'Training',
        'Adoption',
        'Sign-off',
        'Go-live',
      ]),
    );
    expect(JSON.stringify(first.rows)).not.toMatch(
      /assurance_|[a-z-]+_[0-9a-f]{16}/,
    );

    const risk = (await load()).risks[0]!;
    await must('contributor', 'risk.save', {
      riskId: risk.id,
      expectedVersion: risk.version,
      title: 'The mailbox owner left',
      status: 'closed',
      probability: 1,
      impact: 'low',
      ownerStakeholderId: 'assurance_lead',
      reviewDate: '2026-11-15',
    });
    // Neither newer records nor a new account name reach an issued version.
    await db().execute(
      sql`UPDATE users SET display_name = 'Renamed later' WHERE id = ${userId('lead')}`,
    );
    await must('lead', 'handover.issue');
    expect(await loadHandover(db(), scope, 1)).toEqual(first);
    expect(JSON.stringify(first.rows)).not.toContain('Renamed later');
    const second = (await loadHandover(db(), scope, 2))!;
    expect(second.contentDigest).not.toBe(first.contentDigest);
    expect(
      await loadHandover(
        db(),
        { ...scope, workspaceId: 'assurance_other_workspace' },
        1,
      ),
    ).toBeNull();
    await expect(
      db().execute(sql`UPDATE handover_versions SET rows = '[]'::jsonb`),
    ).rejects.toThrow();
    expect(
      currentReadiness(await load(), { id: 'now', now: clock() }).isCurrent,
    ).toBe(false);
  });

  it('keeps records in order when the clock stands still or steps back', async () => {
    const scope = {
      workspaceId: workspace,
      projectId: project,
      actorUserId: userId('lead'),
    };
    for (const [index, kind] of ['withdrawn', 'attested'].entries())
      expect(
        await runAssuranceCommand(
          db(),
          scope,
          'readiness.state',
          {
            checkId: 'optional-automation-note',
            expectedSequence: index + 1,
            kind,
            statement: 'Checked with the fictional team.',
          },
          () => new Date('2026-09-15T00:00:00.000Z'),
        ),
      ).toMatchObject({ ok: true });
    // The day people see is still the real one.
    expect(
      await runAssuranceCommand(
        db(),
        scope,
        'adoption.measure',
        {
          metricId: (await load()).metrics[0]!.id,
          measuredAt: '2026-09-20',
          value: 50,
        },
        () => new Date('2026-09-15T00:00:00.000Z'),
      ),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/future/) });
    const times = (
      await db()
        .select({ at: auditEvents.occurredAt })
        .from(auditEvents)
        .where(eq(auditEvents.action, 'readiness.state'))
    ).map(({ at }) => at.getTime());
    expect(new Set(times).size).toBe(times.length);
    expect(Math.min(...times)).toBeGreaterThan(
      Date.parse('2026-10-01T00:00:00.000Z'),
    );
  });

  it('keeps a name on a signature and drops it everywhere else', async () => {
    await must('lead', 'signer.add', {
      role: 'Operations lead',
      userId: userId('contributor'),
      scope: ['testing'],
    });
    await db()
      .update(users)
      .set({ authSubject: null, displayName: 'Former member' })
      .where(inArray(users.id, [userId('viewer'), userId('contributor')]));
    const names = (await load()).signOffGate.signers.map(
      ({ requirement }) => requirement.memberName,
    );
    expect(names).toEqual(['Fictional contributor', 'Former member']);
  });
});

const PHASES = [
  'draft',
  'discovery',
  'design',
  'configure',
  'validate',
  'ready-for-go-live',
] as readonly string[];
