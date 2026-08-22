import type { ResponseState } from '../../domain/states';
import type { JuniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import type { JuniperMetricsSeed } from '../../fixtures/juniper-metrics';

type DiscoverySource = Readonly<{
  discovery: JuniperDiscoverySeed;
  project: JuniperMetricsSeed;
}>;

export type DiscoveryWorkspace = Readonly<{
  projectSlug: string;
  customerName: string;
  projectName: string;
  fictionalNotice: string;
  template: Readonly<{
    name: string;
    version: number;
    status: 'published';
    confirmedAt: string;
  }>;
  summary: Readonly<{
    confirmedResponses: number;
    clarificationCount: number;
    requirementCount: number;
    uncoveredCount: number;
  }>;
  responses: ReadonlyArray<
    Readonly<{
      id: string;
      questionId: string;
      question: string;
      section: string;
      answer: string;
      state: ResponseState;
      respondedAt: string;
      clarification: string | null;
      supersedesResponseId: string | null;
    }>
  >;
  requirements: ReadonlyArray<
    Readonly<{
      id: string;
      key: string;
      statement: string;
      rationale: string;
      acceptanceCriteria: string;
      priority: 'critical' | 'high' | 'medium' | 'low';
      owner: string;
      sourceResponseId: string;
      sourceQuestion: string;
      uatCoverageCount: number;
      uncovered: boolean;
    }>
  >;
}>;

export interface PublicDiscoveryRepository {
  findBySlug(slug: string): Promise<DiscoveryWorkspace | null>;
}

export function buildDiscoveryWorkspace(
  source: DiscoverySource,
): DiscoveryWorkspace {
  const questions = new Map<
    string,
    DiscoverySource['discovery']['questions'][number]
  >(
    source.discovery.questions.map(
      (question) => [question.id, question] as const,
    ),
  );
  const responses = new Map<
    string,
    DiscoverySource['discovery']['responses'][number]
  >(
    source.discovery.responses.map(
      (response) => [response.id, response] as const,
    ),
  );
  const stakeholders = new Map<
    string,
    DiscoverySource['project']['stakeholders'][number]
  >(source.project.stakeholders.map((person) => [person.id, person] as const));

  const requirements = source.discovery.requirements.map((requirement) => {
    const response = responses.get(requirement.sourceResponseId);
    if (response === undefined || response.state !== 'confirmed') {
      throw new Error(
        `Requirement ${requirement.key} has no confirmed response source.`,
      );
    }
    const question = questions.get(response.questionId);
    const owner = stakeholders.get(requirement.ownerStakeholderId);
    if (question === undefined || owner === undefined) {
      throw new Error(
        `Requirement ${requirement.key} has an inaccessible source or owner.`,
      );
    }
    return {
      ...requirement,
      owner: owner.name,
      sourceQuestion: question.prompt,
      uncovered: requirement.uatCoverageCount === 0,
    };
  });

  const orderedResponses = source.discovery.responses
    .map((response) => {
      const question = questions.get(response.questionId);
      if (question === undefined)
        throw new Error('Response references a missing question.');
      return {
        ...response,
        question: question.prompt,
        section: question.section,
        clarification: response.clarification ?? null,
        supersedesResponseId: response.supersedesResponseId ?? null,
        sortOrder: question.sortOrder,
      };
    })
    .sort(
      (left, right) =>
        left.sortOrder - right.sortOrder ||
        left.respondedAt.localeCompare(right.respondedAt),
    );

  return {
    projectSlug: source.project.project.slug,
    customerName: source.project.customer.name,
    projectName: source.project.project.name,
    fictionalNotice: source.project.project.fictionalNotice,
    template: {
      name: source.discovery.template.name,
      version: source.discovery.template.version,
      status: source.discovery.template.status,
      confirmedAt: source.discovery.run.confirmedAt,
    },
    summary: {
      confirmedResponses: orderedResponses.filter(
        (response) => response.state === 'confirmed',
      ).length,
      clarificationCount: orderedResponses.filter(
        (response) => response.state === 'clarification-needed',
      ).length,
      requirementCount: requirements.length,
      uncoveredCount: requirements.filter(
        (requirement) => requirement.uncovered,
      ).length,
    },
    responses: orderedResponses,
    requirements,
  };
}
