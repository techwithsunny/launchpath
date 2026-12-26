import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { entityId } from '../../../domain/contracts';
import type { DecisionState } from '../../../domain/states';
import { transitionDecisionState } from '../../../domain/transitions';
import {
  approvalEvents,
  configurationDecisionOptions,
  configurationDecisionRequirements,
  configurationDecisions,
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
  day,
  id,
  ids,
  lines,
  optionalId,
  statement,
  title,
  version,
} from '../fields';

type Decision = CommandContext['records']['decisions'][number];

async function moveDecision(
  { tx, now }: CommandContext,
  decision: Decision,
  to: DecisionState,
  extra: Partial<typeof configurationDecisions.$inferInsert> = {},
  evidence: Readonly<{ approvalId?: string; replacementId?: string }> = {},
) {
  accept(
    transitionDecisionState({
      from: decision.status,
      to,
      ...(evidence.approvalId
        ? { approvalEventId: entityId<'approval-event'>(evidence.approvalId) }
        : {}),
      ...(evidence.replacementId
        ? {
            replacementDecisionId: entityId<'configuration-decision'>(
              evidence.replacementId,
            ),
          }
        : {}),
    }),
  );
  await tx
    .update(configurationDecisions)
    .set({
      ...extra,
      status: to,
      updatedAt: now,
      version: decision.version + 1,
    })
    .where(
      and(
        eq(configurationDecisions.id, decision.id),
        eq(configurationDecisions.version, decision.version),
      ),
    );
}

const answer = z.object({
  decisionId: id,
  expectedVersion: version,
  statement,
});

export const decisionCommands = {
  'decision.propose': command(
    'assurance:edit',
    z.object({
      key: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9-]{2,40}$/, 'use letters, numbers, and dashes')
        .transform((value) => value.toUpperCase()),
      title,
      rationale: statement,
      options: lines(2, 'list at least two options, one per line'),
      ownerStakeholderId: id,
      dueDate: day,
      requirementIds: ids,
      replacesDecisionId: optionalId,
    }),
    async (context, input) => {
      const { tx, scope, records, now } = context;
      find(records.stakeholders, input.ownerStakeholderId, 'owner');
      input.requirementIds.forEach((value) =>
        find(records.requirements, value, 'requirement'),
      );
      if (records.decisions.some(({ key }) => key === input.key))
        refuse(`${input.key} is already used in this project.`);
      if (new Set(input.options).size !== input.options.length)
        refuse('Two options have the same wording.');
      if (input.options.some((option) => option.length > 200))
        refuse('Keep each option under 200 characters.');
      const decisionId = newId('configuration-decision');
      await tx.insert(configurationDecisions).values({
        ...scope,
        id: decisionId,
        key: input.key,
        title: input.title,
        rationale: input.rationale,
        ownerStakeholderId: input.ownerStakeholderId,
        dueDate: input.dueDate,
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(configurationDecisionOptions).values(
        input.options.map((option, index) => ({
          ...scope,
          id: newId('decision-option'),
          decisionId,
          label: option,
          description: option,
          sortOrder: index + 1,
        })),
      );
      if (input.requirementIds.length > 0)
        await tx.insert(configurationDecisionRequirements).values(
          input.requirementIds.map((requirementId) => ({
            ...scope,
            id: newId('decision-requirement'),
            decisionId,
            requirementId,
          })),
        );
      if (input.replacesDecisionId) {
        context.require('assurance:approve');
        await moveDecision(
          context,
          find(records.decisions, input.replacesDecisionId, 'decision'),
          'superseded',
          { supersededByDecisionId: decisionId },
          { replacementId: decisionId },
        );
      }
      return {
        message: `${input.key} is proposed.`,
        entityType: 'configuration-decision',
        entityId: decisionId,
        summary: { status: 'proposed', version: 1 },
      };
    },
  ),
  'decision.needs-information': command(
    'assurance:edit',
    answer,
    async (context, input) => {
      const decision = find(
        context.records.decisions,
        input.decisionId,
        'decision',
      );
      checkVersion(decision, input.expectedVersion);
      await moveDecision(context, decision, 'needs-information');
      return {
        message: `${decision.key} is waiting for an answer.`,
        entityType: 'configuration-decision',
        entityId: decision.id,
        summary: {
          status: 'needs-information',
          version: decision.version + 1,
        },
        reason: input.statement,
      };
    },
  ),
  'decision.resolve': command(
    'assurance:approve',
    answer.extend({
      outcome: z.enum(['approved', 'rejected']),
      optionId: optionalId,
    }),
    async (context, input) => {
      const { tx, scope, records, now, actor } = context;
      const decision = find(records.decisions, input.decisionId, 'decision');
      checkVersion(decision, input.expectedVersion);
      const option =
        input.outcome === 'approved'
          ? (decision.options.find((row) => row.id === input.optionId) ??
            refuse('Choose the option you are approving.'))
          : null;
      const approvalId = newId('approval-event');
      await tx.insert(approvalEvents).values({
        ...scope,
        id: approvalId,
        subjectType: 'configuration-decision',
        subjectId: decision.id,
        actorUserId: actor.userId,
        outcome: input.outcome,
        statement: input.statement,
        occurredAt: now,
      });
      await moveDecision(
        context,
        decision,
        input.outcome,
        { decidedAt: now, selectedOption: option?.label ?? null },
        { approvalId },
      );
      if (option)
        await tx
          .update(configurationDecisionOptions)
          .set({ selected: true })
          .where(eq(configurationDecisionOptions.id, option.id));
      return {
        message: `${decision.key} is ${input.outcome}.`,
        entityType: 'configuration-decision',
        entityId: decision.id,
        summary: { status: input.outcome, version: decision.version + 1 },
      };
    },
  ),
};
