import { describe, expect, it } from 'vitest';

import {
  authorizeResponseEdit,
  createRequirementFromResponse,
  uncoveredConfirmedRequirementIds,
} from '../../domain/discovery';
import { entityId, principalId, workspaceId } from '../../domain/contracts';
import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { buildDiscoveryWorkspace } from '../../modules/discovery/workspace';

const workspace = workspaceId(juniperMetricsSeed.workspace.id);
const projectId = entityId<'implementation-project'>(
  juniperMetricsSeed.project.id,
);
const confirmed = juniperDiscoverySeed.responses.find(
  (response) => response.state === 'confirmed',
);

if (confirmed === undefined)
  throw new Error('Fixture needs a confirmed response.');

const draft = {
  statement: 'A synthetic statement',
  rationale: 'A synthetic rationale',
  acceptanceCriteria: 'A deterministic outcome is visible.',
  priority: 'high' as const,
  ownerStakeholderId: entityId<'stakeholder'>(
    juniperMetricsSeed.stakeholders[0].id,
  ),
};

describe('questionnaire requirements', () => {
  it('requires an accessible confirmed response in the same scope', () => {
    expect(
      createRequirementFromResponse({
        workspaceId: workspace,
        projectId,
        source: null,
        draft,
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });

    expect(
      createRequirementFromResponse({
        workspaceId: workspace,
        projectId,
        source: {
          id: entityId<'questionnaire-response'>(confirmed.id),
          workspaceId: workspace,
          projectId,
          state: 'clarification-needed',
          accessible: true,
        },
        draft,
      }),
    ).toMatchObject({ ok: false, error: { code: 'invariant-violation' } });
  });

  it('creates a requirement with its confirmed source link', () => {
    expect(
      createRequirementFromResponse({
        workspaceId: workspace,
        projectId,
        source: {
          id: entityId<'questionnaire-response'>(confirmed.id),
          workspaceId: workspace,
          projectId,
          state: 'confirmed',
          accessible: true,
        },
        draft,
      }),
    ).toEqual({
      ok: true,
      value: { ...draft, sourceResponseId: confirmed.id },
    });
  });

  it('keeps the superseded response in ordered history and flags gaps', () => {
    const workspaceView = buildDiscoveryWorkspace({
      discovery: juniperDiscoverySeed,
      project: juniperMetricsSeed,
    });
    expect(
      workspaceView.responses.some(
        (response) => response.state === 'superseded',
      ),
    ).toBe(true);
    expect(workspaceView.summary.uncoveredCount).toBe(2);
    expect(
      uncoveredConfirmedRequirementIds(
        workspaceView.requirements.map((requirement) => ({
          id: entityId<'requirement'>(requirement.id),
          sourceState: 'confirmed',
          uatCoverageCount: requirement.uatCoverageCount,
        })),
      ),
    ).toHaveLength(2);
  });

  it('keeps canonical records read-only even for workspace members', () => {
    expect(
      authorizeResponseEdit({
        principal: {
          id: principalId('member_1'),
          kind: 'workspace-member',
          workspaceIds: [workspace],
        },
        workspaceId: workspace,
        canonical: true,
      }),
    ).toEqual({ allowed: false, reason: 'canonical-record-read-only' });
  });
});
