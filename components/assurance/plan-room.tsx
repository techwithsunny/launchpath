import { deriveDeliveryPlan } from '@/domain/delivery-plan';
import type { AssuranceRecords } from '@/db/assurance/records';

import { ActionForm } from './action-form';
import {
  dayOf,
  Facts,
  Field,
  OwnerSelect,
  Pair,
  RecordCard,
  Reveal,
  Section,
  Select,
  TextArea,
  Ticks,
  words,
  type RoomProps,
} from './parts';

type FormProps<Row> = Pick<RoomProps, 'records' | 'place'> &
  Readonly<{ row?: Row }>;

function MilestoneForm({
  records,
  place,
  row,
}: FormProps<AssuranceRecords['milestones'][number]>) {
  return (
    <ActionForm
      hidden={{
        milestoneId: row?.id ?? '',
        expectedVersion: row?.version ?? 0,
      }}
      intent="milestone.save"
      place={place}
      submit={row ? 'Save milestone' : 'Add milestone'}
    >
      <Pair>
        <Field label="Name" name="name" value={row?.name ?? null} />
        <OwnerSelect
          records={records}
          required={false}
          value={row?.ownerId ?? null}
        />
      </Pair>
      <Pair>
        <Field
          label="Target date"
          name="targetDate"
          type="date"
          value={row?.targetDate ?? null}
        />
        <Field
          label="Forecast date"
          name="forecastDate"
          required={false}
          type="date"
          value={row?.forecastDate ?? null}
        />
      </Pair>
      <Field
        label="Finished on"
        name="actualDate"
        required={false}
        type="date"
        value={row?.actualDate ?? null}
      />
      <Ticks
        legend="Has to wait for"
        name="dependencyIds"
        none="There is no other milestone."
        options={records.milestones
          .filter(({ id }) => id !== row?.id)
          .map(({ id, name }) => [id, name])}
        value={row?.dependencyIds ?? []}
      />
    </ActionForm>
  );
}

function TaskForm({
  records,
  place,
  row,
}: FormProps<AssuranceRecords['tasks'][number]>) {
  return (
    <ActionForm
      hidden={{ taskId: row?.id ?? '', expectedVersion: row?.version ?? 0 }}
      intent="task.save"
      place={place}
      submit={row ? 'Save task' : 'Add task'}
    >
      <Pair>
        <Field label="Title" name="title" value={row?.title ?? null} />
        <Select
          label="Kind"
          name="kind"
          options={[
            ['delivery', 'Delivery work'],
            ['customer-action', 'Customer action'],
            ['decision', 'Decision'],
          ]}
          value={row?.kind ?? null}
        />
      </Pair>
      <Pair>
        <Select
          label="Status"
          name="status"
          options={[
            ['to-do', 'To do'],
            ['in-progress', 'In progress'],
            ['blocked', 'Blocked'],
            ['done', 'Done'],
          ]}
          value={row?.status ?? null}
        />
        <Field
          label="Due"
          name="dueDate"
          required={false}
          type="date"
          value={row?.dueDate ?? null}
        />
      </Pair>
      <OwnerSelect
        records={records}
        required={false}
        value={row?.ownerId ?? null}
      />
      <label className="assurance-tick">
        <input
          defaultChecked={row?.isBlocker ?? false}
          name="isBlocker"
          type="checkbox"
        />
        <span>This holds up go-live</span>
      </label>
      <Ticks
        legend="Has to wait for"
        name="dependencyIds"
        none="There is no other task."
        options={records.tasks
          .filter(({ id }) => id !== row?.id)
          .map(({ id, title }) => [id, title])}
        value={row?.dependencyIds ?? []}
      />
    </ActionForm>
  );
}

function RiskForm({
  records,
  place,
  row,
}: FormProps<AssuranceRecords['risks'][number]>) {
  return (
    <ActionForm
      hidden={{ riskId: row?.id ?? '', expectedVersion: row?.version ?? 0 }}
      intent="risk.save"
      place={place}
      submit={row ? 'Save risk' : 'Add risk'}
    >
      <Pair>
        <Field label="Title" name="title" value={row?.title ?? null} />
        <Select
          label="Status"
          name="status"
          options={[
            ['open', 'Open'],
            ['mitigating', 'Being reduced'],
            ['accepted', 'Accepted'],
            ['closed', 'Closed'],
          ]}
          value={row?.status ?? null}
        />
      </Pair>
      <Pair>
        <Field
          hint="1 is unlikely, 5 is almost certain"
          label="Likelihood"
          max={5}
          min={1}
          name="probability"
          type="number"
          value={row?.probability ?? null}
        />
        <Select
          label="Impact"
          name="impact"
          options={[
            ['low', 'Low'],
            ['medium', 'Medium'],
            ['high', 'High'],
            ['critical', 'Critical'],
          ]}
          value={row?.impact ?? null}
        />
      </Pair>
      <Pair>
        <OwnerSelect records={records} value={row?.ownerId ?? null} />
        <Field
          label="Review on"
          name="reviewDate"
          type="date"
          value={row?.reviewDate ?? null}
        />
      </Pair>
      <TextArea
        label="Early sign"
        name="trigger"
        required={false}
        value={row?.trigger ?? null}
      />
      <Pair>
        <TextArea
          label="What reduces it"
          name="mitigation"
          required={false}
          value={row?.mitigation ?? null}
        />
        <TextArea
          label="Plan if it happens"
          name="contingency"
          required={false}
          value={row?.contingency ?? null}
        />
      </Pair>
    </ActionForm>
  );
}

