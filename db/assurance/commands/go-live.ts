import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { entityId } from '../../../domain/contracts';
import {
  assertHandoverVersionMatch,
  type GoLiveDecision,
  type GoLiveRecord,
  type GoLiveRecommendation,
} from '../../../domain/go-live-handover';
import {
  allowedStatementKinds,
  type ReadinessStatement,
} from '../../../domain/readiness-evidence';
import { DEFAULT_READINESS_POLICY_V1 } from '../../../domain/readiness-policy';
import { recordSignOff } from '../../../domain/sign-off';
import { PROJECT_PHASES, type ProjectPhase } from '../../../domain/states';
import { transitionProjectPhase } from '../../../domain/transitions';
import {
  goLiveRecords,
  handoverVersions,
  implementationProjects,
  readinessCalculations,
  readinessCheckStatements,
  signOffEvents,
  signOffPolicies,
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
import { day, id, label, optionalText, statement, version } from '../fields';
import { buildHandoverRows, handoverDigest } from '../handover';
import { currentReadiness, sha256 } from '../readiness';
import {
  readinessFacts,
  type AssignedSigner,
  type AssuranceRecords,
} from '../records';

export const signOffScopes = [
  'requirements',
  'decisions',
  'data migration',
  'integrations',
  'testing',
  'training',
  'go-live',
] as const;

export const acceptedKnownIssues = ({ defects }: AssuranceRecords) =>
  defects.filter(({ state }) => state === 'accepted-known-issue');

/** What a signer reviewed. Reopening and accepting an issue again changes it. */
export const knownIssuesDigest = (records: AssuranceRecords) =>
  sha256(
    acceptedKnownIssues(records)
      .map(({ id, version }) => `${id}:${version}`)
      .sort(),
  );

export const HANDOVER_VERSION_LIMIT = 20;
export const HANDOVER_BYTE_LIMIT = 512_000;

async function savePolicy(
  { tx, scope, records, now }: CommandContext,
  signers: readonly AssignedSigner[],
) {
  const policyId = newId('sign-off-policy');
  await tx.insert(signOffPolicies).values({
    ...scope,
    id: policyId,
    version: `private-${now.toISOString()}`,
    currentScopeVersion:
      records.publishedScope?.versionNumber ??
      refuse('Publish the scope before naming signers.'),
    requiredSigners: signers,
    createdAt: now,
  });
  return policyId;
}

function currentSigners({ records }: CommandContext) {
  return records.signOffGate.signers.map(({ requirement }) => requirement);
}

/** The stored calculation, only if the records still say the same thing. */
function requireCurrent(context: CommandContext) {
  const readiness = currentReadiness(context.records, {
    id: newId('readiness-calculation'),
    now: context.now,
  });
  if (!readiness.stored) refuse('Calculate readiness first.');
  if (!readiness.isCurrent)
    refuse(
      'The records have changed since readiness was calculated. Calculate it again.',
    );
  return readiness.stored!;
}

async function movePhase(
  { tx, records, now }: CommandContext,
  to: ProjectPhase,
) {
  await tx
    .update(implementationProjects)
    .set({ phase: to, updatedAt: now, version: records.project.version + 1 })
    .where(eq(implementationProjects.id, records.project.id));
}

export const goLiveCommands = {
  'signer.add': command(
    'assurance:approve',
    z.object({
      role: label.max(100, 'keep it under 100 characters'),
      userId: id,
      scope: z
        .array(z.enum(signOffScopes))
        .min(1, 'choose what this person signs for'),
    }),
    async (context, input) => {
      const member =
        context.records.members.find(
          (row) => row.userId === input.userId && row.status === 'active',
        ) ?? refuse('Choose an active workspace member.');
      const requirementId = newId('signer-requirement');
      await savePolicy(context, [
        ...currentSigners(context),
        {
          id: requirementId,
          role: input.role,
          scope: input.scope,
          userId: member.userId,
          memberName: member.name,
        },
      ]);
      return {
        message: `${member.name} is named to sign as ${input.role}.`,
        entityType: 'sign-off-policy',
        entityId: requirementId,
        summary: { status: 'signer-added' },
        notice: {
          kind: 'signer-assigned',
          detail: input.role,
          to: [member.userId],
        },
      };
    },
  ),
  'signer.remove': command(
    'assurance:approve',
    z.object({ requirementId: id }),
    async (context, input) => {
      const signers = currentSigners(context);
      const removed = find(signers, input.requirementId, 'signer');
      await savePolicy(
        context,
        signers.filter((signer) => signer.id !== removed.id),
      );
      return {
        message: `${removed.role} no longer has to sign.`,
        entityType: 'sign-off-policy',
        entityId: removed.id,
        summary: { status: 'signer-removed' },
      };
    },
  ),
  // Any member may be named as a signer, so the check that matters is that this
  // person is the one named.
  'signoff.record': command(
    'assurance:view',
    z.object({
      requirementId: id,
      policyId: id,
      scopeVersion: version,
      knownIssues: label,
      outcome: z.enum(['signed', 'rejected']),
      statement,
    }),
    async (context, input) => {
      const { tx, scope, records, now, actor } = context;
      const signer = find(
        currentSigners(context),
        input.requirementId,
        'signer',
      );
      if (signer.userId !== actor.userId)
        refuse('Only the person named can sign here.');
      const scopeVersion = records.publishedScope?.versionNumber ?? 0;
      if (
        input.policyId !== records.signOffPolicy!.id ||
        input.scopeVersion !== scopeVersion
      )
        refuse(
          'The scope or the signers changed since you opened this page. Refresh and review it before signing.',
        );
      if (input.knownIssues !== knownIssuesDigest(records))
        refuse(
          'The accepted known issues changed since you opened this page. Refresh and review them before signing.',
        );
      const previous = records.signOffEvents
        .filter(({ requirementId }) => requirementId === signer.id)
        .at(-1);
      const event = accept(
        recordSignOff(
          {
            id: newId('sign-off-event'),
            requirementId: signer.id,
            outcome: input.outcome,
            signerRole: signer.role,
            statement: input.statement,
            knownIssueIds: acceptedKnownIssues(records).map(({ id }) => id),
            readinessPolicyVersion: DEFAULT_READINESS_POLICY_V1.policyVersion,
            scopeVersion,
            occurredAt: now.toISOString(),
            supersedesEventId: previous?.id ?? null,
          },
          signer,
        ),
      );
      await tx.insert(signOffEvents).values({
        ...scope,
        ...event,
        policyId: records.signOffPolicy!.id,
        signerName: actor.name,
        signerUserId: actor.userId,
        occurredAt: now,
      });
      return {
        message:
          input.outcome === 'signed' ? 'Signed.' : 'Your refusal is recorded.',
        entityType: 'sign-off',
        entityId: event.id,
        summary: { outcome: input.outcome },
      };
    },
  ),
  'readiness.state': command(
    'assurance:approve',
    z.object({
      checkId: id,
      kind: z.enum(['attested', 'not-applicable', 'withdrawn']),
      expectedSequence: version,
      statement,
    }),
    async (context, input) => {
      const { tx, scope, records, now, today, actor, auditEventId } = context;
      const current = records.statements.find(
        ({ checkId }) => checkId === input.checkId,
      );
      if ((current?.sequence ?? 0) !== input.expectedSequence)
        refuse(
          'Someone made a newer statement about this check. Refresh and read it first.',
        );
      const kind: ReadinessStatement['kind'] = input.kind;
      if (kind === 'withdrawn') {
        if (!current || current.kind === 'withdrawn')
          refuse('There is no statement to withdraw.');
      } else if (
        !allowedStatementKinds(
          readinessFacts(records, today),
          input.checkId,
        ).includes(kind)
      ) {
        refuse(
          'This check is worked out from the project records and cannot be set by hand.',
        );
      }
      await tx.insert(readinessCheckStatements).values({
        ...scope,
        id: newId('readiness-check-statement'),
        checkId: input.checkId,
        kind,
        statement: input.statement,
        actorUserId: actor.userId,
        auditEventId,
        sequence: (current?.sequence ?? 0) + 1,
        createdAt: now,
      });
      return {
        message: 'Statement recorded. Calculate readiness to use it.',
        entityType: 'readiness-check',
        entityId: input.checkId,
        summary: { status: kind },
        reason: input.statement,
      };
    },
  ),
  'readiness.calculate': command(
    'assurance:edit',
    z.object({}),
    async ({ tx, scope, records, now }) => {
      const { live, digest, stored, isCurrent } = currentReadiness(records, {
        id: newId('readiness-calculation'),
        now,
      });
      if (isCurrent) refuse('Nothing has changed since the last calculation.');
      await tx.insert(readinessCalculations).values({
        ...scope,
        id: live.id,
        policyVersion: live.policyVersion,
        previousCalculationId: stored?.id ?? null,
        inputs: live.inputs,
        dimensionResults: live.dimensions,
        rawWeightedScore: live.rawWeightedScore,
        activeCaps: live.activeCaps,
        finalScore: live.finalScore,
        label: live.label,
        explanation: live.explanation,
        changedRecordIds: live.changedRecordIds,
        evidenceDigest: digest,
        calculatedAt: now,
      });
      return {
        message: `Readiness is ${live.finalScore} out of 100.`,
        entityType: 'readiness-calculation',
        entityId: live.id,
        summary: { score: live.finalScore, readiness: live.label },
      };
    },
  ),
  'golive.decide': command(
    'assurance:approve',
    z.object({
      calculationId: id,
      decision: z.enum(['approved', 'deferred']),
      conditions: optionalText,
      statement,
      rollbackReference: statement,
    }),
    async (context, input) => {
      const { tx, scope, records, now, actor } = context;
      const readiness = requireCurrent(context);
      if (readiness.id !== input.calculationId)
        refuse('Readiness was calculated again. Refresh and review it first.');
      const conditions = (input.conditions ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const withConditions = readiness.label === 'ready-with-conditions';
      if (input.decision === 'approved') {
        if (!records.signOffGate.complete)
          refuse('Every required signer has to sign first.');
        if (readiness.label !== 'ready' && !withConditions)
          refuse('The project is not ready, so go-live cannot be approved.');
        if (withConditions && conditions.length === 0)
          refuse('Write down the conditions this approval depends on.');
      }
      const recommendation: GoLiveRecommendation =
        readiness.label === 'ready'
          ? 'go'
          : withConditions
            ? 'go-with-conditions'
            : 'no-go';
      const decision: GoLiveDecision =
        input.decision === 'approved' && conditions.length > 0
          ? 'approved-with-conditions'
          : input.decision;
      const recordId = newId('go-live-record');
      await tx.insert(goLiveRecords).values({
        ...scope,
        id: recordId,
        readinessCalculationId: readiness.id,
        readinessPolicyVersion: readiness.policyVersion,
        recommendation,
        conditions,
        decision,
        decisionStatement: input.statement,
        decidedAt: now,
        decidedByUserId: actor.userId,
        rollbackReference: input.rollbackReference,
      });
      return {
        message: `Decision recorded: ${decision.replaceAll('-', ' ')}.`,
        entityType: 'go-live-record',
        entityId: recordId,
        summary: { decision, readiness: readiness.label },
        notice: { kind: 'go-live-decided', detail: decision, to: 'members' },
      };
    },
  ),
  'golive.go': command(
    'assurance:approve',
    z.object({ goLiveRecordId: id, actualDate: day, expectedVersion: version }),
    async (context, input) => {
      const { tx, records, today } = context;
      checkVersion(records.project, input.expectedVersion);
      const record = records.goLiveRecords.at(-1);
      if (!record || record.id !== input.goLiveRecordId)
        return refuse('Only the latest decision can move the project live.');
      if (record.decision === 'deferred')
        refuse('A deferred decision cannot move the project live.');
      if (record.actualGoLiveAt)
        refuse('This decision was already used. Record a new one.');
      if (input.actualDate > today)
        refuse('Record go-live on the day it happens, not before.');
      if (input.actualDate < record.decidedAt.toISOString().slice(0, 10))
        refuse('Go-live cannot be before the decision that allowed it.');
      if (requireCurrent(context).id !== record.readinessCalculationId)
        refuse('Readiness changed after this decision. Decide again.');
      const phase = accept(
        transitionProjectPhase({
          from: records.project.phase,
          to: 'live',
          goLiveRecordId: entityId<'go-live-record'>(record.id),
        }),
      );
      await tx
        .update(goLiveRecords)
        .set({ actualGoLiveAt: new Date(`${input.actualDate}T00:00:00.000Z`) })
        .where(eq(goLiveRecords.id, record.id));
      await movePhase(context, phase);
      return {
        message: 'The project is live.',
        entityType: 'go-live-record',
        entityId: record.id,
        summary: { phase, actualDate: input.actualDate },
      };
    },
  ),
  'phase.move': command(
    'assurance:approve',
    z.object({
      to: z.enum(PROJECT_PHASES),
      reason: optionalText,
      expectedVersion: version,
    }),
    async (context, input) => {
      const { records } = context;
      checkVersion(records.project, input.expectedVersion);
      const from = PROJECT_PHASES.indexOf(records.project.phase);
      if (input.to === 'live' && from < PROJECT_PHASES.indexOf('live'))
        refuse('Use the go-live decision to move the project live.');
      // Ready means the same thing whichever way a project gets there.
      const ready = input.to === 'ready-for-go-live';
      const readinessId = ready ? requireCurrent(context).id : null;
      if (ready && !records.signOffGate.complete)
        refuse('Every required signer has to sign first.');
      const phase = accept(
        transitionProjectPhase({
          from: records.project.phase,
          to: input.to,
          ...(input.reason ? { reason: input.reason } : {}),
          ...(readinessId
            ? {
                readinessCalculationId:
                  entityId<'readiness-calculation'>(readinessId),
                requiredSignoffsComplete: records.signOffGate.complete,
              }
            : {}),
        }),
      );
      await movePhase(context, phase);
      return {
        message: `The project is now in ${phase.replaceAll('-', ' ')}.`,
        entityType: 'implementation-project',
        entityId: records.project.id,
        summary: { phase },
        ...(input.reason ? { reason: input.reason } : {}),
      };
    },
  ),
  'handover.issue': command(
    'assurance:approve',
    z.object({}),
    async (context) => {
      const { tx, scope, records, now, actor } = context;
      if (records.handovers.length >= HANDOVER_VERSION_LIMIT)
        refuse(
          `A project can hold ${HANDOVER_VERSION_LIMIT} handover versions.`,
        );
      // After go-live the handover points at the evidence that allowed it.
      const live = records.goLiveRecords
        .filter(({ actualGoLiveAt }) => actualGoLiveAt !== null)
        .at(-1);
      const readiness = live
        ? find(
            records.calculations,
            live.readinessCalculationId,
            'readiness calculation',
          )
        : find(
            records.calculations,
            requireCurrent(context).id,
            'readiness calculation',
          );
      if (live)
        assertHandoverVersionMatch(
          {
            ...live,
            recommendation:
              live.recommendation as GoLiveRecord['recommendation'],
            decision: live.decision as GoLiveRecord['decision'],
            decidedAt: live.decidedAt.toISOString(),
            actualGoLiveAt: live.actualGoLiveAt!.toISOString(),
          },
          readiness,
        );
      const versionNumber = (records.handovers.at(-1)?.versionNumber ?? 0) + 1;
      const rows = buildHandoverRows(records, {
        readiness,
        goLive: live ?? null,
        issuedBy: actor.name,
        today: context.today,
      });
      if (Buffer.byteLength(JSON.stringify(rows)) > HANDOVER_BYTE_LIMIT)
        refuse('This handover is too large to issue.');
      const handoverId = newId('handover-version');
      await tx.insert(handoverVersions).values({
        ...scope,
        id: handoverId,
        versionNumber,
        readinessCalculationId: readiness.id,
        goLiveRecordId: live?.id ?? null,
        rows,
        contentDigest: handoverDigest({ versionNumber, issuedAt: now, rows }),
        issuedByUserId: actor.userId,
        issuedAt: now,
      });
      return {
        message: `Handover version ${versionNumber} is issued.`,
        entityType: 'handover-version',
        entityId: handoverId,
        summary: { version: versionNumber },
        notice: {
          kind: 'handover-issued',
          detail: String(versionNumber),
          to: 'members',
        },
      };
    },
  ),
};
