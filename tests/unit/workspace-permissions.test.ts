import { describe, expect, it } from 'vitest';

import { workspaceId } from '../../domain/contracts';
import {
  evaluateWorkspacePermission,
  normalizeWorkspaceSlug,
  workspacePermissionsForRole,
} from '../../domain/workspace-permissions';

const alpha = workspaceId('workspace-alpha');

describe('workspace permissions', () => {
  it('fails closed without an active, same-workspace membership', () => {
    expect(
      evaluateWorkspacePermission({
        action: 'project:view',
        requestedWorkspaceId: alpha,
        membership: null,
      }),
    ).toEqual({ allowed: false, reason: 'authentication-required' });

    expect(
      evaluateWorkspacePermission({
        action: 'project:view',
        requestedWorkspaceId: alpha,
        membership: {
          workspaceId: workspaceId('workspace-beta'),
          role: 'owner',
          status: 'active',
        },
      }),
    ).toEqual({ allowed: false, reason: 'workspace-mismatch' });

    expect(
      evaluateWorkspacePermission({
        action: 'project:view',
        requestedWorkspaceId: alpha,
        membership: { workspaceId: alpha, role: 'owner', status: 'suspended' },
      }),
    ).toEqual({ allowed: false, reason: 'authentication-required' });
  });

  it('keeps member management owner-only and editing role-specific', () => {
    expect(workspacePermissionsForRole('owner')).toContain(
      'workspace:manage-members',
    );
    expect(workspacePermissionsForRole('implementation-lead')).not.toContain(
      'workspace:manage-members',
    );
    expect(workspacePermissionsForRole('contributor')).toContain(
      'discovery:edit',
    );
    expect(workspacePermissionsForRole('contributor')).toContain(
      'integration:run',
    );
    expect(workspacePermissionsForRole('viewer')).not.toContain(
      'discovery:edit',
    );
    expect(workspacePermissionsForRole('viewer')).toContain('integration:view');
    expect(workspacePermissionsForRole('viewer')).not.toContain(
      'integration:edit',
    );
  });

  it('normalizes human workspace names into stable URL keys', () => {
    expect(normalizeWorkspaceSlug('  Northstar — Practice Room!  ')).toBe(
      'northstar-practice-room',
    );
  });
});
