import { eq } from 'drizzle-orm';
import { z } from 'zod';

import {
  adoptionMeasurements,
  adoptionMetrics,
  trainingAssetRequirements,
  trainingAssets,
  trainingCohorts,
  trainingSessions,
} from '../../schema';
import { checkVersion, command, find, newId, refuse } from '../command';
import type { AssuranceRecords } from '../records';
import {
  count,
  day,
  id,
  ids,
  label,
  optionalId,
  statement,
  title,
  version,
} from '../fields';

/** Moving a project back does not reopen measures it already went live with. */
export function adoptionLocked(records: AssuranceRecords): boolean {
  return (
    ['live', 'adoption', 'complete'].includes(records.project.phase) ||
    records.goLiveRecords.some(({ actualGoLiveAt }) => actualGoLiveAt !== null)
  );
}

export const trainingCommands = {
  'training.asset.add': command(
    'assurance:edit',
    z.object({
      title,
      audience: label,
      format: label.max(100, 'keep it under 100 characters'),
      owner: label,
      requirementIds: ids,
    }),
    async ({ tx, scope, records, now }, input) => {
      input.requirementIds.forEach((value) =>
        find(records.requirements, value, 'requirement'),
      );
      const { requirementIds, ...values } = input;
      const assetId = newId('training-asset');
      await tx.insert(trainingAssets).values({
        ...scope,
        ...values,
        id: assetId,
        versionNumber: 1,
        createdAt: now,
      });
      if (requirementIds.length > 0)
        await tx.insert(trainingAssetRequirements).values(
          requirementIds.map((requirementId) => ({
            ...scope,
            id: newId('training-asset-requirement'),
            assetId,
            requirementId,
          })),
        );
      return {
        message: 'Training asset added.',
        entityType: 'training-asset',
        entityId: assetId,
        summary: { version: 1 },
      };
    },
  ),
  'training.cohort.add': command(
    'assurance:edit',
    z.object({ name: label, audience: statement }),
    async ({ tx, scope, now }, input) => {
      const cohortId = newId('training-cohort');
      await tx
        .insert(trainingCohorts)
        .values({ ...scope, ...input, id: cohortId, createdAt: now });
      return {
        message: 'Group added.',
        entityType: 'training-cohort',
        entityId: cohortId,
      };
    },
  ),
  'training.session.save': command(
    'assurance:edit',
    z
      .object({
        sessionId: optionalId,
        expectedVersion: version,
        cohortId: id,
        assetIds: ids,
        scheduledDate: day,
        facilitator: label,
        inviteCount: count(100_000),
        attendanceCount: count(100_000),
        completionCount: count(100_000),
        feedbackAverage: z.coerce
          .number('use a number')
          .min(0, 'use 0 to 5')
          .max(5, 'use 0 to 5'),
      })
      .refine(({ attendanceCount: a, inviteCount: i }) => a <= i, {
        path: ['attendance'],
        message: 'more people attended than were invited',
      })
      .refine(({ completionCount: c, attendanceCount: a }) => c <= a, {
        path: ['completion'],
        message: 'more people finished than attended',
      }),
    async ({ tx, scope, records, now, today }, input) => {
      if (
        input.scheduledDate > today &&
        (input.attendanceCount > 0 || input.completionCount > 0)
      )
        refuse('Record who came after the session has happened.');
      find(records.cohorts, input.cohortId, 'group');
      input.assetIds.forEach((value) =>
        find(records.trainingAssets, value, 'training asset'),
      );
      const existing = input.sessionId
        ? find(records.trainingSessions, input.sessionId, 'session')
        : null;
      if (existing) checkVersion(existing, input.expectedVersion);
      const sessionId = existing?.id ?? newId('training-session');
      const values = {
        cohortId: input.cohortId,
        assetIds: input.assetIds,
        scheduledDate: input.scheduledDate,
        facilitator: input.facilitator,
        inviteCount: input.inviteCount,
        attendanceCount: input.attendanceCount,
        completionCount: input.completionCount,
        feedbackAverage: Math.round(input.feedbackAverage * 100),
        updatedAt: now,
      };
      if (existing)
        await tx
          .update(trainingSessions)
          .set({ ...values, version: existing.version + 1 })
          .where(eq(trainingSessions.id, sessionId));
      else
        await tx
          .insert(trainingSessions)
          .values({ ...scope, ...values, id: sessionId, createdAt: now });
      return {
        message: 'Session saved.',
        entityType: 'training-session',
        entityId: sessionId,
        summary: { version: (existing?.version ?? 0) + 1 },
      };
    },
  ),
  'adoption.metric.define': command(
    'assurance:edit',
    z
      .object({
        name: label,
        owner: label,
        source: statement,
        baseline: count(),
        target: count(),
        unit: z.string().trim().min(1, 'name the unit').max(40),
        cadence: z.string().trim().min(2, 'say how often').max(80),
        caveat: statement,
        direction: z.enum(['increase', 'decrease']),
      })
      .refine(
        ({ baseline, target, direction }) =>
          direction === 'increase' ? target > baseline : target < baseline,
        { path: ['target'], message: 'it must move away from the baseline' },
      ),
    async ({ tx, scope, records, now }, input) => {
      if (adoptionLocked(records))
        refuse('Adoption measures are locked once a project has gone live.');
      const metricId = newId('adoption-metric');
      await tx.insert(adoptionMetrics).values({
        ...scope,
        ...input,
        id: metricId,
        definedAt: now,
        createdAt: now,
      });
      return {
        message: 'Adoption measure defined.',
        entityType: 'adoption-metric',
        entityId: metricId,
      };
    },
  ),
  'adoption.measure': command(
    'assurance:edit',
    z.object({ metricId: id, measuredAt: day, value: count() }),
    async ({ tx, scope, records, now, today }, input) => {
      const metric = find(records.metrics, input.metricId, 'adoption measure');
      if (input.measuredAt > today)
        refuse('A reading cannot be in the future.');
      if (
        metric.measurements.some(
          ({ measuredAt }) => measuredAt === input.measuredAt,
        )
      )
        refuse('A reading for that day already exists.');
      const measurementId = newId('adoption-measurement');
      await tx.insert(adoptionMeasurements).values({
        ...scope,
        ...input,
        id: measurementId,
        createdAt: now,
      });
      return {
        message: 'Reading added.',
        entityType: 'adoption-measurement',
        entityId: measurementId,
      };
    },
  ),
};
