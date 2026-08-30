import { notFound } from 'next/navigation';

import { IntegrationWorkbench } from '@/app/workspaces/[workspaceSlug]/projects/[projectSlug]/integrations/integration-workbench';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { entityId } from '@/domain/contracts';
import {
  privateIntegrationCheckTypes,
  type PrivateIntegrationPlanFields,
} from '@/domain/integration-readiness';
import type { PrivateIntegrationWorkspace } from '@/modules/integrations/private-readiness-repository';

export const dynamic = 'force-dynamic';

const plan: PrivateIntegrationPlanFields = {
  name: 'Fictional RelayCRM delivery contract',
  integrationType: 'outbound-webhook',
  critical: true,
  businessPurpose:
    'Prove a fictional lifecycle event contract without making a live call.',
  owner: 'Synthetic integration lead',
  dependency: 'Fictional account schema v1',
  environment: 'synthetic-staging',
  authenticationMethod: 'oauth-2-client-credentials',
  requiredScopes: ['events:write'],
  endpoint: 'https://relaycrm.invalid/v1/events',
  payloadSchema: {
    type: 'object',
    required: ['syntheticId'],
    properties: { syntheticId: { type: 'string' } },
  },
  retryCount: 1,
  timeoutMs: 5_000,
  idempotencyMode: 'event-identifier',
  rateLimitPerMinute: 60,
  signatureContract: 'hmac-sha256',
  monitoringOwner: 'Synthetic reliability lead',
  rollbackPlan: 'Disable the fictional route and replay the fixture.',
  fixtureVersion: 1,
  checkPolicyVersion: 1,
  runnerVersion: 1,
};

const integrationId = entityId<'private-integration-plan'>(
  'e2e-fictional-integration',
);
const actorUserId = entityId<'user'>('e2e-fictional-user');
const executedAt = '2026-08-30T12:00:00.000Z';
const runs = privateIntegrationCheckTypes.map((checkType) => ({
  id: entityId<'private-integration-run'>(`e2e-${checkType}`),
  integrationId,
  actorUserId,
  checkType,
  outcome: 'passed' as const,
  attempts: checkType === 'retry' || checkType === 'duplicate-delivery' ? 2 : 1,
  evidenceCode: `fixture-v1:${checkType}:matched`,
  evidenceDigest: `sha256:${'a'.repeat(64)}`,
  integrationPlanVersion: 2,
  fixtureVersion: 1,
  checkPolicyVersion: 1,
  runnerVersion: 1,
  executedAt,
  completedAt: executedAt,
}));

const workspace: PrivateIntegrationWorkspace = {
  projectId: entityId<'implementation-project'>('e2e-fictional-project'),
  projectName: 'Fictional E2E project',
  historyLimit: 25,
  historyCursor: null,
  nextHistoryCursor: 'm1234.e2e-connectivity',
  integrations: [
    {
      id: integrationId,
      ...plan,
      version: 2,
      createdAt: '2026-08-30T11:00:00.000Z',
      updatedAt: executedAt,
      currentVersion: {
        id: entityId<'private-integration-plan-version'>(
          'e2e-fictional-integration-v2',
        ),
        integrationId,
        versionNumber: 2,
        snapshot: plan,
        snapshotDigest: `sha256:${'b'.repeat(64)}`,
        createdByUserId: actorUserId,
        createdAt: '2026-08-30T11:30:00.000Z',
      },
      readiness: {
        status: 'ready',
        items: runs.map(({ checkType, id }) => ({
          checkType,
          state: 'passing' as const,
          runId: id,
        })),
        missing: [],
        failing: [],
        stale: [],
      },
      readinessEvidence: runs,
      runs,
    },
  ],
};

export default function IntegrationWorkbenchTestSupportPage() {
  if (process.env.LAUNCHPATH_E2E_FIXTURES !== 'enabled') notFound();
  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project private-integrations" id="main-content">
        <header className="private-project__header">
          <span className="auth-cue">
            Authenticated owner fixture / Integration evidence room
          </span>
          <h1>Prove the contract without touching the customer.</h1>
          <p>
            This guarded E2E fixture renders the production workbench with
            fictional authenticated-owner permissions.
          </p>
        </header>
        <IntegrationWorkbench
          canEdit
          canRun
          projectSlug="fictional-project"
          projectVersion={3}
          workspace={workspace}
          workspaceSlug="fictional-workspace"
        />
      </main>
      <SiteFooter />
    </div>
  );
}
