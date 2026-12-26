import Link from 'next/link';

import {
  acceptedKnownIssues,
  knownIssuesDigest,
  signOffScopes,
} from '@/db/assurance/commands/go-live';
import { currentReadiness } from '@/db/assurance/readiness';
import { readinessFacts } from '@/db/assurance/records';
import { allowedStatementKinds } from '@/domain/readiness-evidence';
import { PROJECT_PHASES } from '@/domain/states';

import { ActionForm } from './action-form';
import {
  dayOf,
  Facts,
  Field,
  Pair,
  RecordCard,
  Reveal,
  Section,
  Select,
  Status,
  TextArea,
  Ticks,
  words,
  type RoomProps,
} from './parts';

const dimensionNames = {
  'discovery-scope': 'Discovery and scope',
  'configuration-decisions': 'Configuration and decisions',
  'data-migration': 'Data migration',
  integrations: 'Integrations',
  'uat-defects': 'Testing and defects',
  'training-adoption': 'Training and adoption',
  'delivery-governance': 'Delivery governance',
} as const;

function SignOffs({ records, place, canApprove, userId }: RoomProps) {
  const { signers } = records.signOffGate;
  const knownIssues = acceptedKnownIssues(records);
  return (
    <Section
      intro="Each named person signs for themselves. Publishing a new scope puts earlier signatures out of date."
      title="Sign-off"
    >
      {signers.length === 0 ? <p>Nobody is named to sign yet.</p> : null}
      {signers.map(({ requirement, event, current }) => (
        <RecordCard
          coordinate={requirement.scope.join(', ')}
          key={requirement.id}
          status={
            event === null
              ? 'waiting'
              : current
                ? 'signed'
                : event.outcome === 'rejected'
                  ? 'rejected'
                  : 'out of date'
          }
          title={`${requirement.memberName}, ${requirement.role}`}
        >
          <Facts
            rows={records.signOffEvents
              .filter(({ requirementId }) => requirementId === requirement.id)
              .map((row) => [
                `${row.outcome} ${dayOf(row.occurredAt)}`,
                `${row.statement} (scope version ${row.scopeVersion})`,
              ])}
          />
          {requirement.userId === userId ? (
            <Reveal summary="Sign or refuse">
              <ActionForm
                hidden={{
                  requirementId: requirement.id,
                  policyId: records.signOffPolicy?.id ?? '',
                  scopeVersion: records.publishedScope?.versionNumber ?? 0,
                  knownIssues: knownIssuesDigest(records),
                }}
                intent="signoff.record"
                place={place}
                primary
                submit="Record my answer"
              >
                {knownIssues.length > 0 ? (
                  <div>
                    <p>Signing accepts these known issues:</p>
                    <ul>
                      {knownIssues.map((issue) => (
                        <li key={issue.id}>
                          {issue.severity} {issue.title}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <Select
                  label="Your answer"
                  name="outcome"
                  options={[
                    ['signed', 'I sign'],
                    ['rejected', 'I refuse'],
                  ]}
                />
                <TextArea label="Your statement" name="statement" />
              </ActionForm>
            </Reveal>
          ) : null}
          {canApprove ? (
            <Reveal summary="Remove this signer">
              <ActionForm
                hidden={{ requirementId: requirement.id }}
                intent="signer.remove"
                place={place}
                submit="Remove signer"
              >
                <p>What they already signed stays on the record.</p>
              </ActionForm>
            </Reveal>
          ) : null}
        </RecordCard>
      ))}
      {canApprove ? (
        records.publishedScope ? (
          <Reveal summary="Name a signer">
            <ActionForm intent="signer.add" place={place} submit="Name signer">
              <Pair>
                <Select
                  empty="Choose a member"
                  label="Person"
                  name="userId"
                  options={records.members
                    .filter(({ status }) => status === 'active')
                    .map((row) => [row.userId, row.name])}
                />
                <Field
                  hint="Such as operations lead"
                  label="Signs as"
                  name="role"
                />
              </Pair>
              <Ticks
                legend="Signs for"
                name="scope"
                none=""
                options={signOffScopes.map((scope) => [scope, scope])}
              />
            </ActionForm>
          </Reveal>
        ) : (
          <p>Publish the scope before naming signers.</p>
        )
      ) : null}
    </Section>
  );
}

function Readiness(props: RoomProps) {
  const { records, place, canEdit, canApprove, now } = props;
  const readiness = currentReadiness(records, { id: 'live-view', now });
  const shown = readiness.live;
  const facts = readinessFacts(records, dayOf(now));
  return (
    <Section
      intro="Worked out from the project records. A person can only speak for the few checks that have no record behind them."
      title="Readiness"
    >
      <div className="assurance-score">
        <strong>{shown.finalScore}</strong>
        <span>out of 100</span>
        <Status value={shown.label} />
      </div>
      {readiness.isCurrent ? null : (
        <p className="workflow-message workflow-message--error">
          {readiness.stored
            ? `The records changed after the last saved result (${readiness.stored.finalScore}). Save a new one before deciding.`
            : 'No result is saved yet. Save one before deciding.'}
        </p>
      )}
      {shown.activeCaps.length > 0 ? (
        <div>
          <h3>Holding it back</h3>
          <p>The checks alone score {shown.rawWeightedScore}.</p>
          <ul>
            {shown.activeCaps.map((gate) => (
              <li key={gate.id}>
                {words(gate.id)}
                {gate.scoreCap === undefined
                  ? ''
                  : `, which caps the score at ${gate.scoreCap}`}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {canEdit && !readiness.isCurrent ? (
        <ActionForm
          intent="readiness.calculate"
          place={place}
          primary
          submit="Save this result"
        />
      ) : null}
      {shown.dimensions.map((dimension) => {
        const excluded = dimension.checks
          .filter(({ state }) => state === 'not-applicable')
          .reduce((total, { points }) => total + points, 0);
        return (
          <section className="assurance-checks" key={dimension.id}>
            <h3>
              {dimensionNames[dimension.id]}{' '}
              <small>
                {dimension.availablePoints === 0
                  ? 'adds no points, because every check is ruled out'
                  : `${dimension.earnedPoints} of ${dimension.availablePoints} points${dimension.blockedPoints > 0 ? `, ${dimension.blockedPoints} blocked` : ''}${excluded > 0 ? `, ${excluded} ruled out` : ''}`}
              </small>
            </h3>
            <ul>
              {dimension.checks.map((check) => {
                const statement = records.statements.find(
                  ({ checkId, kind }) =>
                    checkId === check.checkId && kind !== 'withdrawn',
                );
                const kinds = allowedStatementKinds(facts, check.checkId);
                const options = [
                  ...(kinds.includes('attested')
                    ? [['attested', 'This is done'] as const]
                    : []),
                  ...(kinds.includes('not-applicable')
                    ? [['not-applicable', 'It does not apply'] as const]
                    : []),
                  ...(statement
                    ? [['withdrawn', 'Withdraw what was said'] as const]
                    : []),
                ];
                return (
                  <li key={check.checkId}>
                    <div className="assurance-record__title">
                      <span>{check.label}</span>
                      <Status value={check.state} />
                    </div>
                    <p>{check.evidence}</p>
                    {canApprove && options.length > 0 ? (
                      <Reveal
                        summary={`Make a statement about ${check.label.toLowerCase()}`}
                      >
                        <ActionForm
                          hidden={{
                            checkId: check.checkId,
                            expectedSequence:
                              records.statements.find(
                                ({ checkId }) => checkId === check.checkId,
                              )?.sequence ?? 0,
                          }}
                          intent="readiness.state"
                          place={place}
                          submit="Record statement"
                        >
                          <Select
                            label="Statement"
                            name="kind"
                            options={options}
                          />
                          <TextArea label="How you know" name="statement" />
                        </ActionForm>
                      </Reveal>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </Section>
  );
}

function Decision({ records, place, canApprove, now }: RoomProps) {
  const readiness = currentReadiness(records, { id: 'live-view', now });
  const latest = records.goLiveRecords.at(-1);
  const unused =
    latest !== undefined &&
    latest.decision !== 'deferred' &&
    latest.actualGoLiveAt === null;
  const usable =
    unused &&
    readiness.isCurrent &&
    readiness.stored?.id === latest.readinessCalculationId;
  return (
    <Section
      intro="Approval needs a saved, current result and every signature."
      title="Go-live"
    >
      {records.goLiveRecords.length === 0 ? <p>No decision yet.</p> : null}
      {records.goLiveRecords.map((row) => (
        <RecordCard
          coordinate={`Decided ${dayOf(row.decidedAt)}`}
          key={row.id}
          status={row.decision}
          title={`Recommendation: ${words(row.recommendation)}`}
        >
          <Facts
            rows={[
              ['Statement', row.decisionStatement],
              ['Conditions', (row.conditions as readonly string[]).join('; ')],
              ['Way back', row.rollbackReference],
              [
                'Went live',
                row.actualGoLiveAt ? dayOf(row.actualGoLiveAt) : null,
              ],
            ]}
          />
        </RecordCard>
      ))}
      {unused && !usable ? (
        <p className="workflow-message workflow-message--error">
          The records changed after this approval, so it no longer counts. Save
          a new result and decide again.
        </p>
      ) : null}
      {canApprove && readiness.isCurrent && readiness.stored ? (
        <Reveal summary="Record a decision">
          <ActionForm
            hidden={{ calculationId: readiness.stored.id }}
            intent="golive.decide"
            place={place}
            primary
            submit="Record decision"
          >
            <Select
              label="Decision"
              name="decision"
              options={[
                ['deferred', 'Wait'],
                ['approved', 'Approve go-live'],
              ]}
            />
            <TextArea
              hint="One per line. Needed when the result is ready with conditions"
              label="Conditions"
              name="conditions"
              required={false}
            />
            <TextArea label="Your statement" name="statement" />
            <TextArea label="How to go back" name="rollbackReference" />
          </ActionForm>
        </Reveal>
      ) : null}
      {canApprove && usable && records.project.phase === 'ready-for-go-live' ? (
        <Reveal summary="Record that the project went live">
          <ActionForm
            hidden={{
              goLiveRecordId: latest.id,
              expectedVersion: records.project.version,
            }}
            intent="golive.go"
            place={place}
            submit="Mark as live"
          >
            <Field label="Date it went live" name="actualDate" type="date" />
          </ActionForm>
        </Reveal>
      ) : null}
    </Section>
  );
}

function Phase({ records, place, canApprove }: RoomProps) {
  const at = PROJECT_PHASES.indexOf(records.project.phase);
  const next = PROJECT_PHASES[at + 1];
  const options = [
    ...(next && next !== 'live'
      ? [[next, `Forward to ${words(next)}`] as const]
      : []),
    ...PROJECT_PHASES.slice(0, at)
      .reverse()
      .map((phase) => [phase, `Back to ${words(phase)}`] as const),
  ];
  return (
    <Section
      intro="A project moves forward one phase at a time. Moving back needs a reason."
      title="Phase"
    >
      <p>
        Now in <Status value={records.project.phase} />
      </p>
      {canApprove && options.length > 0 ? (
        <ActionForm
          hidden={{ expectedVersion: records.project.version }}
          intent="phase.move"
          place={place}
          submit="Move project"
        >
          <Pair>
            <Select label="Move" name="to" options={options} />
            <Field
              hint="Needed to move back"
              label="Reason"
              name="reason"
              required={false}
            />
          </Pair>
        </ActionForm>
      ) : null}
    </Section>
  );
}

function Handovers({ records, place, canApprove }: RoomProps) {
  const base = `/workspaces/${place.workspaceSlug}/projects/${place.projectSlug}/handover`;
  return (
    <Section
      intro="Each version is a fixed copy of the records on the day it was issued."
      title="Handover"
    >
      {records.handovers.length === 0 ? <p>No version issued yet.</p> : null}
      <ul className="assurance-list">
        {records.handovers.map((row) => (
          <li key={row.id}>
            <Link href={`${base}/${row.versionNumber}`}>
              Version {row.versionNumber}
            </Link>{' '}
            issued {dayOf(row.issuedAt)}
          </li>
        ))}
      </ul>
      {canApprove ? (
        <ActionForm
          intent="handover.issue"
          place={place}
          submit="Issue a new version"
        />
      ) : null}
    </Section>
  );
}

export function GoLiveRoom(props: RoomProps) {
  return (
    <>
      <Readiness {...props} />
      <SignOffs {...props} />
      <Phase {...props} />
      <Decision {...props} />
      <Handovers {...props} />
    </>
  );
}
