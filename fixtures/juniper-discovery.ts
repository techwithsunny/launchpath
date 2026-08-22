import { deterministicId } from '../domain/determinism';
import { juniperMetricsSeed } from './juniper-metrics';

export const JUNIPER_DISCOVERY_SEED_ID =
  'launchpath.public.juniper-metrics.discovery';
export const JUNIPER_DISCOVERY_SEED_VERSION = 1;
export const JUNIPER_DISCOVERY_SEED_CHECKSUM =
  'sha256:3e549ddb5f76673ae94dff19db851b9db17a4c59eae35555df1ea0b44d0fb3fb';

const templateId = deterministicId<'questionnaire-template'>(
  'questionnaire-template',
  'Juniper implementation discovery',
);
const runId = deterministicId<'questionnaire-run'>(
  'questionnaire-run',
  'Juniper discovery run v2',
);

const question = (key: string, section: string, prompt: string, sort: number) =>
  ({
    id: deterministicId<'questionnaire-question'>(
      'questionnaire-question',
      `Juniper ${key}`,
    ),
    key,
    section,
    prompt,
    responseType: 'text' as const,
    required: true,
    sortOrder: sort,
  }) as const;

const leadQualification = question(
  'lead-qualification',
  'Business process',
  'When is an inbound lead ready for sales ownership?',
  1,
);
const lifecycle = question(
  'lifecycle',
  'Business process',
  'Which lifecycle stages must RelayCRM preserve?',
  2,
);
const duplicatePolicy = question(
  'duplicate-policy',
  'Data',
  'How should organisations with the same website domain be handled?',
  3,
);
const renewalReporting = question(
  'renewal-reporting',
  'Reporting',
  'Which renewal signal must be visible to customer success?',
  4,
);
const securityAccess = question(
  'security-access',
  'Security',
  'Who may export pipeline and renewal records?',
  5,
);

const response = (
  key: string,
  questionId: string,
  answer: string,
  state: 'clarification-needed' | 'confirmed' | 'superseded',
  respondedAt: string,
  extras: Readonly<{
    clarification?: string;
    supersedesResponseId?: string;
  }> = {},
) => ({
  id: deterministicId<'questionnaire-response'>(
    'questionnaire-response',
    `Juniper ${key}`,
  ),
  questionId,
  answer,
  state,
  respondedAt,
  ...extras,
});

const oldLifecycle = response(
  'lifecycle original',
  lifecycle.id,
  'Lead, opportunity, customer.',
  'superseded',
  '2026-08-08T09:20:00.000Z',
);

const responses = [
  response(
    'lead qualification',
    leadQualification.id,
    'Assign sales ownership when a work email, organisation domain, market, and declared team size are present.',
    'confirmed',
    '2026-08-14T09:15:00.000Z',
  ),
  oldLifecycle,
  response(
    'lifecycle confirmed',
    lifecycle.id,
    'Lead, marketing qualified, sales qualified, opportunity, customer, renewal due, and churned.',
    'confirmed',
    '2026-08-14T09:28:00.000Z',
    { supersedesResponseId: oldLifecycle.id },
  ),
  response(
    'duplicate policy clarification',
    duplicatePolicy.id,
    'Merge records that share a website domain.',
    'clarification-needed',
    '2026-08-14T09:35:00.000Z',
    {
      clarification:
        'Confirm the exception for franchises and regional subsidiaries before this response can be confirmed.',
    },
  ),
  response(
    'renewal reporting',
    renewalReporting.id,
    'Show renewal date, product usage band, billing status, and customer-success owner in one renewal queue.',
    'confirmed',
    '2026-08-14T09:44:00.000Z',
  ),
  response(
    'security access',
    securityAccess.id,
    'Sales operations and customer-success operations leads may export; individual contributors remain view-only.',
    'confirmed',
    '2026-08-14T09:52:00.000Z',
  ),
] as const;

const responseByKey = new Map(responses.map((item) => [item.questionId, item]));
const confirmedResponse = (questionId: string) => {
  const match = [...responses]
    .reverse()
    .find(
      (item) => item.questionId === questionId && item.state === 'confirmed',
    );
  if (match === undefined)
    throw new Error('Missing confirmed fixture response.');
  return match.id;
};

const owner = (name: string) => {
  const match = juniperMetricsSeed.stakeholders.find(
    (stakeholder) => stakeholder.name === name,
  );
  if (match === undefined)
    throw new Error(`Missing fixture stakeholder ${name}.`);
  return match.id;
};

const requirement = (
  key: string,
  sourceResponseId: string,
  statement: string,
  acceptanceCriteria: string,
  priority: 'critical' | 'high' | 'medium' | 'low',
  ownerStakeholderId: string,
  uatCoverageCount: number,
) => ({
  id: deterministicId<'requirement'>('requirement', `Juniper ${key}`),
  key,
  sourceResponseId,
  statement,
  rationale: 'Confirmed during the fictional Juniper discovery review.',
  acceptanceCriteria,
  priority,
  ownerStakeholderId,
  status: 'confirmed' as const,
  tags: ['juniper', 'synthetic'],
  uatCoverageCount,
});

export const juniperDiscoverySeed = {
  template: {
    id: templateId,
    name: 'Implementation discovery',
    version: 2,
    status: 'published' as const,
    sections: ['Business process', 'Data', 'Reporting', 'Security'],
  },
  run: {
    id: runId,
    projectId: juniperMetricsSeed.project.id,
    templateId,
    status: 'confirmed' as const,
    startedAt: '2026-08-07T10:00:00.000Z',
    confirmedAt: '2026-08-14T10:00:00.000Z',
  },
  questions: [
    leadQualification,
    lifecycle,
    duplicatePolicy,
    renewalReporting,
    securityAccess,
  ],
  responses,
  requirements: [
    requirement(
      'REQ-001',
      confirmedResponse(leadQualification.id),
      'RelayCRM must require qualification evidence before a lead receives a sales owner.',
      'Given an inbound lead missing any required qualification field, ownership assignment remains blocked and the missing evidence is named.',
      'high',
      owner('Luis Ortega'),
      2,
    ),
    requirement(
      'REQ-002',
      confirmedResponse(lifecycle.id),
      'RelayCRM must preserve the seven approved lifecycle stages in order.',
      'Every synthetic contact has exactly one approved stage and invalid stage values are rejected with a useful message.',
      'critical',
      owner('Priya Nair'),
      1,
    ),
    requirement(
      'REQ-003',
      confirmedResponse(renewalReporting.id),
      'Customer success must have a single renewal queue with commercial and usage context.',
      'The renewal queue displays renewal date, usage band, billing status, and customer-success owner for every due account.',
      'high',
      owner('Naomi Brooks'),
      0,
    ),
    requirement(
      'REQ-004',
      confirmedResponse(securityAccess.id),
      'Pipeline and renewal exports must be restricted to operations leads.',
      'An operations lead can export synthetic records; an individual contributor receives a denied result and no file.',
      'critical',
      owner('Theo Kim'),
      0,
    ),
  ],
  responseByQuestionId: responseByKey,
} as const;

export type JuniperDiscoverySeed = typeof juniperDiscoverySeed;
