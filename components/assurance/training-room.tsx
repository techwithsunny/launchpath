import { adoptionLocked } from '@/db/assurance/commands/training';
import type { AssuranceRecords } from '@/db/assurance/records';
import { TRAINING_COMPLETION_TARGET_PERCENT } from '@/domain/readiness-evidence';
import { adoptionTrend, summarizeTraining } from '@/domain/training-adoption';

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
  Ticks,
  type RoomProps,
} from './parts';

function SessionForm({
  records,
  place,
  row,
}: Pick<RoomProps, 'records' | 'place'> &
  Readonly<{ row?: AssuranceRecords['trainingSessions'][number] }>) {
  return (
    <ActionForm
      hidden={{ sessionId: row?.id ?? '', expectedVersion: row?.version ?? 0 }}
      intent="training.session.save"
      place={place}
      submit={row ? 'Save session' : 'Add session'}
    >
      <Pair>
        <Select
          empty="Choose a group"
          label="Group"
          name="cohortId"
          options={records.cohorts.map(({ id, name }) => [id, name])}
          value={row?.cohortId ?? null}
        />
        <Field
          label="Date"
          name="scheduledDate"
          type="date"
          value={row?.scheduledDate ?? null}
        />
      </Pair>
      <Pair>
        <Field
          label="Run by"
          name="facilitator"
          value={row?.facilitator ?? null}
        />
        <Field
          label="People invited"
          min={0}
          name="inviteCount"
          type="number"
          value={row?.inviteCount ?? 0}
        />
      </Pair>
      <Pair>
        <Field
          label="People who came"
          min={0}
          name="attendanceCount"
          type="number"
          value={row?.attendanceCount ?? 0}
        />
        <Field
          label="People who finished"
          min={0}
          name="completionCount"
          type="number"
          value={row?.completionCount ?? 0}
        />
      </Pair>
      <Field
        hint="0 to 5"
        label="Average feedback"
        max={5}
        min={0}
        name="feedbackAverage"
        step={0.01}
        type="number"
        value={row?.feedbackAverage ?? 0}
      />
      <Ticks
        legend="Material used"
        name="assetIds"
        none="Add training material first."
        options={records.trainingAssets.map(({ id, title }) => [id, title])}
        value={row?.assetIds ?? []}
      />
    </ActionForm>
  );
}

export function TrainingRoom({ records, place, canEdit, now }: RoomProps) {
  const total = summarizeTraining(records.trainingSessions);
  const locked = adoptionLocked(records);
  return (
    <>
      <Section
        intro={`Readiness asks for ${TRAINING_COMPLETION_TARGET_PERCENT}% of the people invited to finish. So far ${total.completed} of ${total.invited} have.`}
        title="Training"
      >
        {records.trainingSessions.map((row) => (
          <RecordCard
            coordinate={row.scheduledDate}
            key={row.id}
            status={row.scheduledDate > dayOf(now) ? 'planned' : 'held'}
            title={
              records.cohorts.find(({ id }) => id === row.cohortId)?.name ??
              'Training session'
            }
          >
            <Facts
              rows={[
                ['Run by', row.facilitator],
                ['Invited', row.inviteCount],
                ['Came', row.attendanceCount],
                ['Finished', row.completionCount],
                ['Feedback', `${row.feedbackAverage} of 5`],
                [
                  'Material',
                  row.assetIds
                    .map(
                      (id) =>
                        records.trainingAssets.find((asset) => asset.id === id)
                          ?.title ?? '',
                    )
                    .join(', '),
                ],
              ]}
            />
            {canEdit ? (
              <Reveal summary="Edit session">
                <SessionForm place={place} records={records} row={row} />
              </Reveal>
            ) : null}
          </RecordCard>
        ))}
        {canEdit ? (
          <>
            {records.cohorts.length > 0 ? (
              <Reveal summary="Add a session">
                <SessionForm place={place} records={records} />
              </Reveal>
            ) : (
              <p>Add a group before planning a session.</p>
            )}
            <Reveal summary="Add a group">
              <ActionForm
                intent="training.cohort.add"
                place={place}
                submit="Add group"
              >
                <Field label="Name" name="name" />
                <TextArea label="Who is in it" name="audience" />
              </ActionForm>
            </Reveal>
            <Reveal summary="Add training material">
              <ActionForm
                intent="training.asset.add"
                place={place}
                submit="Add material"
              >
                <Pair>
                  <Field label="Title" name="title" />
                  <Field
                    hint="Such as video or guide"
                    label="Format"
                    name="format"
                  />
                </Pair>
                <Pair>
                  <Field label="For" name="audience" />
                  <Field label="Owner" name="owner" />
                </Pair>
                <RequirementTicks records={records} />
              </ActionForm>
            </Reveal>
          </>
        ) : null}
        {records.trainingAssets.length > 0 ? (
          <Facts
            rows={records.trainingAssets.map((row) => [
              row.title,
              `${row.format} for ${row.audience}, owned by ${row.owner}`,
            ])}
          />
        ) : null}
      </Section>
      <Section
        intro="Say how success is measured before go-live. The measures lock when the project goes live; readings stay open."
        title="Adoption"
      >
        {records.metrics.length === 0 ? <p>No measure yet.</p> : null}
        {records.metrics.map((row) => {
          const trend = adoptionTrend(row);
          const measured = trend.measurements.length > 0;
          return (
            <RecordCard
              coordinate={`${row.cadence}, in ${row.unit}`}
              key={row.id}
              status={
                measured
                  ? trend.targetMet
                    ? 'target met'
                    : 'target not met'
                  : 'not measured'
              }
              title={row.name}
            >
              <Facts
                rows={[
                  ['Start', row.baseline],
                  ['Target', row.target],
                  ['Latest', measured ? trend.current : null],
                  ['Change', measured ? trend.change : null],
                  ['Source', row.source],
                  ['Owner', row.owner],
                  ['Bear in mind', row.caveat],
                  ...trend.measurements.map(
                    ({ measuredAt, value }) => [measuredAt, value] as const,
                  ),
                ]}
              />
              {canEdit ? (
                <Reveal summary="Add a reading">
                  <ActionForm
                    hidden={{ metricId: row.id }}
                    intent="adoption.measure"
                    place={place}
                    submit="Add reading"
                  >
                    <Pair>
                      <Field label="Date" name="measuredAt" type="date" />
                      <Field label="Value" min={0} name="value" type="number" />
                    </Pair>
                  </ActionForm>
                </Reveal>
              ) : null}
            </RecordCard>
          );
        })}
        {canEdit && !locked ? (
          <Reveal summary="Add a measure">
            <ActionForm
              intent="adoption.metric.define"
              place={place}
              submit="Add measure"
            >
              <Pair>
                <Field label="Name" name="name" />
                <Field label="Owner" name="owner" />
              </Pair>
              <TextArea label="Where the number comes from" name="source" />
              <Pair>
                <Field label="Unit" name="unit" />
                <Field hint="Such as weekly" label="How often" name="cadence" />
              </Pair>
              <Pair>
                <Field label="Start" min={0} name="baseline" type="number" />
                <Field label="Target" min={0} name="target" type="number" />
              </Pair>
              <Select
                label="Better means"
                name="direction"
                options={[
                  ['increase', 'Higher'],
                  ['decrease', 'Lower'],
                ]}
              />
              <TextArea label="What the number does not show" name="caveat" />
            </ActionForm>
          </Reveal>
        ) : null}
      </Section>
    </>
  );
}
