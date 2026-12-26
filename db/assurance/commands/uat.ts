import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { closeDefect, type Defect } from '../../../domain/defects';
import { validateUatCoverage } from '../../../domain/uat';
import {
  approvalEvents,
  defectRetestEvents,
  defects,
  knownIssueExceptions,
  uatCaseRequirements,
  uatCases,
  uatResultEvents,
  uatRuns,
  uatSuites,
} from '../../schema';
import {
  accept,
  checkVersion,
  command,
  find,
  newId,
  refuse,
  type CommandContext,
} from '../command';
import {
  id,
  ids,
  label,
  lines,
  optionalId,
  optionalText,
  statement,
  title,
  version,
} from '../fields';

type DefectRecord = CommandContext['records']['defects'][number];

async function suiteId({ tx, scope, now }: CommandContext): Promise<string> {
  const [suite] = await tx
    .select({ id: uatSuites.id })
    .from(uatSuites)
    .where(
      and(
        eq(uatSuites.workspaceId, scope.workspaceId),
        eq(uatSuites.projectId, scope.projectId),
      ),
    )
    .limit(1);
  if (suite) return suite.id;
  const created = newId('uat-suite');
  await tx.insert(uatSuites).values({
    ...scope,
    id: created,
    name: 'Acceptance suite',
    versionNumber: 1,
    createdAt: now,
  });
  return created;
}

async function retireCase(
  { tx, now }: CommandContext,
  row: CommandContext['records']['cases'][number],
) {
  if (row.retiredAt) refuse('That case is already retired.');
  await tx
    .update(uatCases)
    .set({ retiredAt: now, updatedAt: now, version: row.version + 1 })
    .where(eq(uatCases.id, row.id));
}

async function updateDefect(
  { tx, now }: CommandContext,
  row: DefectRecord,
  values: Partial<typeof defects.$inferInsert>,
) {
  await tx
    .update(defects)
    .set({ ...values, updatedAt: now, version: row.version + 1 })
    .where(and(eq(defects.id, row.id), eq(defects.version, row.version)));
}

/** The defect as the closure rule sees it: this fix cycle's evidence only. */
function currentCycle(row: DefectRecord): Defect {
  const inCycle = ({ fixCycle }: { fixCycle: number }) =>
    fixCycle === row.fixCycle;
  const exception = row.exceptions.find(inCycle);
  return {
    ...row,
    severity: row.severity as Defect['severity'],
    state: row.state as Defect['state'],
    retests: row.retests.filter(inCycle).map((retest) => ({
      ...retest,
      outcome: retest.outcome as 'passed' | 'failed',
      recordedAt: retest.recordedAt.toISOString(),
    })),
    exception: exception
      ? { ...exception, approvedAt: exception.approvedAt.toISOString() }
      : null,
  };
}

const defectStep = z.object({ defectId: id, expectedVersion: version });

function loadDefect(
  context: CommandContext,
  input: z.output<typeof defectStep>,
) {
  const row = find(context.records.defects, input.defectId, 'defect');
  checkVersion(row, input.expectedVersion);
  return row;
}

function defectOutcome(row: DefectRecord, state: string, message: string) {
  return {
    message,
    entityType: 'defect',
    entityId: row.id,
    summary: { status: state, version: row.version + 1 },
  };
}

