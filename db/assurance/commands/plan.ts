import { eq } from 'drizzle-orm';
import { z } from 'zod';

import {
  deriveMilestoneStatus,
  validateTaskDependencies,
} from '../../../domain/delivery-plan';
import {
  milestoneDependencies,
  milestones,
  risks,
  taskDependencies,
  tasks,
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
  flag,
  id,
  ids,
  optionalDay,
  optionalId,
  optionalText,
  title,
  version,
} from '../fields';

function checkOwner({ records }: CommandContext, ownerId: string | null) {
  if (ownerId) find(records.stakeholders, ownerId, 'owner');
}

/** Refuses a link to itself, to another project, or around in a circle. */
function checkDependencies(
  rows: readonly Readonly<{ id: string; dependencyIds: readonly string[] }>[],
  recordId: string,
  dependencyIds: readonly string[],
) {
  accept(
    validateTaskDependencies([
      ...rows.filter((row) => row.id !== recordId),
      { id: recordId, dependencyIds },
    ]),
  );
}

export const planCommands = {
  'milestone.save': command(
    'assurance:edit',
    z.object({
      milestoneId: optionalId,
      expectedVersion: version,
      name: title,
      targetDate: day,
      forecastDate: optionalDay,
      actualDate: optionalDay,
      ownerStakeholderId: optionalId,
      dependencyIds: ids,
    }),
    async (context, input) => {
      const { tx, scope, records, now, today } = context;
      checkOwner(context, input.ownerStakeholderId);
      const existing = input.milestoneId
        ? find(records.milestones, input.milestoneId, 'milestone')
        : null;
      if (existing) checkVersion(existing, input.expectedVersion);
      const milestoneId = existing?.id ?? newId('milestone');
      checkDependencies(records.milestones, milestoneId, input.dependencyIds);
      if (input.actualDate && input.actualDate > today)
        refuse('A milestone cannot be finished on a future date.');
      const next = {
        id: milestoneId,
        name: input.name,
        targetDate: input.targetDate,
        forecastDate: input.forecastDate,
        actualDate: input.actualDate,
        ownerId: input.ownerStakeholderId,
        dependencyIds: input.dependencyIds,
      };
      if (
        input.actualDate &&
        records.milestones.some(
          (row) => input.dependencyIds.includes(row.id) && !row.actualDate,
        )
      )
        refuse('Finish the milestones this one depends on first.');
      const dependants = records.milestones.filter(({ dependencyIds }) =>
        dependencyIds.includes(milestoneId),
      );
      if (!input.actualDate && dependants.some((row) => row.actualDate))
        refuse('A finished milestone depends on this one. Reopen that first.');
      const after = [
        ...records.milestones.filter((row) => row.id !== milestoneId),
        next,
      ];
      const values = {
        name: input.name,
        targetDate: input.targetDate,
        forecastDate: input.forecastDate,
        actualDate: input.actualDate,
        ownerStakeholderId: input.ownerStakeholderId,
        status: deriveMilestoneStatus(next, after, today),
        updatedAt: now,
      };
      if (existing) {
        await tx
          .update(milestones)
          .set({ ...values, version: existing.version + 1 })
          .where(eq(milestones.id, milestoneId));
        await tx
          .delete(milestoneDependencies)
          .where(eq(milestoneDependencies.milestoneId, milestoneId));
      } else {
        await tx
          .insert(milestones)
          .values({ ...scope, ...values, id: milestoneId, createdAt: now });
      }
      if (input.dependencyIds.length > 0)
        await tx.insert(milestoneDependencies).values(
          [...new Set(input.dependencyIds)].map((dependsOnMilestoneId) => ({
            ...scope,
            id: newId('milestone-dependency'),
            milestoneId,
            dependsOnMilestoneId,
          })),
        );
      for (const row of dependants)
        await tx
          .update(milestones)
          .set({ status: deriveMilestoneStatus(row, after, today) })
          .where(eq(milestones.id, row.id));
      return {
        message: 'Milestone saved.',
        entityType: 'milestone',
        entityId: milestoneId,
        summary: {
          targetDate: values.targetDate,
          forecastDate: values.forecastDate,
          actualDate: values.actualDate,
          version: (existing?.version ?? 0) + 1,
        },
      };
    },
  ),
  'task.save': command(
    'assurance:edit',
    z.object({
      taskId: optionalId,
      expectedVersion: version,
      title,
      kind: z.enum(['delivery', 'customer-action', 'decision']),
      status: z.enum(['to-do', 'in-progress', 'blocked', 'done']),
      dueDate: optionalDay,
      ownerStakeholderId: optionalId,
      isBlocker: flag,
      dependencyIds: ids,
    }),
    async (context, input) => {
      const { tx, scope, records, now } = context;
      checkOwner(context, input.ownerStakeholderId);
      const existing = input.taskId
        ? find(records.tasks, input.taskId, 'task')
        : null;
      if (existing) checkVersion(existing, input.expectedVersion);
      const taskId = existing?.id ?? newId('task');
      checkDependencies(records.tasks, taskId, input.dependencyIds);
      const values = {
        title: input.title,
        kind: input.kind,
        status: input.status,
        dueDate: input.dueDate,
        ownerStakeholderId: input.ownerStakeholderId,
        isBlocker: input.isBlocker,
        updatedAt: now,
      };
      if (existing) {
        await tx
          .update(tasks)
          .set({ ...values, version: existing.version + 1 })
          .where(eq(tasks.id, taskId));
        await tx
          .delete(taskDependencies)
          .where(eq(taskDependencies.taskId, taskId));
      } else {
        await tx
          .insert(tasks)
          .values({ ...scope, ...values, id: taskId, createdAt: now });
      }
      if (input.dependencyIds.length > 0)
        await tx.insert(taskDependencies).values(
          [...new Set(input.dependencyIds)].map((dependsOnTaskId) => ({
            ...scope,
            id: newId('task-dependency'),
            taskId,
            dependsOnTaskId,
          })),
        );
      return {
        message: 'Task saved.',
        entityType: 'task',
        entityId: taskId,
        summary: {
          status: input.status,
          blocking: input.isBlocker,
          dueDate: input.dueDate,
          version: (existing?.version ?? 0) + 1,
        },
      };
    },
  ),
  'risk.save': command(
    'assurance:edit',
    z.object({
      riskId: optionalId,
      expectedVersion: version,
      title,
      status: z.enum(['open', 'mitigating', 'accepted', 'closed']),
      probability: z.coerce.number().int().min(1).max(5),
      impact: z.enum(['low', 'medium', 'high', 'critical']),
      trigger: optionalText,
      mitigation: optionalText,
      contingency: optionalText,
      ownerStakeholderId: id,
      reviewDate: day,
    }),
    async (context, input) => {
      const { tx, scope, records, now } = context;
      checkOwner(context, input.ownerStakeholderId);
      const existing = input.riskId
        ? find(records.risks, input.riskId, 'risk')
        : null;
      if (existing) checkVersion(existing, input.expectedVersion);
      const riskId = existing?.id ?? newId('risk');
      const values = {
        title: input.title,
        status: input.status,
        probability: input.probability,
        impact: input.impact,
        trigger: input.trigger,
        mitigation: input.mitigation,
        contingency: input.contingency,
        ownerStakeholderId: input.ownerStakeholderId,
        reviewDate: input.reviewDate,
        updatedAt: now,
      };
      if (existing)
        await tx
          .update(risks)
          .set({ ...values, version: existing.version + 1 })
          .where(eq(risks.id, riskId));
      else
        await tx
          .insert(risks)
          .values({ ...scope, ...values, id: riskId, createdAt: now });
      return {
        message: 'Risk saved.',
        entityType: 'risk',
        entityId: riskId,
        summary: {
          status: input.status,
          probability: input.probability,
          impact: input.impact,
          version: (existing?.version ?? 0) + 1,
        },
      };
    },
  ),
};
