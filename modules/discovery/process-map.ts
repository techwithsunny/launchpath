import { logicalProcessOrder } from '../../domain/process-mapping';
import type { JuniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import type { JuniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { JuniperProcessMapSeed } from '../../fixtures/juniper-process-map';

type ProcessSource = Readonly<{
  process: JuniperProcessMapSeed;
  discovery: JuniperDiscoverySeed;
  project: JuniperMetricsSeed;
}>;

export type ProcessMapWorkspace = Readonly<{
  projectSlug: string;
  customerName: string;
  projectName: string;
  fictionalNotice: string;
  mapName: string;
  version: number;
  confirmedAt: string;
  current: readonly ProcessStepView[];
  future: readonly ProcessStepView[];
  history: ReadonlyArray<
    Readonly<{
      stepName: string;
      kind: 'deleted';
      reason: string;
      occurredAt: string;
      previousSortOrder: number;
    }>
  >;
}>;

export type ProcessStepView = Readonly<{
  id: string;
  position: number;
  name: string;
  actor: string;
  inputs: readonly string[];
  outputs: readonly string[];
  systems: readonly string[];
  painPoints: readonly string[];
  futureStateNote: string;
  requirements: ReadonlyArray<Readonly<{ key: string; statement: string }>>;
}>;

export interface PublicProcessMapRepository {
  findBySlug(slug: string): Promise<ProcessMapWorkspace | null>;
}

export function buildProcessMapWorkspace(
  source: ProcessSource,
): ProcessMapWorkspace {
  const requirements = new Map(
    source.discovery.requirements.map((record) => [record.id, record] as const),
  );
  const steps = new Map(
    source.process.steps.map((record) => [record.id, record] as const),
  );
  const toView = (
    step: ProcessSource['process']['steps'][number],
  ): ProcessStepView => ({
    id: step.id,
    position: step.sortOrder,
    name: step.name,
    actor: step.actor,
    inputs: step.inputs,
    outputs: step.outputs,
    systems: step.systems,
    painPoints: step.painPoints,
    futureStateNote: step.futureStateNote,
    requirements: step.requirementIds.map((id) => {
      const requirement = requirements.get(id);
      if (requirement === undefined) {
        throw new Error(
          `Process step references inaccessible requirement ${id}.`,
        );
      }
      return { key: requirement.key, statement: requirement.statement };
    }),
  });

  return {
    projectSlug: source.project.project.slug,
    customerName: source.project.customer.name,
    projectName: source.project.project.name,
    fictionalNotice: source.project.project.fictionalNotice,
    mapName: source.process.map.name,
    version: source.process.map.version,
    confirmedAt: source.process.map.confirmedAt,
    current: logicalProcessOrder(
      source.process.steps.filter((step) => step.lane === 'current'),
    ).map(toView),
    future: logicalProcessOrder(
      source.process.steps.filter((step) => step.lane === 'future'),
    ).map(toView),
    history: source.process.revisions.map((revision) => {
      const step = steps.get(revision.stepId);
      if (step === undefined)
        throw new Error('Revision references a missing step.');
      return {
        stepName: step.name,
        kind: revision.changeKind,
        reason: revision.reason,
        occurredAt: revision.occurredAt,
        previousSortOrder: revision.previousSortOrder,
      };
    }),
  };
}
