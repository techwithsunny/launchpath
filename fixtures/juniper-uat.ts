import { deterministicId } from '../domain/determinism';
import type { UatCase, UatResultEvent } from '../domain/uat';
import { juniperDiscoverySeed } from './juniper-discovery';

const requirements = juniperDiscoverySeed.requirements;
const titles = [
  'Block incomplete lead assignment',
  'Assign a qualified lead',
  'Reject an unknown lifecycle stage',
  'Preserve lifecycle stage order',
  'Show renewal queue context',
  'Sort renewal queue by date',
  'Permit operations export',
  'Deny contributor export',
  'Create organisation with unique domain',
  'Reject duplicate organisation domain',
  'Normalise contact email case',
  'Link contact to organisation',
  'Retry transient customer API failure',
  'Deduplicate billing webhook',
  'Reject invalid webhook signature',
  'Respect API rate limit',
  'Reconcile migration preview',
  'Retain approved migration evidence',
] as const;

export const juniperUatCases = titles.map((title, index): UatCase => ({
  id: deterministicId<'uat-case'>('uat-case', `Juniper ${index + 1} ${title}`),
  title,
  owner: index % 2 === 0 ? 'Customer test lead' : 'Implementation lead',
  testData: `Synthetic Juniper fixture UAT-${String(index + 1).padStart(2, '0')}`,
  steps: [
    `Open the ${title.toLocaleLowerCase('en-GB')} fixture.`,
    'Perform the named action.',
    'Record the observed result as a new event.',
  ],
  expected: `${title} produces the approved deterministic outcome and evidence.`,
  requirementIds: [requirements[index % requirements.length]!.id],
}));

const runId = deterministicId<'uat-run'>('uat-run', 'Juniper UAT run 1');
export const juniperUatSeed = {
  suite: {
    id: deterministicId<'uat-suite'>('uat-suite', 'Juniper go-live UAT'),
    name: 'Juniper go-live UAT',
    version: 1,
  },
  cases: juniperUatCases,
  run: { id: runId, createdAt: '2026-08-23T12:00:00.000Z' },
  results: juniperUatCases
    .slice(0, 12)
    .map((testCase, index): UatResultEvent => ({
      id: deterministicId<'uat-result'>(
        'uat-result',
        `${runId} ${testCase.id} 1`,
      ),
      caseId: testCase.id,
      runId,
      outcome: index === 7 ? 'failed' : 'passed',
      recordedAt: `2026-08-23T12:${String(index).padStart(2, '0')}:00.000Z`,
      priorResultId: null,
    })),
  requirements,
} as const;
