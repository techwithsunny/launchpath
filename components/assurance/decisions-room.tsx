import { ActionForm } from './action-form';
import {
  dayOf,
  Facts,
  Field,
  OwnerSelect,
  Pair,
  RecordCard,
  RequirementTicks,
  Reveal,
  Section,
  Select,
  TextArea,
  type RoomProps,
} from './parts';

function ProposeForm({
  records,
  place,
  replaces,
}: Pick<RoomProps, 'records' | 'place'> &
  Readonly<{ replaces?: Readonly<{ id: string; key: string }> }>) {
  return (
    <ActionForm
      hidden={{ replacesDecisionId: replaces?.id ?? '' }}
      intent="decision.propose"
      place={place}
      primary={!replaces}
      submit={replaces ? `Replace ${replaces.key}` : 'Propose decision'}
    >
      <Pair>
        <Field hint="Such as DEC-01" label="Key" name="key" />
        <Field label="Title" name="title" />
      </Pair>
      <TextArea label="Why it has to be decided" name="rationale" />
      <TextArea
        hint="One per line, at least two"
        label="Options"
        name="options"
        rows={3}
      />
      <Pair>
        <OwnerSelect records={records} />
        <Field label="Decide by" name="dueDate" type="date" />
      </Pair>
      <RequirementTicks records={records} />
    </ActionForm>
  );
}

export function DecisionsRoom(props: RoomProps) {
  const { records, place, canEdit, canApprove } = props;
  const requirementKey = (id: string) =>
    records.requirements.find((row) => row.id === id)?.key ?? '';
  return (
    <>
      <Section
        intro="An approved decision is never edited. Replace it, and both stay on the record."
        title="Decisions"
      >
        {records.decisions.length === 0 ? <p>No decision yet.</p> : null}
        {records.decisions.map((row) => {
          const open = ['proposed', 'needs-information'].includes(row.status);
          const step = { decisionId: row.id, expectedVersion: row.version };
          return (
            <RecordCard
              coordinate={row.key}
              key={row.id}
              status={row.status}
              title={row.title}
            >
              <Facts
                rows={[
                  ['Why', row.rationale],
                  ['Options', row.options.map(({ label }) => label).join(', ')],
                  ['Chosen', row.selectedOption],
                  ['Owner', row.ownerName],
                  ['Decide by', row.dueDate],
                  [
                    'Requirements',
                    row.requirementIds.map(requirementKey).join(', '),
                  ],
                  ['Waiting for', row.openQuestion],
                  ...row.approvals.map(
                    (event) =>
                      [
                        `${event.outcome} ${dayOf(event.occurredAt)}`,
                        `${event.actorName}: ${event.statement}`,
                      ] as const,
                  ),
                ]}
              />
              {open && canApprove ? (
                <Reveal summary="Approve or reject">
                  <ActionForm
                    hidden={step}
                    intent="decision.resolve"
                    place={place}
                    submit="Record decision"
                  >
                    <Pair>
                      <Select
                        label="Outcome"
                        name="outcome"
                        options={[
                          ['approved', 'Approve'],
                          ['rejected', 'Reject'],
                        ]}
                      />
                      <Select
                        empty="None"
                        hint="Needed to approve"
                        label="Option"
                        name="optionId"
                        options={row.options.map(({ id, label }) => [
                          id,
                          label,
                        ])}
                        required={false}
                      />
                    </Pair>
                    <TextArea label="Your statement" name="statement" />
                  </ActionForm>
                </Reveal>
              ) : null}
              {row.status === 'proposed' && canEdit ? (
                <Reveal summary="Ask a question">
                  <ActionForm
                    hidden={step}
                    intent="decision.needs-information"
                    place={place}
                    submit="Ask"
                  >
                    <TextArea
                      label="What do you need to know?"
                      name="statement"
                    />
                  </ActionForm>
                </Reveal>
              ) : null}
              {['approved', 'rejected'].includes(row.status) && canApprove ? (
                <Reveal summary="Replace this decision">
                  <ProposeForm place={place} records={records} replaces={row} />
                </Reveal>
              ) : null}
            </RecordCard>
          );
        })}
      </Section>
      {canEdit ? (
        <Section
          intro="Write down the choice, the options, and who owns it."
          title="Propose a decision"
        >
          <ProposeForm place={place} records={records} />
        </Section>
      ) : null}
    </>
  );
}
