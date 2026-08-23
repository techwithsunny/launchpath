import { deterministicId } from '../domain/determinism';
import type {
  MaterialScopeChange,
  RequiredSigner,
  SignOffEvent,
} from '../domain/sign-off';
import { juniperDefectSeed } from './juniper-defects';

const customerRequirementId = deterministicId<'signer-requirement'>(
  'signer-requirement',
  'Juniper customer project lead UAT sign-off',
);
const implementationRequirementId = deterministicId<'signer-requirement'>(
  'signer-requirement',
  'Juniper implementation lead UAT sign-off',
);
const firstCustomerSignOffId = deterministicId<'sign-off-event'>(
  'sign-off-event',
  'Juniper customer project lead UAT sign-off v2',
);

export const juniperSignOffSeed = {
  policy: {
    id: deterministicId<'sign-off-policy'>(
      'sign-off-policy',
      'Juniper UAT acceptance policy',
    ),
    version: 'uat-acceptance-1.0.0',
    currentScopeVersion: 3,
  },
  requiredSigners: [
    {
      id: customerRequirementId,
      role: 'Customer project lead',
      scope: ['requirements', 'uat', 'data-migration'],
    },
    {
      id: implementationRequirementId,
      role: 'Implementation lead',
      scope: ['requirements', 'uat', 'integrations'],
    },
  ] as const satisfies readonly RequiredSigner[],
  changes: [
    {
      id: deterministicId<'scope-change'>(
        'scope-change',
        'Juniper duplicate-domain rule v3',
      ),
      scopeVersion: 3,
      affectedScopes: ['data-migration'],
      reason:
        'The approved duplicate-domain handling rule changed after the first customer signature.',
      occurredAt: '2026-08-23T17:00:00.000Z',
    },
  ] as const satisfies readonly MaterialScopeChange[],
  events: [
    {
      id: firstCustomerSignOffId,
      requirementId: customerRequirementId,
      outcome: 'signed',
      signerRole: 'Customer project lead',
      statement:
        'I accept the tested Juniper UAT scope and the listed known issue at scope version 2.',
      knownIssueIds: [juniperDefectSeed.defects[1].id],
      readinessPolicyVersion: '1.0.0',
      scopeVersion: 2,
      occurredAt: '2026-08-23T16:00:00.000Z',
      supersedesEventId: null,
    },
    {
      id: deterministicId<'sign-off-event'>(
        'sign-off-event',
        'Juniper customer sign-off superseded',
      ),
      requirementId: customerRequirementId,
      outcome: 'superseded',
      signerRole: 'Customer project lead',
      statement:
        'Scope version 3 materially changed the data-migration acceptance boundary.',
      knownIssueIds: [juniperDefectSeed.defects[1].id],
      readinessPolicyVersion: '1.0.0',
      scopeVersion: 3,
      occurredAt: '2026-08-23T17:05:00.000Z',
      supersedesEventId: firstCustomerSignOffId,
    },
    {
      id: deterministicId<'sign-off-event'>(
        'sign-off-event',
        'Juniper customer project lead UAT sign-off v3',
      ),
      requirementId: customerRequirementId,
      outcome: 'signed',
      signerRole: 'Customer project lead',
      statement:
        'I explicitly accept the tested UAT scope, duplicate-domain rule v3, and the listed known issue.',
      knownIssueIds: [juniperDefectSeed.defects[1].id],
      readinessPolicyVersion: '1.0.0',
      scopeVersion: 3,
      occurredAt: '2026-08-23T17:30:00.000Z',
      supersedesEventId: firstCustomerSignOffId,
    },
    {
      id: deterministicId<'sign-off-event'>(
        'sign-off-event',
        'Juniper implementation lead UAT sign-off v3',
      ),
      requirementId: implementationRequirementId,
      outcome: 'signed',
      signerRole: 'Implementation lead',
      statement:
        'I explicitly confirm the implementation evidence supports UAT acceptance at scope version 3.',
      knownIssueIds: [juniperDefectSeed.defects[1].id],
      readinessPolicyVersion: '1.0.0',
      scopeVersion: 3,
      occurredAt: '2026-08-23T17:40:00.000Z',
      supersedesEventId: null,
    },
  ] as const satisfies readonly SignOffEvent[],
} as const;