export function PlanRoom({ records, place, canEdit, now }: RoomProps) {
  const plan = deriveDeliveryPlan({ ...records, asOf: dayOf(now) });
  if (!plan.ok) throw new Error(plan.error.message);
  const statusOf = new Map(
    plan.value.milestones.map((row) => [row.id, row.derivedStatus]),
  );
  const exposureOf = new Map(
    plan.value.risks.map((row) => [row.id, row.exposure]),
  );
  const nameOf = new Map<string, string>([
    ...records.milestones.map(({ id, name }) => [id, name] as const),
    ...records.tasks.map(({ id, title }) => [id, title] as const),
  ]);
  const waitsFor = (ids: readonly string[]) =>
    ids.map((id) => nameOf.get(id) ?? '').join(', ');
  return (
    <>
      <Section
        intro="Status is worked out from the dates and from what each milestone waits for."
        title="Milestones"
      >
        {records.milestones.length === 0 ? <p>No milestone yet.</p> : null}
        {records.milestones.map((row) => (
          <RecordCard
            coordinate={`Target ${row.targetDate}`}
            key={row.id}
            status={statusOf.get(row.id) ?? row.status}
            title={row.name}
          >
            <Facts
              rows={[
                ['Owner', row.ownerName ?? 'Nobody yet'],
                ['Forecast', row.forecastDate],
                ['Finished', row.actualDate],
                ['Waits for', waitsFor(row.dependencyIds)],
              ]}
            />
            {canEdit ? (
              <Reveal summary="Edit milestone">
                <MilestoneForm place={place} records={records} row={row} />
              </Reveal>
            ) : null}
          </RecordCard>
        ))}
        {canEdit ? (
          <Reveal summary="Add a milestone">
            <MilestoneForm place={place} records={records} />
          </Reveal>
        ) : null}
      </Section>
      <Section
        intro="A customer action past its date counts against readiness."
        title="Tasks"
      >
        {records.tasks.length === 0 ? <p>No task yet.</p> : null}
        {records.tasks.map((row) => (
          <RecordCard
            coordinate={`${words(row.kind)}${row.isBlocker ? ', holds up go-live' : ''}`}
            key={row.id}
            status={row.status}
            title={row.title}
          >
            <Facts
              rows={[
                ['Owner', row.ownerName ?? 'Nobody yet'],
                ['Due', row.dueDate],
                ['Waits for', waitsFor(row.dependencyIds)],
              ]}
            />
            {canEdit ? (
              <Reveal summary="Edit task">
                <TaskForm place={place} records={records} row={row} />
              </Reveal>
            ) : null}
          </RecordCard>
        ))}
        {canEdit ? (
          <Reveal summary="Add a task">
            <TaskForm place={place} records={records} />
          </Reveal>
        ) : null}
      </Section>
      <Section
        intro="A critical risk with no owner or no way to reduce it stops go-live."
        title="Risks"
      >
        {records.risks.length === 0 ? <p>No risk yet.</p> : null}
        {records.risks.map((row) => (
          <RecordCard
            coordinate={`${row.impact} impact, exposure ${exposureOf.get(row.id)} of 20`}
            key={row.id}
            status={row.status}
            title={row.title}
          >
            <Facts
              rows={[
                ['Owner', row.ownerName ?? 'Nobody yet'],
                ['Early sign', row.trigger],
                ['What reduces it', row.mitigation],
                ['If it happens', row.contingency],
                ['Review on', row.reviewDate],
              ]}
            />
            {canEdit ? (
              <Reveal summary="Edit risk">
                <RiskForm place={place} records={records} row={row} />
              </Reveal>
            ) : null}
          </RecordCard>
        ))}
        {canEdit ? (
          <Reveal summary="Add a risk">
            <RiskForm place={place} records={records} />
          </Reveal>
        ) : null}
      </Section>
    </>
  );
}