export const uatCommands = {
  'uat.case.save': command(
    'assurance:edit',
    z.object({
      caseId: optionalId,
      expectedVersion: version,
      replacesCaseId: optionalId,
      title,
      objective: statement,
      preconditions: optionalText,
      testData: statement,
      steps: lines(1, 'write at least one step, one per line'),
      expected: statement,
      priority: z.enum(['critical', 'high', 'medium', 'low']),
      owner: label,
      evidenceRequirement: statement,
      requirementIds: ids,
      exceptionReason: optionalText,
    }),
    async (context, input) => {
      const { tx, scope, records, now, actor } = context;
      input.requirementIds.forEach((value) =>
        find(records.requirements, value, 'requirement'),
      );
      const unlinked = input.requirementIds.length === 0;
      if (unlinked && input.exceptionReason)
        context.require('assurance:approve');
      const coverageException =
        unlinked && input.exceptionReason
          ? { reason: input.exceptionReason, approved: true }
          : null;
      const existing = input.caseId
        ? find(records.cases, input.caseId, 'test case')
        : null;
      const caseId = existing?.id ?? newId('uat-case');
      const values = {
        title: input.title,
        objective: input.objective,
        preconditions: input.preconditions,
        testData: input.testData,
        steps: input.steps,
        expected: input.expected,
        priority: input.priority,
        owner: input.owner,
        evidenceRequirement: input.evidenceRequirement,
        coverageException,
        updatedAt: now,
      };
      accept(
        validateUatCoverage([
          {
            ...values,
            id: caseId,
            requirementIds: input.requirementIds,
            ...(coverageException ? { coverageException } : {}),
          } as Parameters<typeof validateUatCoverage>[0][number],
        ]),
      );
      if (existing) {
        checkVersion(existing, input.expectedVersion);
        if (existing.retiredAt || existing.results.length > 0)
          refuse(
            'This case already has a result, so it is locked. Replace it with a new case.',
          );
        await tx
          .update(uatCases)
          .set({ ...values, version: existing.version + 1 })
          .where(eq(uatCases.id, caseId));
        await tx
          .delete(uatCaseRequirements)
          .where(eq(uatCaseRequirements.caseId, caseId));
      } else {
        const replaced = input.replacesCaseId
          ? find(records.cases, input.replacesCaseId, 'test case')
          : null;
        if (replaced) {
          checkVersion(replaced, input.expectedVersion);
          await retireCase(context, replaced);
        }
        await tx.insert(uatCases).values({
          ...scope,
          ...values,
          id: caseId,
          suiteId: await suiteId(context),
          replacesCaseId: replaced?.id ?? null,
          sortOrder:
            Math.max(0, ...records.cases.map(({ sortOrder }) => sortOrder)) + 1,
          createdAt: now,
        });
      }
      if (!unlinked)
        await tx.insert(uatCaseRequirements).values(
          input.requirementIds.map((requirementId) => ({
            ...scope,
            id: newId('uat-case-requirement'),
            caseId,
            requirementId,
          })),
        );
      if (
        coverageException &&
        coverageException.reason !== existing?.coverageException?.reason
      )
        await tx.insert(approvalEvents).values({
          ...scope,
          id: newId('approval-event'),
          subjectType: 'uat-coverage-exception',
          subjectId: caseId,
          actorUserId: actor.userId,
          outcome: 'approved',
          statement: coverageException.reason,
          occurredAt: now,
        });
      return {
        message: existing ? 'Test case saved.' : 'Test case added.',
        entityType: 'uat-case',
        entityId: caseId,
        summary: { version: (existing?.version ?? 0) + 1 },
      };
    },
  ),
  'uat.case.retire': command(
    'assurance:edit',
    z.object({ caseId: id, expectedVersion: version }),
    async (context, input) => {
      const row = find(context.records.cases, input.caseId, 'test case');
      checkVersion(row, input.expectedVersion);
      await retireCase(context, row);
      return {
        message: 'Test case retired. Its results are kept.',
        entityType: 'uat-case',
        entityId: row.id,
        summary: { status: 'retired', version: row.version + 1 },
      };
    },
  ),
  'uat.result.record': command(
    'assurance:edit',
    z.object({
      caseId: id,
      expectedVersion: version,
      priorResultId: optionalId,
      outcome: z.enum(['passed', 'failed', 'blocked', 'skipped']),
      note: optionalText,
    }),
    async (context, input) => {
      const { tx, scope, records, now, actor } = context;
      const row = find(records.cases, input.caseId, 'test case');
      if (row.retiredAt) refuse('A retired case cannot take new results.');
      checkVersion(row, input.expectedVersion);
      if ((row.latest?.id ?? null) !== input.priorResultId)
        refuse('A newer result exists. Refresh before recording another.');
      if (input.outcome !== 'passed' && !input.note)
        refuse('Say what happened when a case does not pass.');
      const runId = newId('uat-run');
      const resultId = newId('uat-result');
      await tx
        .insert(uatRuns)
        .values({ ...scope, id: runId, suiteId: row.suiteId, createdAt: now });
      await tx.insert(uatResultEvents).values({
        ...scope,
        id: resultId,
        runId,
        caseId: row.id,
        outcome: input.outcome,
        priorResultId: input.priorResultId,
        note: input.note,
        actorUserId: actor.userId,
        recordedAt: now,
      });
      return {
        message: `Result recorded: ${input.outcome}.`,
        entityType: 'uat-result',
        entityId: resultId,
        summary: { outcome: input.outcome },
      };
    },
  ),
  'defect.report': command(
    'assurance:edit',
    z.object({
      title,
      severity: z.enum(['S1', 'S2', 'S3', 'S4']),
      environment: label,
      expectedBehaviour: statement,
      actualBehaviour: statement,
      reproducibility: z.enum(['always', 'sometimes', 'once']),
      owner: label,
      fixTarget: label,
      evidence: statement,
      sourceResultId: optionalId,
    }),
    async ({ tx, scope, records, now }, input) => {
      if (input.sourceResultId) {
        const source = find(
          records.cases.flatMap(({ results }) => results),
          input.sourceResultId,
          'test result',
        );
        if (!['failed', 'blocked'].includes(source.outcome))
          refuse('Link a defect to a failed or blocked result.');
      }
      const defectId = newId('defect');
      await tx.insert(defects).values({
        ...scope,
        ...input,
        id: defectId,
        state: 'open',
        createdAt: now,
        updatedAt: now,
      });
      return {
        message: 'Defect reported.',
        entityType: 'defect',
        entityId: defectId,
        summary: { status: 'open', version: 1 },
      };
    },
  ),
  'defect.fix': command(
    'assurance:edit',
    defectStep.extend({ resolution: statement }),
    async (context, input) => {
      const row = loadDefect(context, input);
      if (row.state !== 'open') refuse('Only an open defect can be fixed.');
      const state = 'fixed-awaiting-retest';
      await updateDefect(context, row, { state, resolution: input.resolution });
      return defectOutcome(row, state, 'Fix recorded. It now needs a retest.');
    },
  ),
  'defect.retest': command(
    'assurance:edit',
    defectStep.extend({
      outcome: z.enum(['passed', 'failed']),
      evidence: statement,
    }),
    async (context, input) => {
      const { tx, scope, now, actor } = context;
      const row = loadDefect(context, input);
      if (row.state !== 'fixed-awaiting-retest')
        refuse('Record a fix before retesting.');
      await tx.insert(defectRetestEvents).values({
        ...scope,
        id: newId('defect-retest'),
        defectId: row.id,
        outcome: input.outcome,
        evidence: input.evidence,
        fixCycle: row.fixCycle,
        actorUserId: actor.userId,
        recordedAt: now,
      });
      const failed = input.outcome === 'failed';
      await updateDefect(
        context,
        row,
        failed ? { state: 'open', fixCycle: row.fixCycle + 1 } : {},
      );
      return {
        ...defectOutcome(
          row,
          failed ? 'open' : row.state,
          failed
            ? 'Retest failed. The defect is open again.'
            : 'Retest passed. The defect can be closed.',
        ),
        summary: { retest: input.outcome, version: row.version + 1 },
      };
    },
  ),
  'defect.close': command(
    'assurance:edit',
    defectStep,
    async (context, input) => {
      const row = loadDefect(context, input);
      if (row.state !== 'fixed-awaiting-retest')
        refuse('Record a fix and a passing retest before closing.');
      if (!row.resolution?.trim())
        refuse('A defect needs its resolution written down before closure.');
      const { state } = accept(closeDefect(currentCycle(row)));
      await updateDefect(context, row, { state });
      return defectOutcome(row, state, 'Defect closed.');
    },
  ),
  'defect.accept': command(
    'assurance:approve',
    defectStep.extend({ reason: statement }),
    async (context, input) => {
      const { tx, scope, now, actor } = context;
      const row = loadDefect(context, input);
      if (row.severity === 'S1')
        refuse('An S1 defect cannot be accepted as a known issue.');
      if (['closed', 'accepted-known-issue'].includes(row.state))
        refuse('This defect is already settled.');
      const exception = {
        id: newId('known-issue-exception'),
        reason: input.reason,
        approvedByRole: actor.role,
      };
      await tx.insert(knownIssueExceptions).values({
        ...scope,
        ...exception,
        defectId: row.id,
        fixCycle: row.fixCycle,
        approvedByUserId: actor.userId,
        approvedAt: now,
      });
      const { state } = accept(
        closeDefect({
          ...currentCycle(row),
          exception: { ...exception, approvedAt: now.toISOString() },
        }),
      );
      await updateDefect(context, row, { state });
      return defectOutcome(row, state, 'Accepted as a known issue.');
    },
  ),
  'defect.reopen': command(
    'assurance:edit',
    defectStep.extend({ reason: statement }),
    async (context, input) => {
      const row = loadDefect(context, input);
      if (!['closed', 'accepted-known-issue'].includes(row.state))
        refuse('Only a settled defect can be reopened.');
      await updateDefect(context, row, {
        state: 'open',
        resolution: null,
        fixCycle: row.fixCycle + 1,
      });
      return {
        ...defectOutcome(row, 'open', 'Defect reopened. It needs a new fix.'),
        reason: input.reason,
      };
    },
  ),
};
