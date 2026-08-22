import type { JuniperConfigurationDecisionsSeed } from '../../fixtures/juniper-configuration-decisions';
import type { JuniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import type { JuniperMetricsSeed } from '../../fixtures/juniper-metrics';

type DecisionSource = Readonly<{
  decisions: JuniperConfigurationDecisionsSeed;
  discovery: JuniperDiscoverySeed;
  project: JuniperMetricsSeed;
}>;

export type ConfigurationDecisionLog = Readonly<{
  projectSlug: string;
  customerName: string;
  fictionalNotice: string;
  summary: Readonly<{
    approved: number;
    due: number;
    needsInformation: number;
    total: number;
  }>;
  decisions: ReadonlyArray<
    Readonly<{
      id: string;
      key: string;
      title: string;
      status:
        | 'approved'
        | 'needs-information'
        | 'proposed'
        | 'rejected'
        | 'superseded';
      owner: string;
      dueDate: string;
      rationale: string;
      selectedOption: string | null;
      options: ReadonlyArray<
        Readonly<{
          label: string;
          description: string;
          selected: boolean;
        }>
      >;
      requirements: ReadonlyArray<Readonly<{ key: string; statement: string }>>;
      scopeKeys: readonly string[];
      approval: Readonly<{
        approver: string;
        statement: string;
        occurredAt: string;
      }> | null;
    }>
  >;
}>;

export interface PublicConfigurationDecisionRepository {
  findBySlug(slug: string): Promise<ConfigurationDecisionLog | null>;
}

export function buildConfigurationDecisionLog(
  source: DecisionSource,
): ConfigurationDecisionLog {
  const people = new Map<
    string,
    DecisionSource['project']['stakeholders'][number]
  >(source.project.stakeholders.map((person) => [person.id, person]));
  const requirements = new Map<
    string,
    DecisionSource['discovery']['requirements'][number]
  >(source.discovery.requirements.map((record) => [record.id, record]));
  const decisions = source.decisions.decisions.map((decision) => {
    const owner = people.get(decision.ownerStakeholderId);
    if (!owner) throw new Error(`Decision ${decision.key} has no owner.`);
    const approval = decision.approval;
    const approver = approval
      ? people.get(approval.actorStakeholderId)
      : undefined;
    if (approval && !approver)
      throw new Error(`Decision ${decision.key} has no approver.`);
    return {
      id: decision.id,
      key: decision.key,
      title: decision.title,
      status: decision.status,
      owner: owner.name,
      dueDate: decision.dueDate,
      rationale: decision.rationale,
      selectedOption: decision.selectedOption,
      options: decision.options.map((option) => ({ ...option })),
      requirements: decision.requirementIds.map((id) => {
        const record = requirements.get(id);
        if (!record)
          throw new Error(
            `Decision ${decision.key} has an inaccessible requirement.`,
          );
        return { key: record.key, statement: record.statement };
      }),
      scopeKeys: decision.scopeKeys,
      approval:
        approval && approver
          ? {
              approver: approver.name,
              statement: approval.statement,
              occurredAt: approval.occurredAt,
            }
          : null,
    };
  });
  return {
    projectSlug: source.project.project.slug,
    customerName: source.project.customer.name,
    fictionalNotice: source.project.project.fictionalNotice,
    summary: {
      approved: decisions.filter((decision) => decision.status === 'approved')
        .length,
      due: decisions.filter((decision) => decision.status !== 'approved')
        .length,
      needsInformation: decisions.filter(
        (decision) => decision.status === 'needs-information',
      ).length,
      total: decisions.length,
    },
    decisions,
  };
}
