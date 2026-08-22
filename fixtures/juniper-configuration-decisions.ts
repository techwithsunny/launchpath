import { deterministicId } from '../domain/determinism';
import { juniperDiscoverySeed } from './juniper-discovery';
import { juniperMetricsSeed } from './juniper-metrics';

export const JUNIPER_DECISIONS_SEED_ID =
  'launchpath.public.juniper-metrics.configuration-decisions';
export const JUNIPER_DECISIONS_SEED_VERSION = 1;
export const JUNIPER_DECISIONS_SEED_CHECKSUM =
  'sha256:64c5fa7d8de818f77e939d22f92ad78a70c59a09aa6dc88caaf49e7028157fc8';

const owner = (name: string) => {
  const person = juniperMetricsSeed.stakeholders.find(
    (item) => item.name === name,
  );
  if (!person) throw new Error(`Missing ${name}.`);
  return person.id;
};

const requirement = (key: string) => {
  const record = juniperDiscoverySeed.requirements.find(
    (item) => item.key === key,
  );
  if (!record) throw new Error(`Missing ${key}.`);
  return record.id;
};

const decision = (
  key: string,
  title: string,
  status:
    'approved' | 'needs-information' | 'proposed' | 'rejected' | 'superseded',
  ownerName: string,
  dueDate: string,
  rationale: string,
  options: readonly Readonly<{
    label: string;
    description: string;
    selected?: boolean;
  }>[],
  requirementKeys: readonly string[],
  scopeKeys: readonly string[],
  approval?: Readonly<{
    approverName: string;
    statement: string;
    occurredAt: string;
  }>,
) => {
  const id = deterministicId<'configuration-decision'>(
    'configuration-decision',
    `Juniper ${key}`,
  );
  return {
    id,
    key,
    title,
    status,
    ownerStakeholderId: owner(ownerName),
    dueDate,
    rationale,
    selectedOption: options.find((option) => option.selected)?.label ?? null,
    decidedAt: approval?.occurredAt ?? null,
    options: options.map((option, index) => ({
      id: deterministicId<'configuration-option'>(
        'configuration-option',
        `${id} ${option.label}`,
      ),
      label: option.label,
      description: option.description,
      selected: option.selected ?? false,
      sortOrder: index + 1,
    })),
    requirementIds: requirementKeys.map(requirement),
    scopeKeys,
    approval: approval
      ? {
          id: deterministicId<'approval-event'>(
            'approval-event',
            `${id} ${approval.occurredAt}`,
          ),
          actorStakeholderId: owner(approval.approverName),
          outcome: 'approved' as const,
          statement: approval.statement,
          occurredAt: approval.occurredAt,
        }
      : null,
  };
};

export const juniperConfigurationDecisionsSeed = {
  projectId: juniperMetricsSeed.project.id,
  decisions: [
    decision(
      'DEC-001',
      'Pipeline architecture',
      'approved',
      'Mara Chen',
      '2026-08-18',
      'A shared pipeline preserves one accountable forecast while lifecycle stages carry the operating nuance.',
      [
        {
          label: 'One shared pipeline',
          description: 'Use stages and ownership rules inside one pipeline.',
          selected: true,
        },
        {
          label: 'Separate sales and renewal pipelines',
          description: 'Split the process at the initial handoff.',
        },
      ],
      ['REQ-001', 'REQ-003'],
      ['SCP-001', 'SCP-003'],
      {
        approverName: 'Priya Nair',
        statement:
          'Approve one shared RelayCRM pipeline for the fictional lead-to-renewal process.',
        occurredAt: '2026-08-18T11:00:00.000Z',
      },
    ),
    decision(
      'DEC-002',
      'Lifecycle stage model',
      'approved',
      'Priya Nair',
      '2026-08-19',
      'Seven explicit stages make handoffs and renewal ownership testable without a hidden scoring model.',
      [
        {
          label: 'Seven approved stages',
          description: 'Use the confirmed lifecycle vocabulary from discovery.',
          selected: true,
        },
        {
          label: 'Five compressed stages',
          description: 'Combine qualification and renewal handoffs.',
        },
      ],
      ['REQ-002'],
      ['SCP-002'],
      {
        approverName: 'Luis Ortega',
        statement:
          'Approve the seven-stage model and retain the confirmed labels in configuration.',
        occurredAt: '2026-08-19T14:30:00.000Z',
      },
    ),
    decision(
      'DEC-003',
      'Territory assignment rule',
      'proposed',
      'Luis Ortega',
      '2026-09-02',
      'A deterministic rule is needed before configuration can be accepted.',
      [
        {
          label: 'Country then employee band',
          description: 'Assign territory by country and resolve ties by band.',
        },
        {
          label: 'Named account override first',
          description:
            'Apply the fictional named-account list before geography.',
        },
      ],
      ['REQ-001'],
      ['SCP-001'],
    ),
    decision(
      'DEC-004',
      'Duplicate-domain policy',
      'needs-information',
      'Luis Ortega',
      '2026-09-01',
      'The exception path needs a confirmed accountable owner before selection.',
      [
        {
          label: 'Reject duplicate domains',
          description: 'Return every duplicate domain for source correction.',
        },
        {
          label: 'Route exceptions for approval',
          description:
            'Create a visible review queue for authorised exceptions.',
        },
      ],
      ['REQ-001', 'REQ-004'],
      ['SCP-001', 'SCP-005'],
    ),
  ],
} as const;

export type JuniperConfigurationDecisionsSeed =
  typeof juniperConfigurationDecisionsSeed;
