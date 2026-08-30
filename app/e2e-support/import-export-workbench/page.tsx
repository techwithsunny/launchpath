import { notFound } from 'next/navigation';

import { ImportExportWorkbench } from '@/app/workspaces/[workspaceSlug]/projects/[projectSlug]/data/lifecycle/import-export-workbench';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { entityId } from '@/domain/contracts';
import type { PrivateImportExportWorkspace } from '@/modules/data-migration/private-import-export-repository';

export const dynamic = 'force-dynamic';

const workspace: PrivateImportExportWorkspace = {
  projectId: entityId<'implementation-project'>('e2e-fictional-project'),
  projectName: 'Fictional E2E project',
  projectSlug: 'fictional-project',
  projectVersion: 3,
  eligiblePreviews: [
    {
      previewId: entityId<'migration-preview'>('e2e-balanced-preview'),
      decisionId: entityId<'migration-preview-decision'>(
        'e2e-balanced-approval',
      ),
      inputRows: 12,
      acceptedRows: 11,
      skippedRows: 1,
      decidedAt: '2026-08-30T12:00:00.000Z',
    },
  ],
  imports: [
    {
      id: entityId<'simulated-import-run'>('e2e-simulated-import'),
      previewId: entityId<'migration-preview'>('e2e-completed-preview'),
      decisionId: entityId<'migration-preview-decision'>(
        'e2e-completed-approval',
      ),
      validationRunId: entityId<'validation-run'>('e2e-validation-run'),
      outcome: 'completed',
      inputRows: 10,
      simulatedRows: 10,
      skippedRows: 0,
      policyVersion: 1,
      resultVersion: 1,
      evidenceDigest: `sha256:${'a'.repeat(64)}`,
      actorUserId: entityId<'user'>('e2e-fictional-user'),
      startedAt: '2026-08-30T11:30:00.000Z',
      completedAt: '2026-08-30T11:30:00.000Z',
    },
  ],
  exports: [
    {
      id: entityId<'interim-export'>('e2e-interim-export'),
      kind: 'integration-evidence',
      status: 'available',
      projectVersion: 3,
      formatVersion: 1,
      recordCount: 6,
      byteCount: 2048,
      safeFilename:
        'launchpath-fictional-integration-evidence-20260830T120000Z.csv',
      downloadReference: null,
      generatedAt: '2026-08-30T12:00:00.000Z',
      expiresAt: '2030-08-30T12:15:00.000Z',
      revokedAt: null,
      deletedAt: null,
      version: 1,
    },
  ],
};

export default function ImportExportWorkbenchTestSupportPage() {
  if (process.env.LAUNCHPATH_E2E_FIXTURES !== 'enabled') notFound();
  return (
    <div className="site-frame private-project-page">
      <GlobalHeader current="workspace" />
      <main className="private-project import-export-room" id="main-content">
        <header className="private-project__header">
          <span className="auth-cue">
            Authenticated owner fixture / Controlled lifecycle
          </span>
          <h1>Prove the import. Bound the evidence.</h1>
        </header>
        <ImportExportWorkbench
          canDelete
          canExport
          canSimulate
          projectSlug="fictional-project"
          workspace={workspace}
          workspaceSlug="fictional-workspace"
        />
      </main>
      <SiteFooter />
    </div>
  );
}
