import type { AssuranceRecords } from '@/db/assurance/records';

import { ActionForm } from './action-form';
import {
  dayOf,
  Facts,
  Field,
  Pair,
  RecordCard,
  RequirementTicks,
  Reveal,
  Section,
  Select,
  TextArea,
  words,
  type RoomProps,
} from './parts';

type Case = AssuranceRecords['cases'][number];
type Defect = AssuranceRecords['defects'][number];

function CaseForm({
  records,
  place,
  canApprove,
  row,
  replaces = false,
}: Pick<RoomProps, 'records' | 'place' | 'canApprove'> &
  Readonly<{ row?: Case; replaces?: boolean }>) {
  const editing = row !== undefined && !replaces;
  return (
    <ActionForm
      hidden={{
        caseId: editing ? row.id : '',
        expectedVersion: row?.version ?? 0,
        replacesCaseId: replaces && row ? row.id : '',
      }}
      intent="uat.case.save"
      place={place}
      primary={row === undefined}
      submit={editing ? 'Save case' : replaces ? 'Replace case' : 'Add case'}
    >
      <Field label="Title" name="title" value={row?.title ?? null} />
      <TextArea
        label="What it proves"
        name="objective"
        value={row?.objective ?? null}
      />
      <Pair>
        <TextArea
          label="Before you start"
          name="preconditions"
          required={false}
          value={row?.preconditions ?? null}
        />
        <TextArea
          hint="Fictional only"
          label="Test data"
          name="testData"
          value={row?.testData ?? null}
        />
      </Pair>
      <TextArea
        hint="One per line"
        label="Steps"
        name="steps"
        rows={4}
        value={row?.steps.join('\n') ?? null}
      />
      <TextArea
        label="Expected result"
        name="expected"
        value={row?.expected ?? null}
      />
      <Pair>
        <Select
          label="Priority"
          name="priority"
          options={[
            ['critical', 'Critical'],
            ['high', 'High'],
            ['medium', 'Medium'],
            ['low', 'Low'],
          ]}
          value={row?.priority ?? 'medium'}
        />
        <Field label="Owner" name="owner" value={row?.owner ?? null} />
      </Pair>
      <Field
        label="Proof to keep"
        name="evidenceRequirement"
        value={row?.evidenceRequirement ?? null}
      />
      <RequirementTicks
        records={records}
        {...(row ? { value: row.requirementIds } : {})}
      />
      {canApprove ? (
        <Field
          hint="Only if no requirement fits"
          label="Reason it has no requirement"
          name="exceptionReason"
          required={false}
          value={row?.coverageException?.reason ?? null}
        />
      ) : null}
    </ActionForm>
  );
}

