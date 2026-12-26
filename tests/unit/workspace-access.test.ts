import { describe, expect, it } from 'vitest';

import { permissionForChange } from '../../db/workspaces/active-member';
import {
  describeNotice,
  hasOtherOwner,
  invitableRoles,
  invitationState,
} from '../../domain/workspace-access';

const now = new Date('2026-12-26T09:00:00.000Z');
const later = new Date(now.getTime() + 1);

describe('workspace access rules', () => {
  it('never lets a link hand out ownership', () => {
    expect(invitableRoles).not.toContain('owner');
  });

  it('counts only other people who are active owners', () => {
    const me = { userId: 'me', role: 'owner', status: 'active' } as const;
    const other = { ...me, userId: 'other' } as const;
    expect(hasOtherOwner([me], 'me')).toBe(false);
    expect(hasOtherOwner([me, other], 'me')).toBe(true);
    expect(hasOtherOwner([me, { ...other, status: 'suspended' }], 'me')).toBe(
      false,
    );
    expect(hasOtherOwner([me, { ...other, role: 'viewer' }], 'me')).toBe(false);
  });

  it('opens a link only while it is unused, kept and in date', () => {
    const open = { expiresAt: later, acceptedAt: null, revokedAt: null };
    expect(invitationState(open, now)).toBe('open');
    expect(invitationState({ ...open, expiresAt: now }, now)).toBe('expired');
    expect(invitationState({ ...open, revokedAt: now }, now)).toBe('withdrawn');
    expect(invitationState({ ...open, acceptedAt: now }, now)).toBe('used');
  });

  it.each([
    ['signer-assigned', 'Sponsor', /named to sign for Alpha as Sponsor/],
    ['signature-out-of-date', null, /signature is out of date/],
    ['go-live-decided', 'deferred', /Go-live for Alpha was put off/],
    ['go-live-decided', 'approved', /Go-live for Alpha was approved/],
    ['handover-issued', '2', /Handover version 2 of Alpha was issued/],
    ['role-changed', 'viewer', /Your role is now viewer/],
    ['access-restored', null, /turned back on/],
  ] as const)('describes %s', (kind, detail, text) => {
    expect(describeNotice({ kind, detail, projectName: 'Alpha' }).text).toMatch(
      text,
    );
  });
});

describe('permission needed for each recorded change', () => {
  it.each([
    ['project.created.from-template', 'project:create'],
    ['scope.baseline.published', 'scope:publish'],
    ['scope.item.saved', 'scope:edit'],
    ['mapping-set.published', 'data:publish'],
    ['mapping-set.rule.saved', 'data:edit'],
    ['migration-preview.approved', 'data:publish'],
    ['interim-export.revoked', 'data:delete'],
    ['interim-export.reserved', 'data:edit'],
    ['template.retired', 'template:publish'],
    ['template.draft.updated', 'template:edit'],
  ])('%s needs %s', (change, permission) => {
    expect(permissionForChange(change)).toBe(permission);
  });

  it('refuses a change nobody has thought about', () => {
    expect(() => permissionForChange('billing.updated')).toThrow();
  });
});
