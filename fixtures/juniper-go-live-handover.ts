import { deterministicId } from '../domain/determinism';
import type {
  GoLiveRecord,
  HandoverExportRow,
} from '../domain/go-live-handover';
import { juniperCurrentReadiness } from './juniper-readiness';

export const juniperGoLiveRecord = {
  id: deterministicId<'go-live-record'>(
    'go-live-record',
    'Juniper RelayCRM go-live 2026-09-15',
  ),
  readinessCalculationId: juniperCurrentReadiness.id,
  readinessPolicyVersion: juniperCurrentReadiness.policyVersion,
  recommendation: 'go-with-conditions',
  conditions: [
    'Confirm production monitoring ownership before the cutover window opens.',
    'Close the fictional customer roster action before user invitations are sent.',
  ],
  decision: 'approved-with-conditions',
  decisionStatement:
    'Proceed with the RelayCRM cutover under the recorded monitoring and roster conditions.',
  decidedAt: '2026-09-14T16:30:00.000Z',
  actualGoLiveAt: '2026-09-15T13:00:00.000Z',
  rollbackReference: 'Juniper cutover runbook v3 · rollback section 7',
} as const satisfies GoLiveRecord;

export const juniperHandoverRows = [
  {
    section: 'Scope',
    item: 'Approved baseline',
    value:
      'Four confirmed requirements in scope; one controlled roster action remains.',
    version: 'scope-v3',
  },
  {
    section: 'Configuration',
    item: 'Decision record',
    value: 'Required configuration decisions carry explicit approvals.',
    version: 'decision-log-v1',
  },
  {
    section: 'Data migration',
    item: 'Reconciliation',
    value:
      '11,800 contact inputs reconcile to accepted, rejected, and skipped totals.',
    version: 'preview-v2',
  },
  {
    section: 'Integrations',
    item: 'Contract evidence',
    value:
      'Billing API and webhook contract fixtures pass; monitoring ownership is a condition.',
    version: 'integration-v1',
  },
  {
    section: 'UAT',
    item: 'Coverage and sign-off',
    value:
      '18 of 18 cases covered; role-permission failure passed its recorded retest.',
    version: 'uat-v3',
  },
  {
    section: 'Readiness',
    item: 'Stored calculation',
    value: `${juniperCurrentReadiness.finalScore} · ${juniperCurrentReadiness.label.replaceAll('-', ' ')}`,
    version: juniperCurrentReadiness.policyVersion,
  },
  {
    section: 'Training',
    item: 'Cohort completion',
    value: '45 of 54 fictional invitees completed training.',
    version: 'training-v1',
  },
] as const satisfies readonly HandoverExportRow[];