function CaseCard({ row, ...props }: RoomProps & Readonly<{ row: Case }>) {
  const { records, place, canEdit } = props;
  const locked = row.results.length > 0;
  return (
    <RecordCard
      coordinate={`${words(row.priority)} priority, version ${row.version}`}
      status={row.retiredAt ? 'retired' : row.outcome}
      title={row.title}
    >
      <Facts
        rows={[
          ['Proves', row.objective],
          ['Before you start', row.preconditions],
          ['Test data', row.testData],
          [
            'Steps',
            <ol key="steps">
              {row.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>,
          ],
          ['Expected', row.expected],
          ['Proof to keep', row.evidenceRequirement],
          ['Owner', row.owner],
          [
            'Covers',
            row.requirementIds.length > 0
              ? row.requirementIds
                  .map(
                    (id) => records.requirements.find((r) => r.id === id)?.key,
                  )
                  .join(', ')
              : `No requirement: ${row.coverageException?.reason ?? ''}`,
          ],
          [
            'Results',
            locked ? (
              <ol key="results">
                {row.results.map((result) => (
                  <li key={result.id}>
                    {dayOf(result.recordedAt)}: {result.outcome}
                    {result.note ? `. ${result.note}` : ''}
                    {result.actorName ? ` (${result.actorName})` : ''}
                  </li>
                ))}
              </ol>
            ) : (
              'Not run yet'
            ),
          ],
        ]}
      />
      {canEdit && !row.retiredAt ? (
        <>
          <Reveal summary="Record a result">
            <ActionForm
              hidden={{
                caseId: row.id,
                expectedVersion: row.version,
                priorResultId: row.latest?.id ?? '',
              }}
              intent="uat.result.record"
              place={place}
              submit="Record result"
            >
              <Select
                label="Outcome"
                name="outcome"
                options={[
                  ['passed', 'Passed'],
                  ['failed', 'Failed'],
                  ['blocked', 'Blocked'],
                  ['skipped', 'Skipped'],
                ]}
              />
              <TextArea
                hint="Needed unless it passed"
                label="What happened"
                name="note"
                required={false}
              />
            </ActionForm>
          </Reveal>
          <Reveal summary={locked ? 'Replace this case' : 'Edit this case'}>
            <CaseForm {...props} replaces={locked} row={row} />
          </Reveal>
          <Reveal summary="Retire this case">
            <ActionForm
              hidden={{ caseId: row.id, expectedVersion: row.version }}
              intent="uat.case.retire"
              place={place}
              submit="Retire case"
            >
              <p>Its results stay on the record, and it stops counting.</p>
            </ActionForm>
          </Reveal>
        </>
      ) : null}
    </RecordCard>
  );
}

function DefectCard({
  row,
  place,
  canEdit,
  canApprove,
}: RoomProps & Readonly<{ row: Defect }>) {
  const hidden = { defectId: row.id, expectedVersion: row.version };
  const settled = ['closed', 'accepted-known-issue'].includes(row.state);
  const awaiting = row.state === 'fixed-awaiting-retest';
  const passed = row.retests.some(
    ({ outcome, fixCycle }) =>
      outcome === 'passed' && fixCycle === row.fixCycle,
  );
  return (
    <RecordCard
      coordinate={`${row.severity}, fix round ${row.fixCycle}`}
      status={row.state}
      title={row.title}
    >
      <Facts
        rows={[
          ['Where', row.environment],
          ['Expected', row.expectedBehaviour],
          ['Actual', row.actualBehaviour],
          ['Happens', row.reproducibility],
          ['Proof', row.evidence],
          ['Owner', row.owner],
          ['Fix planned for', row.fixTarget],
          [row.state === 'open' ? 'Last fix tried' : 'Fix', row.resolution],
          ...row.retests.map(
            (retest) =>
              [
                `Retest ${dayOf(retest.recordedAt)}`,
                `${retest.outcome}, round ${retest.fixCycle}: ${retest.evidence}`,
              ] as const,
          ),
          ...row.exceptions.map(
            (exception) =>
              [
                `Accepted ${dayOf(exception.approvedAt)}`,
                `${exception.actorName}: ${exception.reason}`,
              ] as const,
          ),
        ]}
      />
      {canEdit && row.state === 'open' ? (
        <Reveal summary="Record a fix">
          <ActionForm
            hidden={hidden}
            intent="defect.fix"
            place={place}
            submit="Record fix"
          >
            <TextArea label="What was changed" name="resolution" />
          </ActionForm>
        </Reveal>
      ) : null}
      {canEdit && awaiting ? (
        <Reveal summary="Record a retest">
          <ActionForm
            hidden={hidden}
            intent="defect.retest"
            place={place}
            submit="Record retest"
          >
            <Select
              label="Outcome"
              name="outcome"
              options={[
                ['passed', 'Passed'],
                ['failed', 'Failed'],
              ]}
            />
            <TextArea label="How it was tested" name="evidence" />
          </ActionForm>
        </Reveal>
      ) : null}
      {canEdit && awaiting && passed ? (
        <ActionForm
          hidden={hidden}
          intent="defect.close"
          place={place}
          submit="Close defect"
        />
      ) : null}
      {canApprove && !settled && row.severity !== 'S1' ? (
        <Reveal summary="Accept as a known issue">
          <ActionForm
            hidden={hidden}
            intent="defect.accept"
            place={place}
            submit="Accept known issue"
          >
            <TextArea label="Why it can stay" name="reason" />
          </ActionForm>
        </Reveal>
      ) : null}
      {canEdit && settled ? (
        <Reveal summary="Reopen">
          <ActionForm
            hidden={hidden}
            intent="defect.reopen"
            place={place}
            submit="Reopen defect"
          >
            <TextArea label="Why it is back" name="reason" />
          </ActionForm>
        </Reveal>
      ) : null}
    </RecordCard>
  );
}

export function TestingRoom(props: RoomProps) {
  const { records, place, canEdit } = props;
  const active = records.cases.filter(({ retiredAt }) => retiredAt === null);
  const uncovered = records.requirements.filter(
    ({ id }) => !active.some((row) => row.requirementIds.includes(id)),
  );
  const failures = records.cases.flatMap((row) =>
    row.results.flatMap((result, index) =>
      ['failed', 'blocked'].includes(result.outcome)
        ? [
            [
              result.id,
              `${row.title}, run ${index + 1}: ${result.outcome} ${dayOf(result.recordedAt)}`,
            ] as const,
          ]
        : [],
    ),
  );
  return (
    <>
      <Section
        intro="A case can be edited until it is run. After that, replace it, so every result keeps its meaning."
        title="Test cases"
      >
        {uncovered.length > 0 ? (
          <p className="workflow-message workflow-message--error">
            No active case covers {uncovered.map(({ key }) => key).join(', ')}.
          </p>
        ) : null}
        {records.cases.length === 0 ? <p>No test case yet.</p> : null}
        {records.cases.map((row) => (
          <CaseCard key={row.id} {...props} row={row} />
        ))}
        {canEdit ? (
          <Reveal summary="Add a test case">
            <CaseForm {...props} />
          </Reveal>
        ) : null}
      </Section>
      <Section
        intro="Closing a defect needs a written fix and a retest that passed after it. S1 defects cannot be waived."
        title="Defects"
      >
        {records.defects.length === 0 ? <p>No defect reported.</p> : null}
        {records.defects.map((row) => (
          <DefectCard key={row.id} {...props} row={row} />
        ))}
        {canEdit ? (
          <Reveal summary="Report a defect">
            <ActionForm
              intent="defect.report"
              place={place}
              primary
              submit="Report defect"
            >
              <Pair>
                <Field label="Title" name="title" />
                <Select
                  label="Severity"
                  name="severity"
                  options={[
                    ['S1', 'S1: stops go-live'],
                    ['S2', 'S2: serious'],
                    ['S3', 'S3: moderate'],
                    ['S4', 'S4: minor'],
                  ]}
                  value="S3"
                />
              </Pair>
              <Pair>
                <TextArea label="Expected" name="expectedBehaviour" />
                <TextArea label="Actual" name="actualBehaviour" />
              </Pair>
              <Pair>
                <Field label="Where it happens" name="environment" />
                <Select
                  label="How often"
                  name="reproducibility"
                  options={[
                    ['always', 'Every time'],
                    ['sometimes', 'Sometimes'],
                    ['once', 'Seen once'],
                  ]}
                />
              </Pair>
              <Pair>
                <Field label="Owner" name="owner" />
                <Field label="Fix planned for" name="fixTarget" />
              </Pair>
              <TextArea label="Proof" name="evidence" />
              <Select
                empty="Not from a test case"
                label="Found by"
                name="sourceResultId"
                options={failures}
                required={false}
              />
            </ActionForm>
          </Reveal>
        ) : null}
      </Section>
    </>
  );
}
