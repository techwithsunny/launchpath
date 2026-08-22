import type { JuniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import type { JuniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { JuniperScopeSeed } from '../../fixtures/juniper-scope';

type ScopeSource = Readonly<{
  scope: JuniperScopeSeed;
  discovery: JuniperDiscoverySeed;
  project: JuniperMetricsSeed;
}>;

export type ScopeWorkspace = Readonly<{
  projectSlug: string;
  customerName: string;
  projectName: string;
  fictionalNotice: string;
  currentBaseline: Readonly<{
    id: string;
    version: number;
    status: 'published';
    publishedAt: string;
  }>;
  history: ReadonlyArray<
    Readonly<{
      id: string;
      version: number;
      status: 'published' | 'superseded';
      publishedAt: string;
    }>
  >;
  summary: Readonly<{
    itemCount: number;
    inScopeCount: number;
    coveredRequirementCount: number;
    requirementCount: number;
  }>;
  items: ReadonlyArray<
    Readonly<{
      id: string;
      key: string;
      type:
        | 'assumption'
        | 'constraint'
        | 'dependency'
        | 'in-scope'
        | 'out-of-scope';
      statement: string;
      owner: string | null;
      ownerException: string | null;
      requirements: ReadonlyArray<Readonly<{ key: string; statement: string }>>;
    }>
  >;
  changes: ReadonlyArray<
    Readonly<{
      key: string;
      reason: string;
      status: 'approved';
      scheduleImpactDays: number;
      effortImpact: 'low';
      riskImpact: 'medium';
      owner: string;
      sourceVersion: number;
      resultingVersion: number;
      statement: string;
      approver: string;
      decidedAt: string;
    }>
  >;
}>;

export interface PublicScopeRepository {
  findBySlug(slug: string): Promise<ScopeWorkspace | null>;
}

export function buildScopeWorkspace(source: ScopeSource): ScopeWorkspace {
  const current = source.scope.baselines.find(
    (baseline) => baseline.status === 'published',
  );
  if (current === undefined)
    throw new Error('Scope source needs a published baseline.');
  const people = new Map(
    source.project.stakeholders.map((person) => [person.id, person] as const),
  );
  const requirements = new Map(
    source.discovery.requirements.map(
      (requirement) => [requirement.id, requirement] as const,
    ),
  );
  const baselineById = new Map(
    source.scope.baselines.map((baseline) => [baseline.id, baseline] as const),
  );
  const items = current.items.map((item) => ({
    id: item.id,
    key: item.key,
    type: item.type,
    statement: item.statement,
    owner: item.ownerStakeholderId
      ? (people.get(item.ownerStakeholderId)?.name ?? null)
      : null,
    ownerException: item.ownerException,
    requirements: item.requirementIds.map((id) => {
      const requirement = requirements.get(id);
      if (requirement === undefined)
        throw new Error(`Scope item references missing requirement ${id}.`);
      return { key: requirement.key, statement: requirement.statement };
    }),
  }));
  const covered = new Set(
    items.flatMap((item) => item.requirements.map((item) => item.key)),
  );

  return {
    projectSlug: source.project.project.slug,
    customerName: source.project.customer.name,
    projectName: source.project.project.name,
    fictionalNotice: source.project.project.fictionalNotice,
    currentBaseline: {
      id: current.id,
      version: current.version,
      status: current.status,
      publishedAt: current.publishedAt,
    },
    history: source.scope.baselines.map((baseline) => ({
      id: baseline.id,
      version: baseline.version,
      status: baseline.status,
      publishedAt: baseline.publishedAt,
    })),
    summary: {
      itemCount: items.length,
      inScopeCount: items.filter((item) => item.type === 'in-scope').length,
      coveredRequirementCount: covered.size,
      requirementCount: source.discovery.requirements.length,
    },
    items,
    changes: source.scope.changeRequests.map((change) => {
      const owner = people.get(change.ownerStakeholderId);
      const approver = people.get(change.approval.actorStakeholderId);
      const sourceBaseline = baselineById.get(change.sourceBaselineId);
      const resultBaseline = baselineById.get(change.resultingBaselineId);
      if (!owner || !approver || !sourceBaseline || !resultBaseline) {
        throw new Error('Scope change references inaccessible evidence.');
      }
      return {
        key: change.key,
        reason: change.reason,
        status: change.status,
        scheduleImpactDays: change.scheduleImpactDays,
        effortImpact: change.effortImpact,
        riskImpact: change.riskImpact,
        owner: owner.name,
        sourceVersion: sourceBaseline.version,
        resultingVersion: resultBaseline.version,
        statement: change.approval.statement,
        approver: approver.name,
        decidedAt: change.decidedAt,
      };
    }),
  };
}
