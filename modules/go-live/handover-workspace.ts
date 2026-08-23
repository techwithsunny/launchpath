import {
  assertHandoverVersionMatch,
  buildSafeHandoverCsv,
  projectPhaseFromGoLive,
} from '../../domain/go-live-handover';
import {
  juniperGoLiveRecord,
  juniperHandoverRows,
} from '../../fixtures/juniper-go-live-handover';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  juniperCurrentReadiness,
  juniperPreviousReadiness,
} from '../../fixtures/juniper-readiness';

export function buildHandoverWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  assertHandoverVersionMatch(juniperGoLiveRecord, juniperCurrentReadiness);
  return {
    project: juniperMetricsSeed.project,
    customer: juniperMetricsSeed.customer,
    record: juniperGoLiveRecord,
    previousReadiness: juniperPreviousReadiness,
    currentReadiness: juniperCurrentReadiness,
    phase: projectPhaseFromGoLive(
      juniperMetricsSeed.project.phase,
      juniperGoLiveRecord,
    ),
    exportRows: juniperHandoverRows,
    csv: buildSafeHandoverCsv(
      juniperHandoverRows,
      juniperMetricsSeed.project.fictionalNotice,
    ),
    generatedAt: '2026-09-16T09:00:00.000Z',
  } as const;
}
