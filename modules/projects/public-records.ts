import type { ProjectSource } from './overview';

export type PublicRecordType = 'milestone' | 'risk' | 'task';

export type PublicProjectRecord = Readonly<{
  type: PublicRecordType;
  slug: string;
  title: string;
  description: string;
  status: string;
  facts: ReadonlyArray<Readonly<{ label: string; value: string }>>;
}>;

export type PublicEntityReference = Readonly<{
  label: string;
  typeLabel: string;
  href: string | null;
}>;

function publicSlug(value: string): string {
  const slug = value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  if (slug.length === 0) {
    throw new Error('A public record slug cannot be empty.');
  }

  return slug;
}

function namesById<Id extends string, Record extends Readonly<{ id: Id }>>(
  records: readonly Record[],
): Map<Id, Record> {
  return new Map(records.map((record) => [record.id, record]));
}

export function buildPublicProjectRecords(
  source: ProjectSource,
): readonly PublicProjectRecord[] {
  const people = namesById(source.stakeholders);
  const workstreams = namesById(source.workstreams);

  const personName = (id: string): string => {
    const person = people.get(id);
    if (person === undefined) {
      throw new Error(`Public record references missing stakeholder ${id}.`);
    }
    return person.name;
  };

  const workstreamName = (id: string): string => {
    const workstream = workstreams.get(id);
    if (workstream === undefined) {
      throw new Error(`Public record references missing workstream ${id}.`);
    }
    return workstream.name;
  };

  const tasks: PublicProjectRecord[] = source.tasks.map((task) => ({
    type: 'task',
    slug: publicSlug(task.title),
    title: task.title,
    description: task.isBlocker
      ? 'This task blocks a required next action in the implementation plan.'
      : 'A delivery record from the canonical fictional implementation plan.',
    status: task.status,
    facts: [
      { label: 'Owner', value: personName(task.ownerStakeholderId) },
      { label: 'Workstream', value: workstreamName(task.workstreamId) },
      { label: 'Due', value: task.dueDate ?? 'No due date' },
      { label: 'Record kind', value: task.kind },
    ],
  }));

  const milestones: PublicProjectRecord[] = source.milestones.map(
    (milestone) => ({
      type: 'milestone',
      slug: publicSlug(milestone.name),
      title: milestone.name,
      description:
        'A dated checkpoint from the canonical fictional implementation plan.',
      status: milestone.status,
      facts: [
        { label: 'Owner', value: personName(milestone.ownerStakeholderId) },
        { label: 'Target', value: milestone.targetDate },
        { label: 'Forecast', value: milestone.forecastDate ?? 'Not set' },
        { label: 'Actual', value: milestone.actualDate ?? 'Not recorded' },
      ],
    }),
  );

  const risks: PublicProjectRecord[] = source.risks.map((risk) => ({
    type: 'risk',
    slug: publicSlug(risk.title),
    title: risk.title,
    description: risk.mitigation,
    status: risk.status,
    facts: [
      { label: 'Owner', value: personName(risk.ownerStakeholderId) },
      { label: 'Impact', value: risk.impact },
      { label: 'Probability', value: `${risk.probability} of 5` },
      { label: 'Review', value: risk.reviewDate },
    ],
  }));

  const records = [...tasks, ...milestones, ...risks];
  const publicKeys = new Set<string>();

  for (const record of records) {
    const key = `${record.type}:${record.slug}`;
    if (publicKeys.has(key)) {
      throw new Error(`Duplicate public project record reference ${key}.`);
    }
    publicKeys.add(key);
  }

  return records;
}

export function findPublicProjectRecord(
  source: ProjectSource,
  type: string,
  slug: string,
): PublicProjectRecord | null {
  if (type !== 'task' && type !== 'milestone' && type !== 'risk') return null;
  return (
    buildPublicProjectRecords(source).find(
      (record) => record.type === type && record.slug === slug,
    ) ?? null
  );
}

export function resolvePublicEntityReference(
  source: ProjectSource,
  entityType: string,
  entityId: string,
): PublicEntityReference {
  if (
    entityType === 'implementation-project' &&
    entityId === source.project.id
  ) {
    return {
      label: `${source.customer.name} · ${source.project.name}`,
      typeLabel: 'Project',
      href: `/projects/${source.project.slug}`,
    };
  }

  const sourceByType = {
    milestone: source.milestones,
    risk: source.risks,
    task: source.tasks,
  } as const;

  if (
    entityType !== 'milestone' &&
    entityType !== 'risk' &&
    entityType !== 'task'
  ) {
    return { label: 'Unpublished record', typeLabel: 'Record', href: null };
  }

  const sourceRecord = sourceByType[entityType].find(
    (record) => record.id === entityId,
  );
  if (sourceRecord === undefined) {
    return { label: 'Unpublished record', typeLabel: 'Record', href: null };
  }

  const title =
    'title' in sourceRecord ? sourceRecord.title : sourceRecord.name;
  return {
    label: title,
    typeLabel:
      entityType === 'task'
        ? 'Task'
        : entityType === 'risk'
          ? 'Risk'
          : 'Milestone',
    href: `/projects/${source.project.slug}/records/${entityType}/${publicSlug(title)}`,
  };
}
