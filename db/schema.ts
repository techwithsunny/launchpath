import { desc, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

import type { RedactedAuditSummary } from '../domain/contracts';
import type { SandboxSnapshot } from '../domain/demo-sandbox';
import type { HandoverExportRow } from '../domain/go-live-handover';
import type { PrivateIntegrationPlanFields } from '../domain/integration-readiness';
import type { ProjectTemplateContent } from '../domain/project-template';
import type { NoticeKind } from '../domain/workspace-access';

const identifier = (name: string) => text(name);
const occurredAt = (name: string) => timestamp(name, { withTimezone: true });
const mutableRecordColumns = () => ({
  createdAt: occurredAt('created_at').notNull().defaultNow(),
  updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

export const membershipRole = pgEnum('membership_role', [
  'owner',
  'implementation-lead',
  'contributor',
  'viewer',
]);

export const membershipStatus = pgEnum('membership_status', [
  'active',
  'suspended',
]);

export const projectTemplateStatus = pgEnum('project_template_status', [
  'draft',
  'published',
  'retired',
]);

export const projectPhase = pgEnum('project_phase', [
  'draft',
  'discovery',
  'design',
  'configure',
  'validate',
  'ready-for-go-live',
  'live',
  'adoption',
  'complete',
]);

export const milestoneStatus = pgEnum('milestone_status', [
  'planned',
  'on-track',
  'at-risk',
  'blocked',
  'complete',
]);

export const taskStatus = pgEnum('task_status', [
  'to-do',
  'in-progress',
  'blocked',
  'done',
]);

export const taskKind = pgEnum('task_kind', [
  'delivery',
  'customer-action',
  'decision',
]);

export const riskStatus = pgEnum('risk_status', [
  'open',
  'mitigating',
  'accepted',
  'closed',
]);

export const riskLevel = pgEnum('risk_level', [
  'low',
  'medium',
  'high',
  'critical',
]);

export const questionnaireTemplateStatus = pgEnum(
  'questionnaire_template_status',
  ['draft', 'published', 'retired'],
);

export const questionnaireResponseType = pgEnum('questionnaire_response_type', [
  'text',
  'single-choice',
  'multiple-choice',
  'number',
  'date',
  'evidence-reference',
]);

export const questionnaireRunStatus = pgEnum('questionnaire_run_status', [
  'draft',
  'submitted',
  'clarification-needed',
  'confirmed',
  'superseded',
]);

export const questionnaireResponseStatus = pgEnum(
  'questionnaire_response_status',
  ['draft', 'submitted', 'clarification-needed', 'confirmed', 'superseded'],
);

export const requirementPriority = pgEnum('requirement_priority', [
  'critical',
  'high',
  'medium',
  'low',
]);

export const requirementStatus = pgEnum('requirement_status', [
  'draft',
  'confirmed',
  'superseded',
]);

export const processMapStatus = pgEnum('process_map_status', [
  'draft',
  'confirmed',
  'superseded',
]);

export const processLane = pgEnum('process_lane', ['current', 'future']);

export const processRevisionKind = pgEnum('process_revision_kind', [
  'created',
  'reordered',
  'deleted',
]);

export const processRequirementContext = pgEnum('process_requirement_context', [
  'stage',
  'pain-point',
]);

export const scopeBaselineStatus = pgEnum('scope_baseline_status', [
  'draft',
  'published',
  'superseded',
]);

export const scopeItemType = pgEnum('scope_item_type', [
  'in-scope',
  'out-of-scope',
  'assumption',
  'dependency',
  'constraint',
]);

export const changeRequestStatus = pgEnum('change_request_status', [
  'proposed',
  'needs-information',
  'approved',
  'rejected',
  'superseded',
]);

export const impactLevel = pgEnum('impact_level', [
  'none',
  'low',
  'medium',
  'high',
  'critical',
]);

export const approvalOutcome = pgEnum('approval_outcome', [
  'approved',
  'rejected',
]);

export const configurationDecisionStatus = pgEnum(
  'configuration_decision_status',
  ['proposed', 'needs-information', 'approved', 'rejected', 'superseded'],
);

export const targetObjectStatus = pgEnum('target_object_status', [
  'draft',
  'published',
  'superseded',
]);

export const targetFieldType = pgEnum('target_field_type', [
  'boolean',
  'date',
  'decimal',
  'email',
  'reference',
  'text',
]);

export const dataUploadStatus = pgEnum('data_upload_status', [
  'pending',
  'validated',
  'delete-pending',
  'deleted',
  'expired',
  'rejected',
  'cleanup-failed',
]);

export const dataUploadCleanupOutcome = pgEnum('data_upload_cleanup_outcome', [
  'user-deleted',
  'expired',
  'rejected',
  'compensated',
]);

export const mappingSetStatus = pgEnum('mapping_set_status', [
  'draft',
  'published',
  'superseded',
]);

export const validationIssueSeverity = pgEnum('validation_issue_severity', [
  'warning',
  'error',
  'blocker',
]);

export const validationIssueDisposition = pgEnum(
  'validation_issue_disposition',
  ['open', 'mapping-fix', 'accepted-exception', 'resolved'],
);

export const authUsers = pgTable(
  'auth_users',
  {
    id: identifier('id').primaryKey(),
    name: varchar('name', { length: 160 }).notNull(),
    email: varchar('email', { length: 320 }).notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('auth_users_email_unique').on(table.email)],
);

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: identifier('id').primaryKey(),
    userId: identifier('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    expiresAt: occurredAt('expires_at').notNull(),
    ipAddress: varchar('ip_address', { length: 128 }),
    userAgent: text('user_agent'),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('auth_sessions_token_unique').on(table.token),
    index('auth_sessions_user_idx').on(table.userId),
  ],
);

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: identifier('id').primaryKey(),
    userId: identifier('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    accountId: varchar('account_id', { length: 320 }).notNull(),
    providerId: varchar('provider_id', { length: 160 }).notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: occurredAt('access_token_expires_at'),
    refreshTokenExpiresAt: occurredAt('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('auth_accounts_provider_account_unique').on(
      table.providerId,
      table.accountId,
    ),
    index('auth_accounts_user_idx').on(table.userId),
  ],
);

export const authVerifications = pgTable(
  'auth_verifications',
  {
    id: identifier('id').primaryKey(),
    identifier: varchar('identifier', { length: 320 }).notNull(),
    value: text('value').notNull(),
    expiresAt: occurredAt('expires_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [index('auth_verifications_identifier_idx').on(table.identifier)],
);

export const authRateLimits = pgTable(
  'auth_rate_limits',
  {
    id: identifier('id').primaryKey(),
    key: varchar('key', { length: 320 }).notNull(),
    count: integer('count').notNull(),
    lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
  },
  (table) => [uniqueIndex('auth_rate_limits_key_unique').on(table.key)],
);

export const users = pgTable(
  'users',
  {
    id: identifier('id').primaryKey(),
    authSubject: varchar('auth_subject', { length: 240 }),
    displayName: varchar('display_name', { length: 160 }).notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [
    uniqueIndex('users_auth_subject_unique').on(table.authSubject),
    check('users_version_positive', sql`${table.version} > 0`),
  ],
);

export const workspaces = pgTable(
  'workspaces',
  {
    id: identifier('id').primaryKey(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 160 }).notNull(),
    closedAt: occurredAt('closed_at'),
    ...mutableRecordColumns(),
  },
  (table) => [check('workspaces_version_positive', sql`${table.version} > 0`)],
);

export const workspaceMemberships = pgTable(
  'workspace_memberships',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: identifier('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: membershipRole('role').notNull(),
    status: membershipStatus('status').notNull().default('active'),
    ...mutableRecordColumns(),
  },
  (table) => [
    unique('workspace_memberships_workspace_user_unique').on(
      table.workspaceId,
      table.userId,
    ),
    unique('workspace_memberships_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    index('workspace_memberships_workspace_idx').on(table.workspaceId),
    check('workspace_memberships_version_positive', sql`${table.version} > 0`),
  ],
);

export const workspaceAccessEvents = pgTable(
  'workspace_access_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actorUserId: identifier('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** The member the change was about, when it was about one. */
    subjectUserId: identifier('subject_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    action: varchar('action', { length: 160 }).notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    afterSummary: jsonb('after_summary').$type<RedactedAuditSummary>(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('workspace_access_events_workspace_order_idx').on(
      table.workspaceId,
      table.occurredAt,
      table.id,
    ),
    check(
      'workspace_access_events_action_not_empty',
      sql`length(trim(${table.action})) > 0`,
    ),
  ],
);

/** Holds only a hash, so a copy of the database cannot be used to join. */
export const workspaceInvitations = pgTable(
  'workspace_invitations',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    role: membershipRole('role').notNull(),
    tokenDigest: varchar('token_digest', { length: 71 }).notNull(),
    createdByUserId: identifier('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: occurredAt('expires_at').notNull(),
    acceptedAt: occurredAt('accepted_at'),
    acceptedByUserId: identifier('accepted_by_user_id').references(
      () => users.id,
      { onDelete: 'restrict' },
    ),
    revokedAt: occurredAt('revoked_at'),
    createdAt: occurredAt('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('workspace_invitations_token_unique').on(table.tokenDigest),
    index('workspace_invitations_workspace_idx').on(
      table.workspaceId,
      table.createdAt,
    ),
    check(
      'workspace_invitations_token_sha256',
      sql`${table.tokenDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check('workspace_invitations_no_owner', sql`${table.role} <> 'owner'`),
    check(
      'workspace_invitations_expires_later',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
    check(
      'workspace_invitations_acceptance_pair',
      sql`(${table.acceptedAt} is null) = (${table.acceptedByUserId} is null)`,
    ),
    check(
      'workspace_invitations_one_ending',
      sql`${table.acceptedAt} is null or ${table.revokedAt} is null`,
    ),
  ],
);

export const projectTemplates = pgTable(
  'project_templates',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    slug: varchar('slug', { length: 80 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    description: text('description').notNull(),
    status: projectTemplateStatus('status').notNull().default('draft'),
    draftContent: jsonb('draft_content')
      .$type<ProjectTemplateContent>()
      .notNull(),
    latestPublishedVersion: integer('latest_published_version'),
    createdByUserId: identifier('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...mutableRecordColumns(),
  },
  (table) => [
    unique('project_templates_workspace_slug_unique').on(
      table.workspaceId,
      table.slug,
    ),
    unique('project_templates_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    index('project_templates_workspace_idx').on(table.workspaceId),
    check('project_templates_version_positive', sql`${table.version} > 0`),
    check(
      'project_templates_latest_version_positive',
      sql`${table.latestPublishedVersion} is null or ${table.latestPublishedVersion} > 0`,
    ),
  ],
);

export const projectTemplateVersions = pgTable(
  'project_template_versions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    templateId: identifier('template_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    description: text('description').notNull(),
    content: jsonb('content').$type<ProjectTemplateContent>().notNull(),
    publishedAt: occurredAt('published_at').notNull(),
    publishedByUserId: identifier('published_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'project_template_versions_workspace_template_fk',
      columns: [table.workspaceId, table.templateId],
      foreignColumns: [projectTemplates.workspaceId, projectTemplates.id],
    }).onDelete('cascade'),
    unique('project_template_versions_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    unique('project_template_versions_number_unique').on(
      table.workspaceId,
      table.templateId,
      table.versionNumber,
    ),
    index('project_template_versions_workspace_template_idx').on(
      table.workspaceId,
      table.templateId,
    ),
    check(
      'project_template_versions_number_positive',
      sql`${table.versionNumber} > 0`,
    ),
  ],
);

export const customers = pgTable(
  'customers',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    isFictional: boolean('is_fictional').notNull().default(false),
    ...mutableRecordColumns(),
  },
  (table) => [
    unique('customers_workspace_id_id_unique').on(table.workspaceId, table.id),
    index('customers_workspace_idx').on(table.workspaceId),
    check('customers_version_positive', sql`${table.version} > 0`),
  ],
);

export const implementationProjects = pgTable(
  'implementation_projects',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    customerId: identifier('customer_id').notNull(),
    slug: varchar('slug', { length: 80 }),
    name: varchar('name', { length: 200 }).notNull(),
    objective: text('objective').notNull(),
    phase: projectPhase('phase').notNull().default('draft'),
    targetGoLiveDate: date('target_go_live_date', { mode: 'string' }),
    sourceTemplateVersionId: identifier('source_template_version_id'),
    createdByUserId: identifier('created_by_user_id').references(
      () => users.id,
      { onDelete: 'restrict' },
    ),
    isCanonicalSeed: boolean('is_canonical_seed').notNull().default(false),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'implementation_projects_workspace_customer_fk',
      columns: [table.workspaceId, table.customerId],
      foreignColumns: [customers.workspaceId, customers.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'implementation_projects_workspace_template_version_fk',
      columns: [table.workspaceId, table.sourceTemplateVersionId],
      foreignColumns: [
        projectTemplateVersions.workspaceId,
        projectTemplateVersions.id,
      ],
    }).onDelete('restrict'),
    unique('implementation_projects_workspace_slug_unique').on(
      table.workspaceId,
      table.slug,
    ),
    unique('implementation_projects_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    index('implementation_projects_workspace_idx').on(table.workspaceId),
    check(
      'implementation_projects_version_positive',
      sql`${table.version} > 0`,
    ),
  ],
);

export const projectWorkstreams = pgTable(
  'project_workstreams',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    sortOrder: integer('sort_order').notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'project_workstreams_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('project_workstreams_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    unique('project_workstreams_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('project_workstreams_project_name_unique').on(
      table.projectId,
      table.name,
    ),
    check(
      'project_workstreams_sort_order_positive',
      sql`${table.sortOrder} > 0`,
    ),
    check('project_workstreams_version_positive', sql`${table.version} > 0`),
  ],
);

export const stakeholders = pgTable(
  'stakeholders',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    role: varchar('role', { length: 160 }).notNull(),
    organisation: varchar('organisation', { length: 200 }).notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'stakeholders_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('stakeholders_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    unique('stakeholders_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('stakeholders_workspace_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check('stakeholders_version_positive', sql`${table.version} > 0`),
  ],
);

export const milestones = pgTable(
  'milestones',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    status: milestoneStatus('status').notNull().default('planned'),
    targetDate: date('target_date', { mode: 'string' }).notNull(),
    forecastDate: date('forecast_date', { mode: 'string' }),
    actualDate: date('actual_date', { mode: 'string' }),
    ownerStakeholderId: identifier('owner_stakeholder_id'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'milestones_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'milestones_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('milestones_workspace_id_id_unique').on(table.workspaceId, table.id),
    unique('milestones_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('milestones_workspace_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check('milestones_version_positive', sql`${table.version} > 0`),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: identifier('project_id').notNull(),
    workstreamId: identifier('workstream_id'),
    title: varchar('title', { length: 240 }).notNull(),
    kind: taskKind('kind').notNull().default('delivery'),
    status: taskStatus('status').notNull().default('to-do'),
    dueDate: date('due_date', { mode: 'string' }),
    ownerStakeholderId: identifier('owner_stakeholder_id'),
    isBlocker: boolean('is_blocker').notNull().default(false),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'tasks_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'tasks_workspace_project_workstream_fk',
      columns: [table.workspaceId, table.projectId, table.workstreamId],
      foreignColumns: [
        projectWorkstreams.workspaceId,
        projectWorkstreams.projectId,
        projectWorkstreams.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'tasks_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('tasks_workspace_id_id_unique').on(table.workspaceId, table.id),
    unique('tasks_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('tasks_workspace_project_idx').on(table.workspaceId, table.projectId),
    check('tasks_version_positive', sql`${table.version} > 0`),
  ],
);

export const risks = pgTable(
  'risks',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: identifier('project_id').notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    status: riskStatus('status').notNull().default('open'),
    probability: smallint('probability').notNull(),
    impact: riskLevel('impact').notNull(),
    trigger: text('trigger'),
    mitigation: text('mitigation'),
    contingency: text('contingency'),
    ownerStakeholderId: identifier('owner_stakeholder_id'),
    dueDate: date('due_date', { mode: 'string' }),
    reviewDate: date('review_date', { mode: 'string' }),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'risks_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'risks_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('risks_workspace_id_id_unique').on(table.workspaceId, table.id),
    index('risks_workspace_project_idx').on(table.workspaceId, table.projectId),
    check('risks_probability_range', sql`${table.probability} between 1 and 5`),
    check('risks_version_positive', sql`${table.version} > 0`),
  ],
);

export const milestoneDependencies = pgTable(
  'milestone_dependencies',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    milestoneId: identifier('milestone_id').notNull(),
    dependsOnMilestoneId: identifier('depends_on_milestone_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'milestone_dependencies_scoped_milestone_fk',
      columns: [table.workspaceId, table.projectId, table.milestoneId],
      foreignColumns: [
        milestones.workspaceId,
        milestones.projectId,
        milestones.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'milestone_dependencies_scoped_parent_fk',
      columns: [table.workspaceId, table.projectId, table.dependsOnMilestoneId],
      foreignColumns: [
        milestones.workspaceId,
        milestones.projectId,
        milestones.id,
      ],
    }).onDelete('restrict'),
    unique('milestone_dependencies_edge_unique').on(
      table.milestoneId,
      table.dependsOnMilestoneId,
    ),
    check(
      'milestone_dependencies_not_self',
      sql`${table.milestoneId} <> ${table.dependsOnMilestoneId}`,
    ),
  ],
);

export const taskDependencies = pgTable(
  'task_dependencies',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    taskId: identifier('task_id').notNull(),
    dependsOnTaskId: identifier('depends_on_task_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'task_dependencies_scoped_task_fk',
      columns: [table.workspaceId, table.projectId, table.taskId],
      foreignColumns: [tasks.workspaceId, tasks.projectId, tasks.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'task_dependencies_scoped_parent_fk',
      columns: [table.workspaceId, table.projectId, table.dependsOnTaskId],
      foreignColumns: [tasks.workspaceId, tasks.projectId, tasks.id],
    }).onDelete('restrict'),
    unique('task_dependencies_edge_unique').on(
      table.taskId,
      table.dependsOnTaskId,
    ),
    check(
      'task_dependencies_not_self',
      sql`${table.taskId} <> ${table.dependsOnTaskId}`,
    ),
  ],
);

export const questionnaireTemplates = pgTable(
  'questionnaire_templates',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    versionNumber: integer('version_number').notNull(),
    status: questionnaireTemplateStatus('status').notNull().default('draft'),
    publishedAt: occurredAt('published_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    unique('questionnaire_templates_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    unique('questionnaire_templates_workspace_name_version_unique').on(
      table.workspaceId,
      table.name,
      table.versionNumber,
    ),
    check(
      'questionnaire_templates_version_number_positive',
      sql`${table.versionNumber} > 0`,
    ),
    check(
      'questionnaire_templates_version_positive',
      sql`${table.version} > 0`,
    ),
  ],
);

export const questionnaireQuestions = pgTable(
  'questionnaire_questions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    templateId: identifier('template_id').notNull(),
    section: varchar('section', { length: 120 }).notNull(),
    prompt: text('prompt').notNull(),
    responseType: questionnaireResponseType('response_type').notNull(),
    required: boolean('required').notNull().default(false),
    sortOrder: integer('sort_order').notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'questionnaire_questions_workspace_template_fk',
      columns: [table.workspaceId, table.templateId],
      foreignColumns: [
        questionnaireTemplates.workspaceId,
        questionnaireTemplates.id,
      ],
    }).onDelete('restrict'),
    unique('questionnaire_questions_workspace_id_id_unique').on(
      table.workspaceId,
      table.id,
    ),
    unique('questionnaire_questions_template_sort_unique').on(
      table.templateId,
      table.sortOrder,
    ),
    check('questionnaire_questions_sort_positive', sql`${table.sortOrder} > 0`),
    check(
      'questionnaire_questions_version_positive',
      sql`${table.version} > 0`,
    ),
  ],
);

export const questionnaireRuns = pgTable(
  'questionnaire_runs',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    templateId: identifier('template_id').notNull(),
    status: questionnaireRunStatus('status').notNull().default('draft'),
    startedAt: occurredAt('started_at').notNull(),
    confirmedAt: occurredAt('confirmed_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'questionnaire_runs_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'questionnaire_runs_workspace_template_fk',
      columns: [table.workspaceId, table.templateId],
      foreignColumns: [
        questionnaireTemplates.workspaceId,
        questionnaireTemplates.id,
      ],
    }).onDelete('restrict'),
    unique('questionnaire_runs_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('questionnaire_runs_workspace_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check('questionnaire_runs_version_positive', sql`${table.version} > 0`),
  ],
);

export const questionnaireResponses = pgTable(
  'questionnaire_responses',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    runId: identifier('run_id').notNull(),
    questionId: identifier('question_id').notNull(),
    respondentStakeholderId: identifier('respondent_stakeholder_id'),
    answer: text('answer').notNull(),
    status: questionnaireResponseStatus('status').notNull().default('draft'),
    clarification: text('clarification'),
    supersedesResponseId: identifier('supersedes_response_id'),
    respondedAt: occurredAt('responded_at').notNull(),
    confirmedAt: occurredAt('confirmed_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'questionnaire_responses_workspace_project_run_fk',
      columns: [table.workspaceId, table.projectId, table.runId],
      foreignColumns: [
        questionnaireRuns.workspaceId,
        questionnaireRuns.projectId,
        questionnaireRuns.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'questionnaire_responses_workspace_question_fk',
      columns: [table.workspaceId, table.questionId],
      foreignColumns: [
        questionnaireQuestions.workspaceId,
        questionnaireQuestions.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'questionnaire_responses_workspace_project_respondent_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.respondentStakeholderId,
      ],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('questionnaire_responses_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('questionnaire_responses_workspace_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check(
      'questionnaire_responses_version_positive',
      sql`${table.version} > 0`,
    ),
  ],
);

export const requirements = pgTable(
  'requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    statement: text('statement').notNull(),
    rationale: text('rationale').notNull(),
    sourceResponseId: identifier('source_response_id').notNull(),
    ownerStakeholderId: identifier('owner_stakeholder_id').notNull(),
    priority: requirementPriority('priority').notNull(),
    acceptanceCriteria: text('acceptance_criteria').notNull(),
    status: requirementStatus('status').notNull().default('draft'),
    tags: jsonb('tags').$type<readonly string[]>().notNull().default([]),
    uatCoverageCount: integer('uat_coverage_count').notNull().default(0),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'requirements_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'requirements_workspace_project_source_fk',
      columns: [table.workspaceId, table.projectId, table.sourceResponseId],
      foreignColumns: [
        questionnaireResponses.workspaceId,
        questionnaireResponses.projectId,
        questionnaireResponses.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'requirements_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('requirements_workspace_project_key_unique').on(
      table.workspaceId,
      table.projectId,
      table.key,
    ),
    unique('requirements_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('requirements_workspace_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check(
      'requirements_uat_coverage_nonnegative',
      sql`${table.uatCoverageCount} >= 0`,
    ),
    check('requirements_version_positive', sql`${table.version} > 0`),
  ],
);

export const processMaps = pgTable(
  'process_maps',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    versionNumber: integer('version_number').notNull(),
    status: processMapStatus('status').notNull().default('draft'),
    confirmedAt: occurredAt('confirmed_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'process_maps_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('process_maps_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('process_maps_project_name_version_unique').on(
      table.projectId,
      table.name,
      table.versionNumber,
    ),
    check(
      'process_maps_version_number_positive',
      sql`${table.versionNumber} > 0`,
    ),
    check('process_maps_version_positive', sql`${table.version} > 0`),
  ],
);

export const processSteps = pgTable(
  'process_steps',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    processMapId: identifier('process_map_id').notNull(),
    lane: processLane('lane').notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    actor: varchar('actor', { length: 160 }).notNull(),
    inputs: jsonb('inputs').$type<readonly string[]>().notNull().default([]),
    outputs: jsonb('outputs').$type<readonly string[]>().notNull().default([]),
    systems: jsonb('systems').$type<readonly string[]>().notNull().default([]),
    painPoints: jsonb('pain_points')
      .$type<readonly string[]>()
      .notNull()
      .default([]),
    futureStateNote: text('future_state_note').notNull(),
    sortOrder: integer('sort_order').notNull(),
    deletedAt: occurredAt('deleted_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'process_steps_workspace_project_map_fk',
      columns: [table.workspaceId, table.projectId, table.processMapId],
      foreignColumns: [
        processMaps.workspaceId,
        processMaps.projectId,
        processMaps.id,
      ],
    }).onDelete('restrict'),
    unique('process_steps_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('process_steps_map_lane_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.processMapId,
      table.lane,
      table.sortOrder,
    ),
    check('process_steps_sort_positive', sql`${table.sortOrder} > 0`),
    check('process_steps_version_positive', sql`${table.version} > 0`),
  ],
);

export const processStepRevisions = pgTable(
  'process_step_revisions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    processStepId: identifier('process_step_id').notNull(),
    revisionNumber: integer('revision_number').notNull(),
    changeKind: processRevisionKind('change_kind').notNull(),
    previousSortOrder: integer('previous_sort_order').notNull(),
    nextSortOrder: integer('next_sort_order').notNull(),
    snapshot: jsonb('snapshot')
      .$type<Readonly<Record<string, string>>>()
      .notNull(),
    reason: text('reason').notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'process_step_revisions_workspace_project_step_fk',
      columns: [table.workspaceId, table.projectId, table.processStepId],
      foreignColumns: [
        processSteps.workspaceId,
        processSteps.projectId,
        processSteps.id,
      ],
    }).onDelete('restrict'),
    unique('process_step_revisions_step_revision_unique').on(
      table.processStepId,
      table.revisionNumber,
    ),
    index('process_step_revisions_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
    check(
      'process_step_revisions_number_positive',
      sql`${table.revisionNumber} > 0`,
    ),
  ],
);

export const processStepRequirements = pgTable(
  'process_step_requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    processStepId: identifier('process_step_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    context: processRequirementContext('context').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'process_step_requirements_workspace_project_step_fk',
      columns: [table.workspaceId, table.projectId, table.processStepId],
      foreignColumns: [
        processSteps.workspaceId,
        processSteps.projectId,
        processSteps.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'process_step_requirements_workspace_project_requirement_fk',
      columns: [table.workspaceId, table.projectId, table.requirementId],
      foreignColumns: [
        requirements.workspaceId,
        requirements.projectId,
        requirements.id,
      ],
    }).onDelete('restrict'),
    unique('process_step_requirements_unique').on(
      table.processStepId,
      table.requirementId,
      table.context,
    ),
    index('process_step_requirements_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
  ],
);

export const scopeBaselines = pgTable(
  'scope_baselines',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    status: scopeBaselineStatus('status').notNull().default('draft'),
    previousBaselineId: identifier('previous_baseline_id'),
    publishedAt: occurredAt('published_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'scope_baselines_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('scope_baselines_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('scope_baselines_project_version_unique').on(
      table.projectId,
      table.versionNumber,
    ),
    check(
      'scope_baselines_version_number_positive',
      sql`${table.versionNumber} > 0`,
    ),
    check('scope_baselines_version_positive', sql`${table.version} > 0`),
  ],
);

export const scopeItems = pgTable(
  'scope_items',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    baselineId: identifier('baseline_id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    type: scopeItemType('type').notNull(),
    statement: text('statement').notNull(),
    ownerStakeholderId: identifier('owner_stakeholder_id'),
    ownerException: text('owner_exception'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'scope_items_workspace_project_baseline_fk',
      columns: [table.workspaceId, table.projectId, table.baselineId],
      foreignColumns: [
        scopeBaselines.workspaceId,
        scopeBaselines.projectId,
        scopeBaselines.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'scope_items_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('scope_items_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('scope_items_baseline_key_unique').on(table.baselineId, table.key),
    index('scope_items_project_baseline_idx').on(
      table.workspaceId,
      table.projectId,
      table.baselineId,
    ),
    check(
      'scope_items_in_scope_owner_or_exception',
      sql`${table.type} <> 'in-scope' OR ${table.ownerStakeholderId} IS NOT NULL OR length(trim(coalesce(${table.ownerException}, ''))) > 0`,
    ),
    check('scope_items_version_positive', sql`${table.version} > 0`),
  ],
);

export const scopeItemRequirements = pgTable(
  'scope_item_requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    scopeItemId: identifier('scope_item_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'scope_item_requirements_workspace_project_item_fk',
      columns: [table.workspaceId, table.projectId, table.scopeItemId],
      foreignColumns: [
        scopeItems.workspaceId,
        scopeItems.projectId,
        scopeItems.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'scope_item_requirements_workspace_project_requirement_fk',
      columns: [table.workspaceId, table.projectId, table.requirementId],
      foreignColumns: [
        requirements.workspaceId,
        requirements.projectId,
        requirements.id,
      ],
    }).onDelete('restrict'),
    unique('scope_item_requirements_unique').on(
      table.scopeItemId,
      table.requirementId,
    ),
    index('scope_item_requirements_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
  ],
);

export const changeRequests = pgTable(
  'change_requests',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    reason: text('reason').notNull(),
    scheduleImpactDays: integer('schedule_impact_days').notNull().default(0),
    effortImpact: impactLevel('effort_impact').notNull(),
    riskImpact: impactLevel('risk_impact').notNull(),
    status: changeRequestStatus('status').notNull().default('proposed'),
    sourceBaselineId: identifier('source_baseline_id').notNull(),
    resultingBaselineId: identifier('resulting_baseline_id'),
    ownerStakeholderId: identifier('owner_stakeholder_id').notNull(),
    decidedAt: occurredAt('decided_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'change_requests_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'change_requests_workspace_project_source_baseline_fk',
      columns: [table.workspaceId, table.projectId, table.sourceBaselineId],
      foreignColumns: [
        scopeBaselines.workspaceId,
        scopeBaselines.projectId,
        scopeBaselines.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'change_requests_workspace_project_result_baseline_fk',
      columns: [table.workspaceId, table.projectId, table.resultingBaselineId],
      foreignColumns: [
        scopeBaselines.workspaceId,
        scopeBaselines.projectId,
        scopeBaselines.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'change_requests_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('change_requests_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('change_requests_project_key_unique').on(table.projectId, table.key),
    check(
      'change_requests_approved_has_result',
      sql`${table.status} <> 'approved' OR (${table.resultingBaselineId} IS NOT NULL AND ${table.decidedAt} IS NOT NULL)`,
    ),
    check('change_requests_version_positive', sql`${table.version} > 0`),
  ],
);

export const approvalEvents = pgTable(
  'approval_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    subjectType: varchar('subject_type', { length: 80 }).notNull(),
    subjectId: identifier('subject_id').notNull(),
    actorStakeholderId: identifier('actor_stakeholder_id'),
    actorUserId: identifier('actor_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    outcome: approvalOutcome('outcome').notNull(),
    statement: text('statement').notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'approval_events_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'approval_events_workspace_project_actor_fk',
      columns: [table.workspaceId, table.projectId, table.actorStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    index('approval_events_project_subject_idx').on(
      table.workspaceId,
      table.projectId,
      table.subjectType,
      table.subjectId,
      table.occurredAt,
    ),
    check(
      'approval_events_actor_named',
      sql`num_nonnulls(${table.actorStakeholderId}, ${table.actorUserId}) = 1`,
    ),
    check(
      'approval_events_statement_not_empty',
      sql`length(trim(${table.statement})) > 0`,
    ),
  ],
);

export const configurationDecisions = pgTable(
  'configuration_decisions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    rationale: text('rationale').notNull(),
    selectedOption: varchar('selected_option', { length: 200 }),
    ownerStakeholderId: identifier('owner_stakeholder_id').notNull(),
    dueDate: date('due_date').notNull(),
    status: configurationDecisionStatus('status').notNull().default('proposed'),
    supersededByDecisionId: identifier('superseded_by_decision_id'),
    decidedAt: occurredAt('decided_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'configuration_decisions_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    foreignKey({
      name: 'configuration_decisions_workspace_project_owner_fk',
      columns: [table.workspaceId, table.projectId, table.ownerStakeholderId],
      foreignColumns: [
        stakeholders.workspaceId,
        stakeholders.projectId,
        stakeholders.id,
      ],
    }).onDelete('restrict'),
    unique('configuration_decisions_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('configuration_decisions_project_key_unique').on(
      table.projectId,
      table.key,
    ),
    index('configuration_decisions_project_status_due_idx').on(
      table.workspaceId,
      table.projectId,
      table.status,
      table.dueDate,
    ),
    check(
      'configuration_decisions_approved_complete',
      sql`${table.status} <> 'approved' OR (${table.selectedOption} IS NOT NULL AND length(trim(${table.selectedOption})) > 0 AND ${table.decidedAt} IS NOT NULL)`,
    ),
    check(
      'configuration_decisions_superseded_has_replacement',
      sql`${table.status} <> 'superseded' OR ${table.supersededByDecisionId} IS NOT NULL`,
    ),
    check(
      'configuration_decisions_version_positive',
      sql`${table.version} > 0`,
    ),
  ],
);

export const configurationDecisionOptions = pgTable(
  'configuration_decision_options',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    decisionId: identifier('decision_id').notNull(),
    label: varchar('label', { length: 200 }).notNull(),
    description: text('description').notNull(),
    selected: boolean('selected').notNull().default(false),
    sortOrder: integer('sort_order').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'configuration_decision_options_workspace_project_decision_fk',
      columns: [table.workspaceId, table.projectId, table.decisionId],
      foreignColumns: [
        configurationDecisions.workspaceId,
        configurationDecisions.projectId,
        configurationDecisions.id,
      ],
    }).onDelete('restrict'),
    unique('configuration_decision_options_decision_label_unique').on(
      table.decisionId,
      table.label,
    ),
    unique('configuration_decision_options_decision_order_unique').on(
      table.decisionId,
      table.sortOrder,
    ),
    check(
      'configuration_decision_options_sort_positive',
      sql`${table.sortOrder} > 0`,
    ),
  ],
);

export const configurationDecisionRequirements = pgTable(
  'configuration_decision_requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    decisionId: identifier('decision_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'configuration_decision_requirements_workspace_project_decision_fk',
      columns: [table.workspaceId, table.projectId, table.decisionId],
      foreignColumns: [
        configurationDecisions.workspaceId,
        configurationDecisions.projectId,
        configurationDecisions.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'configuration_decision_requirements_workspace_project_requirement_fk',
      columns: [table.workspaceId, table.projectId, table.requirementId],
      foreignColumns: [
        requirements.workspaceId,
        requirements.projectId,
        requirements.id,
      ],
    }).onDelete('restrict'),
    unique('configuration_decision_requirements_unique').on(
      table.decisionId,
      table.requirementId,
    ),
    index('configuration_decision_requirements_project_idx').on(
      table.workspaceId,
      table.projectId,
    ),
  ],
);

export const targetObjects = pgTable(
  'target_objects',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    key: varchar('key', { length: 80 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    versionNumber: integer('version_number').notNull(),
    status: targetObjectStatus('status').notNull(),
    publishedAt: occurredAt('published_at'),
    supersededAt: occurredAt('superseded_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'target_objects_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('target_objects_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('target_objects_project_key_version_unique').on(
      table.projectId,
      table.key,
      table.versionNumber,
    ),
    uniqueIndex('target_objects_one_published_key_idx')
      .on(table.workspaceId, table.projectId, table.key)
      .where(sql`${table.status} = 'published'`),
    check('target_objects_version_positive', sql`${table.versionNumber} > 0`),
    check('target_objects_record_version_positive', sql`${table.version} > 0`),
    check(
      'target_objects_lifecycle_timestamps',
      sql`(${table.status} = 'draft' and ${table.publishedAt} is null and ${table.supersededAt} is null) or (${table.status} = 'published' and ${table.publishedAt} is not null and ${table.supersededAt} is null) or (${table.status} = 'superseded' and ${table.publishedAt} is not null and ${table.supersededAt} is not null)`,
    ),
  ],
);

export const targetFields = pgTable(
  'target_fields',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    targetObjectId: identifier('target_object_id').notNull(),
    key: varchar('key', { length: 100 }).notNull(),
    label: varchar('label', { length: 160 }).notNull(),
    dataType: targetFieldType('data_type').notNull(),
    required: boolean('required').notNull().default(false),
    referenceObjectKey: varchar('reference_object_key', { length: 80 }),
    validationPolicy: jsonb('validation_policy')
      .$type<{
        version: 1;
        unique: boolean;
        relationshipRequiredField: string | null;
        notEqualField: string | null;
      }>()
      .notNull()
      .default({
        version: 1,
        unique: false,
        relationshipRequiredField: null,
        notEqualField: null,
      }),
    sortOrder: integer('sort_order').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'target_fields_workspace_project_object_fk',
      columns: [table.workspaceId, table.projectId, table.targetObjectId],
      foreignColumns: [
        targetObjects.workspaceId,
        targetObjects.projectId,
        targetObjects.id,
      ],
    }).onDelete('restrict'),
    unique('target_fields_object_key_unique').on(
      table.targetObjectId,
      table.key,
    ),
    unique('target_fields_object_order_unique').on(
      table.targetObjectId,
      table.sortOrder,
    ),
    check('target_fields_sort_positive', sql`${table.sortOrder} > 0`),
    check(
      'target_fields_reference_target',
      sql`${table.dataType} <> 'reference' OR ${table.referenceObjectKey} IS NOT NULL`,
    ),
  ],
);

export const dataSources = pgTable(
  'data_sources',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    format: varchar('format', { length: 20 }).notNull(),
    isSynthetic: boolean('is_synthetic').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'data_sources_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('data_sources_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check('data_sources_csv_only', sql`${table.format} = 'csv'`),
    check('data_sources_synthetic_only', sql`${table.isSynthetic} = true`),
  ],
);

export const dataUploads = pgTable(
  'data_uploads',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    dataSourceId: identifier('data_source_id').notNull(),
    createdByUserId: identifier('created_by_user_id').references(
      () => users.id,
      { onDelete: 'restrict' },
    ),
    safeFilename: varchar('safe_filename', { length: 120 }),
    storageKey: varchar('storage_key', { length: 160 }),
    mimeType: varchar('mime_type', { length: 80 }),
    byteSize: integer('byte_size').notNull(),
    rowCount: integer('row_count'),
    columnCount: integer('column_count'),
    checksum: varchar('checksum', { length: 80 }),
    expiresAt: occurredAt('expires_at').notNull(),
    grantExpiresAt: occurredAt('grant_expires_at'),
    validationClaimId: identifier('validation_claim_id'),
    validationLeaseExpiresAt: occurredAt('validation_lease_expires_at'),
    syntheticDataDeclared: boolean('synthetic_data_declared').notNull(),
    processingAuthorityDeclared: boolean('processing_authority_declared')
      .notNull()
      .default(false),
    status: dataUploadStatus('status').notNull().default('pending'),
    lifecycleOutcome: varchar('lifecycle_outcome', { length: 80 })
      .notNull()
      .default('reserved'),
    cleanupOutcome: dataUploadCleanupOutcome('cleanup_outcome'),
    cleanupNotBefore: occurredAt('cleanup_not_before'),
    validatedAt: occurredAt('validated_at'),
    deleteRequestedAt: occurredAt('delete_requested_at'),
    deletedAt: occurredAt('deleted_at'),
    lastCleanupAttemptAt: occurredAt('last_cleanup_attempt_at'),
    cleanupAttempts: integer('cleanup_attempts').notNull().default(0),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'data_uploads_workspace_project_source_fk',
      columns: [table.workspaceId, table.projectId, table.dataSourceId],
      foreignColumns: [
        dataSources.workspaceId,
        dataSources.projectId,
        dataSources.id,
      ],
    }).onDelete('restrict'),
    unique('data_uploads_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('data_uploads_storage_key_unique').on(table.storageKey),
    index('data_uploads_identity_rate_idx').on(
      table.createdByUserId,
      table.createdAt,
    ),
    index('data_uploads_workspace_rate_idx').on(
      table.workspaceId,
      table.createdAt,
    ),
    index('data_uploads_project_expiry_idx').on(
      table.workspaceId,
      table.projectId,
      table.expiresAt,
    ),
    index('data_uploads_cleanup_queue_idx').on(
      table.status,
      table.cleanupNotBefore,
      table.lastCleanupAttemptAt,
    ),
    check('data_uploads_size_positive', sql`${table.byteSize} > 0`),
    check(
      'data_uploads_rows_positive',
      sql`${table.rowCount} is null or ${table.rowCount} > 0`,
    ),
    check(
      'data_uploads_columns_positive',
      sql`${table.columnCount} is null or ${table.columnCount} > 0`,
    ),
    check(
      'data_uploads_synthetic_declared',
      sql`${table.syntheticDataDeclared} = true`,
    ),
    check(
      'data_uploads_authority_declared',
      sql`${table.processingAuthorityDeclared} = true`,
    ),
    check(
      'data_uploads_checksum_sha256',
      sql`${table.checksum} is null or ${table.checksum} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'data_uploads_storage_key_opaque',
      sql`${table.storageKey} is null or ${table.storageKey} ~ '^(upl_[0-9a-f]{32}|stored_object_[0-9a-f]{16})$'`,
    ),
    check(
      'data_uploads_cleanup_attempts_nonnegative',
      sql`${table.cleanupAttempts} >= 0`,
    ),
    check('data_uploads_version_positive', sql`${table.version} > 0`),
    check(
      'data_uploads_hosted_grant_expiry',
      sql`${table.createdByUserId} is null or ${table.grantExpiresAt} is not null`,
    ),
    check(
      'data_uploads_cleanup_metadata',
      sql`${table.status} not in ('delete-pending', 'cleanup-failed') or (${table.cleanupOutcome} is not null and ${table.cleanupNotBefore} is not null)`,
    ),
    check(
      'data_uploads_validation_lease_pair',
      sql`((${table.validationClaimId} is null) = (${table.validationLeaseExpiresAt} is null)) and (${table.validationClaimId} is null or ${table.status} = 'pending')`,
    ),
  ],
);

export const mappingSets = pgTable(
  'mapping_sets',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    targetObjectId: identifier('target_object_id').notNull(),
    dataUploadId: identifier('data_upload_id'),
    uploadChecksum: varchar('upload_checksum', { length: 80 }),
    name: varchar('name', { length: 160 }).notNull().default('Mapping set'),
    versionNumber: integer('version_number').notNull(),
    status: mappingSetStatus('status').notNull(),
    publishedAt: occurredAt('published_at'),
    supersededAt: occurredAt('superseded_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'mapping_sets_workspace_project_object_fk',
      columns: [table.workspaceId, table.projectId, table.targetObjectId],
      foreignColumns: [
        targetObjects.workspaceId,
        targetObjects.projectId,
        targetObjects.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'mapping_sets_workspace_project_upload_fk',
      columns: [table.workspaceId, table.projectId, table.dataUploadId],
      foreignColumns: [
        dataUploads.workspaceId,
        dataUploads.projectId,
        dataUploads.id,
      ],
    }).onDelete('restrict'),
    unique('mapping_sets_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('mapping_sets_object_version_unique').on(
      table.targetObjectId,
      table.versionNumber,
    ),
    uniqueIndex('mapping_sets_one_published_upload_idx')
      .on(
        table.workspaceId,
        table.projectId,
        table.targetObjectId,
        table.dataUploadId,
      )
      .where(sql`${table.status} = 'published'`),
    check('mapping_sets_version_positive', sql`${table.versionNumber} > 0`),
    check('mapping_sets_record_version_positive', sql`${table.version} > 0`),
    check(
      'mapping_sets_upload_lineage_pair',
      sql`(${table.dataUploadId} is null) = (${table.uploadChecksum} is null)`,
    ),
    check(
      'mapping_sets_upload_checksum_sha256',
      sql`${table.uploadChecksum} is null or ${table.uploadChecksum} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'mapping_sets_lifecycle_timestamps',
      sql`(${table.status} = 'draft' and ${table.publishedAt} is null and ${table.supersededAt} is null) or (${table.status} = 'published' and ${table.publishedAt} is not null and ${table.supersededAt} is null) or (${table.status} = 'superseded' and ${table.publishedAt} is not null and ${table.supersededAt} is not null)`,
    ),
  ],
);

export const mappingRules = pgTable(
  'mapping_rules',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    mappingSetId: identifier('mapping_set_id').notNull(),
    targetFieldKey: varchar('target_field_key', { length: 100 }).notNull(),
    ruleKind: varchar('rule_kind', { length: 40 }).notNull(),
    configuration: jsonb('configuration').notNull(),
    sortOrder: integer('sort_order').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'mapping_rules_workspace_project_set_fk',
      columns: [table.workspaceId, table.projectId, table.mappingSetId],
      foreignColumns: [
        mappingSets.workspaceId,
        mappingSets.projectId,
        mappingSets.id,
      ],
    }).onDelete('restrict'),
    unique('mapping_rules_set_target_unique').on(
      table.mappingSetId,
      table.targetFieldKey,
    ),
    unique('mapping_rules_set_order_unique').on(
      table.mappingSetId,
      table.sortOrder,
    ),
    check('mapping_rules_sort_positive', sql`${table.sortOrder} > 0`),
    check(
      'mapping_rules_kind_supported',
      sql`${table.ruleKind} IN ('copy','rename','fixed','date','enum','concatenate','split','trim','case','lookup')`,
    ),
  ],
);

export const validationRuns = pgTable(
  'validation_runs',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    mappingSetId: identifier('mapping_set_id').notNull(),
    dataUploadId: identifier('data_upload_id'),
    uploadChecksum: varchar('upload_checksum', { length: 80 }),
    uploadRecordVersion: integer('upload_record_version'),
    targetObjectId: identifier('target_object_id'),
    targetSchemaVersion: integer('target_schema_version'),
    targetSchemaRecordVersion: integer('target_schema_record_version'),
    mappingSetVersion: integer('mapping_set_version'),
    mappingRecordVersion: integer('mapping_record_version'),
    transformPolicyVersion: integer('transform_policy_version'),
    validationPolicyVersion: integer('validation_policy_version'),
    validatorVersion: integer('validator_version').notNull(),
    configuredLimits: jsonb('configured_limits'),
    actorUserId: identifier('actor_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    inputRows: integer('input_rows').notNull(),
    durationMs: integer('duration_ms').notNull(),
    executedAt: occurredAt('executed_at').notNull(),
    completedAt: occurredAt('completed_at'),
    evidenceDigest: varchar('evidence_digest', { length: 71 }),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'validation_runs_workspace_project_mapping_fk',
      columns: [table.workspaceId, table.projectId, table.mappingSetId],
      foreignColumns: [
        mappingSets.workspaceId,
        mappingSets.projectId,
        mappingSets.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'validation_runs_workspace_project_upload_fk',
      columns: [table.workspaceId, table.projectId, table.dataUploadId],
      foreignColumns: [
        dataUploads.workspaceId,
        dataUploads.projectId,
        dataUploads.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'validation_runs_workspace_project_target_fk',
      columns: [table.workspaceId, table.projectId, table.targetObjectId],
      foreignColumns: [
        targetObjects.workspaceId,
        targetObjects.projectId,
        targetObjects.id,
      ],
    }).onDelete('restrict'),
    unique('validation_runs_workspace_project_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('validation_runs_workspace_project_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.executedAt,
      table.id,
    ),
    check(
      'validation_runs_version_positive',
      sql`${table.validatorVersion} > 0`,
    ),
    check(
      'validation_runs_rows_bounded',
      sql`${table.inputRows} >= 0 AND ${table.inputRows} <= 20000`,
    ),
    check(
      'validation_runs_duration_non_negative',
      sql`${table.durationMs} >= 0`,
    ),
    check(
      'validation_runs_private_lineage_complete',
      sql`${table.actorUserId} is null or (${table.dataUploadId} is not null and ${table.uploadChecksum} is not null and ${table.uploadRecordVersion} > 0 and ${table.targetObjectId} is not null and ${table.targetSchemaVersion} > 0 and ${table.targetSchemaRecordVersion} > 0 and ${table.mappingSetVersion} > 0 and ${table.mappingRecordVersion} > 0 and ${table.transformPolicyVersion} > 0 and ${table.validationPolicyVersion} > 0 and ${table.configuredLimits} is not null and ${table.completedAt} is not null and ${table.evidenceDigest} is not null)`,
    ),
    check(
      'validation_runs_upload_checksum_sha256',
      sql`${table.uploadChecksum} is null or ${table.uploadChecksum} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'validation_runs_evidence_digest_sha256',
      sql`${table.evidenceDigest} is null or ${table.evidenceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'validation_runs_completed_after_start',
      sql`${table.completedAt} is null or ${table.completedAt} >= ${table.executedAt}`,
    ),
  ],
);

export const validationRules = pgTable(
  'validation_rules',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    validationRunId: identifier('validation_run_id').notNull(),
    fieldKey: varchar('field_key', { length: 100 }).notNull(),
    ruleKind: varchar('rule_kind', { length: 40 }).notNull(),
    severity: validationIssueSeverity('severity').notNull(),
    configuration: jsonb('configuration').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'validation_rules_workspace_project_run_fk',
      columns: [table.workspaceId, table.projectId, table.validationRunId],
      foreignColumns: [
        validationRuns.workspaceId,
        validationRuns.projectId,
        validationRuns.id,
      ],
    }).onDelete('restrict'),
    unique('validation_rules_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.validationRunId,
      table.id,
    ),
    check(
      'validation_rules_kind_supported',
      sql`${table.ruleKind} IN ('required','type','format','enum','uniqueness','reference','relationship','business-rule','transform')`,
    ),
  ],
);

export const validationIssues = pgTable(
  'validation_issues',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    validationRunId: identifier('validation_run_id').notNull(),
    validationRuleId: identifier('validation_rule_id').notNull(),
    rowNumber: integer('row_number').notNull(),
    fieldKey: varchar('field_key', { length: 100 }).notNull(),
    severity: validationIssueSeverity('severity').notNull(),
    disposition: validationIssueDisposition('disposition').notNull(),
    safePreview: varchar('safe_preview', { length: 121 }).notNull(),
    message: text('message').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'validation_issues_workspace_project_run_fk',
      columns: [table.workspaceId, table.projectId, table.validationRunId],
      foreignColumns: [
        validationRuns.workspaceId,
        validationRuns.projectId,
        validationRuns.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'validation_issues_workspace_project_rule_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.validationRunId,
        table.validationRuleId,
      ],
      foreignColumns: [
        validationRules.workspaceId,
        validationRules.projectId,
        validationRules.validationRunId,
        validationRules.id,
      ],
    }).onDelete('restrict'),
    index('validation_issues_filter_idx').on(
      table.workspaceId,
      table.projectId,
      table.severity,
      table.disposition,
    ),
    index('validation_issues_scoped_run_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.validationRunId,
      table.rowNumber,
      table.fieldKey,
      table.id,
    ),
    check('validation_issues_row_positive', sql`${table.rowNumber} > 0`),
  ],
);

export const migrationPreviews = pgTable(
  'migration_previews',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    validationRunId: identifier('validation_run_id').notNull(),
    sourceChecksum: varchar('source_checksum', { length: 80 }).notNull(),
    targetSchemaVersion: integer('target_schema_version').notNull(),
    mappingSetVersion: integer('mapping_set_version').notNull(),
    validatorVersion: integer('validator_version').notNull(),
    inputRows: integer('input_rows').notNull(),
    acceptedRows: integer('accepted_rows').notNull(),
    rejectedRows: integer('rejected_rows').notNull(),
    skippedRows: integer('skipped_rows').notNull(),
    duplicateRows: integer('duplicate_rows').notNull(),
    warningRows: integer('warning_rows').notNull(),
    exceptionRows: integer('exception_rows').notNull().default(0),
    blockingIssueRows: integer('blocking_issue_rows').notNull().default(0),
    evidenceDigest: varchar('evidence_digest', { length: 71 }),
    exceptions: jsonb('exceptions').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'migration_previews_workspace_project_validation_fk',
      columns: [table.workspaceId, table.projectId, table.validationRunId],
      foreignColumns: [
        validationRuns.workspaceId,
        validationRuns.projectId,
        validationRuns.id,
      ],
    }).onDelete('restrict'),
    unique('migration_previews_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('migration_previews_scoped_run_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
      table.validationRunId,
    ),
    unique('migration_previews_validation_run_unique').on(
      table.workspaceId,
      table.projectId,
      table.validationRunId,
    ),
    check(
      'migration_previews_reconciled',
      sql`${table.inputRows} = ${table.acceptedRows} + ${table.rejectedRows} + ${table.skippedRows}`,
    ),
    check(
      'migration_previews_versions_positive',
      sql`${table.targetSchemaVersion} > 0 AND ${table.mappingSetVersion} > 0 AND ${table.validatorVersion} > 0`,
    ),
    check(
      'migration_previews_counts_non_negative',
      sql`${table.inputRows} >= 0 AND ${table.acceptedRows} >= 0 AND ${table.rejectedRows} >= 0 AND ${table.skippedRows} >= 0 AND ${table.duplicateRows} >= 0 AND ${table.warningRows} >= 0 AND ${table.exceptionRows} >= 0 AND ${table.blockingIssueRows} >= 0`,
    ),
    check(
      'migration_previews_annotations_bounded',
      sql`${table.duplicateRows} <= ${table.inputRows} AND ${table.warningRows} <= ${table.inputRows} AND ${table.exceptionRows} <= ${table.inputRows} AND ${table.blockingIssueRows} <= ${table.rejectedRows}`,
    ),
    check(
      'migration_previews_evidence_digest_sha256',
      sql`${table.evidenceDigest} is null or ${table.evidenceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
  ],
);

export const migrationPreviewDecisions = pgTable(
  'migration_preview_decisions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    previewId: identifier('preview_id').notNull(),
    validationRunId: identifier('validation_run_id'),
    outcome: approvalOutcome('outcome').notNull(),
    actorUserId: identifier('actor_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    actorRole: varchar('actor_role', { length: 80 }).notNull(),
    statement: text('statement').notNull(),
    decidedAt: occurredAt('decided_at').notNull(),
    evidenceDigest: varchar('evidence_digest', { length: 71 }),
    eligibleForSimulatedImport: boolean('eligible_for_simulated_import')
      .notNull()
      .default(false),
    evidence: jsonb('evidence').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'migration_preview_decisions_scoped_preview_fk',
      columns: [table.workspaceId, table.projectId, table.previewId],
      foreignColumns: [
        migrationPreviews.workspaceId,
        migrationPreviews.projectId,
        migrationPreviews.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'migration_preview_decisions_scoped_validation_fk',
      columns: [table.workspaceId, table.projectId, table.validationRunId],
      foreignColumns: [
        validationRuns.workspaceId,
        validationRuns.projectId,
        validationRuns.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'migration_preview_decisions_preview_run_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.previewId,
        table.validationRunId,
      ],
      foreignColumns: [
        migrationPreviews.workspaceId,
        migrationPreviews.projectId,
        migrationPreviews.id,
        migrationPreviews.validationRunId,
      ],
    }).onDelete('restrict'),
    unique('migration_preview_decisions_preview_unique').on(table.previewId),
    unique('migration_preview_decisions_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'migration_preview_decisions_statement_not_empty',
      sql`length(btrim(${table.statement})) >= 12`,
    ),
    check(
      'migration_preview_decisions_eligibility_approved_only',
      sql`${table.eligibleForSimulatedImport} = false or ${table.outcome} = 'approved'`,
    ),
    check(
      'migration_preview_decisions_evidence_digest_sha256',
      sql`${table.evidenceDigest} is null or ${table.evidenceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'migration_preview_decisions_private_lineage_pair',
      sql`(${table.validationRunId} is null and ${table.actorUserId} is null and ${table.evidenceDigest} is null) or (${table.validationRunId} is not null and ${table.actorUserId} is not null and ${table.evidenceDigest} is not null)`,
    ),
  ],
);

export const simulatedImportRuns = pgTable(
  'simulated_import_runs',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    previewId: identifier('preview_id').notNull(),
    decisionId: identifier('decision_id').notNull(),
    validationRunId: identifier('validation_run_id').notNull(),
    dataUploadId: identifier('data_upload_id').notNull(),
    uploadChecksum: varchar('upload_checksum', { length: 71 }).notNull(),
    uploadRecordVersion: integer('upload_record_version').notNull(),
    targetObjectId: identifier('target_object_id').notNull(),
    targetSchemaVersion: integer('target_schema_version').notNull(),
    targetSchemaRecordVersion: integer(
      'target_schema_record_version',
    ).notNull(),
    mappingSetId: identifier('mapping_set_id').notNull(),
    mappingSetVersion: integer('mapping_set_version').notNull(),
    mappingRecordVersion: integer('mapping_record_version').notNull(),
    transformPolicyVersion: integer('transform_policy_version').notNull(),
    validationPolicyVersion: integer('validation_policy_version').notNull(),
    validatorVersion: integer('validator_version').notNull(),
    configuredLimits: jsonb('configured_limits').notNull(),
    inputRows: integer('input_rows').notNull(),
    simulatedRows: integer('simulated_rows').notNull(),
    skippedRows: integer('skipped_rows').notNull(),
    policyVersion: integer('policy_version').notNull(),
    resultVersion: integer('result_version').notNull(),
    outcome: varchar('outcome', { length: 30 }).notNull(),
    evidenceDigest: varchar('evidence_digest', { length: 71 }).notNull(),
    actorUserId: identifier('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    startedAt: occurredAt('started_at').notNull(),
    completedAt: occurredAt('completed_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'simulated_import_runs_scoped_decision_fk',
      columns: [table.workspaceId, table.projectId, table.decisionId],
      foreignColumns: [
        migrationPreviewDecisions.workspaceId,
        migrationPreviewDecisions.projectId,
        migrationPreviewDecisions.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'simulated_import_runs_scoped_preview_fk',
      columns: [table.workspaceId, table.projectId, table.previewId],
      foreignColumns: [
        migrationPreviews.workspaceId,
        migrationPreviews.projectId,
        migrationPreviews.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'simulated_import_runs_scoped_validation_fk',
      columns: [table.workspaceId, table.projectId, table.validationRunId],
      foreignColumns: [
        validationRuns.workspaceId,
        validationRuns.projectId,
        validationRuns.id,
      ],
    }).onDelete('restrict'),
    unique('simulated_import_runs_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('simulated_import_runs_preview_unique').on(table.previewId),
    unique('simulated_import_runs_decision_unique').on(table.decisionId),
    index('simulated_import_runs_scope_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.completedAt,
      table.id,
    ),
    check(
      'simulated_import_runs_versions_pinned',
      sql`${table.uploadRecordVersion} > 0 AND ${table.targetSchemaVersion} > 0 AND ${table.targetSchemaRecordVersion} > 0 AND ${table.mappingSetVersion} > 0 AND ${table.mappingRecordVersion} > 0 AND ${table.transformPolicyVersion} = 1 AND ${table.validationPolicyVersion} = 1 AND ${table.validatorVersion} = 1 AND ${table.policyVersion} = 1 AND ${table.resultVersion} = 1`,
    ),
    check(
      'simulated_import_runs_counts_balanced',
      sql`${table.inputRows} >= 0 AND ${table.simulatedRows} >= 0 AND ${table.skippedRows} >= 0 AND ${table.inputRows} = ${table.simulatedRows} + ${table.skippedRows}`,
    ),
    check(
      'simulated_import_runs_digests_sha256',
      sql`${table.uploadChecksum} ~ '^sha256:[0-9a-f]{64}$' AND ${table.evidenceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'simulated_import_runs_completed_only',
      sql`${table.outcome} = 'completed' AND ${table.completedAt} >= ${table.startedAt}`,
    ),
  ],
);

export const interimExports = pgTable(
  'interim_exports',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    kind: varchar('kind', { length: 40 }).notNull(),
    status: varchar('status', { length: 40 }).notNull(),
    projectVersion: integer('project_version').notNull(),
    formatVersion: integer('format_version').notNull(),
    recordLimit: integer('record_limit').notNull(),
    byteLimit: integer('byte_limit').notNull(),
    recordCount: integer('record_count').notNull(),
    byteCount: integer('byte_count').notNull(),
    safeFilename: varchar('safe_filename', { length: 160 }).notNull(),
    storageKey: varchar('storage_key', { length: 36 }).notNull(),
    downloadReferenceDigest: varchar('download_reference_digest', {
      length: 71,
    }).notNull(),
    artifactChecksum: varchar('artifact_checksum', { length: 71 }).notNull(),
    sourceSnapshot: jsonb('source_snapshot').notNull(),
    sourceDigest: varchar('source_digest', { length: 71 }).notNull(),
    actorUserId: identifier('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    generatedAt: occurredAt('generated_at').notNull(),
    expiresAt: occurredAt('expires_at').notNull(),
    revokedAt: occurredAt('revoked_at'),
    deleteRequestedAt: occurredAt('delete_requested_at'),
    deletedAt: occurredAt('deleted_at'),
    lastCleanupAttemptAt: occurredAt('last_cleanup_attempt_at'),
    cleanupAttempts: integer('cleanup_attempts').notNull().default(0),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'interim_exports_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('restrict'),
    unique('interim_exports_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('interim_exports_storage_key_unique').on(table.storageKey),
    unique('interim_exports_download_reference_digest_unique').on(
      table.downloadReferenceDigest,
    ),
    index('interim_exports_scope_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.generatedAt,
      table.id,
    ),
    index('interim_exports_rate_idx').on(
      table.workspaceId,
      table.actorUserId,
      table.generatedAt,
    ),
    index('interim_exports_cleanup_queue_idx').on(
      table.status,
      table.expiresAt,
      table.lastCleanupAttemptAt,
    ),
    check(
      'interim_exports_kind_supported',
      sql`${table.kind} IN ('data-evidence','integration-evidence')`,
    ),
    check(
      'interim_exports_status_supported',
      sql`${table.status} IN ('reserved','available','revoked','delete-pending','deleted','expired','cleanup-failed')`,
    ),
    check(
      'interim_exports_limits_pinned',
      sql`${table.projectVersion} > 0 AND ${table.formatVersion} = 1 AND ${table.recordLimit} = 500 AND ${table.byteLimit} = 524288 AND ${table.recordCount} >= 0 AND ${table.recordCount} <= ${table.recordLimit} AND ${table.byteCount} > 0 AND ${table.byteCount} <= ${table.byteLimit}`,
    ),
    check(
      'interim_exports_safe_identifiers',
      sql`${table.storageKey} ~ '^exp_[0-9a-f]{32}$' AND ${table.downloadReferenceDigest} ~ '^sha256:[0-9a-f]{64}$' AND ${table.safeFilename} ~ '^launchpath-fictional-(data-evidence|integration-evidence)-[0-9]{8}T[0-9]{6}Z[.]csv$'`,
    ),
    check(
      'interim_exports_digests_sha256',
      sql`${table.artifactChecksum} ~ '^sha256:[0-9a-f]{64}$' AND ${table.sourceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'interim_exports_lifecycle_times',
      sql`${table.expiresAt} > ${table.generatedAt} AND (${table.status} NOT IN ('reserved','available') OR (${table.revokedAt} IS NULL AND ${table.deleteRequestedAt} IS NULL AND ${table.deletedAt} IS NULL)) AND (${table.status} <> 'revoked' OR ${table.revokedAt} IS NOT NULL) AND (${table.status} NOT IN ('delete-pending','cleanup-failed') OR ${table.deleteRequestedAt} IS NOT NULL) AND (${table.status} NOT IN ('deleted','expired') OR ${table.deletedAt} IS NOT NULL)`,
    ),
    check('interim_exports_version_positive', sql`${table.version} > 0`),
  ],
);

export const integrations = pgTable(
  'integrations',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    kind: varchar('kind', { length: 30 }).notNull(),
    critical: boolean('critical').notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    fixtureVersion: integer('fixture_version').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'integrations_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('integrations_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'integrations_kind_supported',
      sql`${table.kind} IN ('api','webhook','file-transfer','identity')`,
    ),
    check(
      'integrations_fixture_version_positive',
      sql`${table.fixtureVersion} > 0`,
    ),
  ],
);

export const integrationReadinessChecks = pgTable(
  'integration_readiness_checks',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    integrationId: identifier('integration_id').notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    required: boolean('required').notNull(),
    passed: boolean('passed').notNull(),
    evidence: text('evidence').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'integration_checks_scoped_integration_fk',
      columns: [table.workspaceId, table.projectId, table.integrationId],
      foreignColumns: [
        integrations.workspaceId,
        integrations.projectId,
        integrations.id,
      ],
    }).onDelete('restrict'),
    unique('integration_checks_integration_label_unique').on(
      table.integrationId,
      table.label,
    ),
  ],
);

export const integrationContractTests = pgTable(
  'integration_contract_tests',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    integrationId: identifier('integration_id').notNull(),
    scenario: varchar('scenario', { length: 60 }).notNull(),
    passed: boolean('passed').notNull(),
    attempts: integer('attempts').notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 120 }),
    evidence: text('evidence').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'integration_contract_tests_scoped_integration_fk',
      columns: [table.workspaceId, table.projectId, table.integrationId],
      foreignColumns: [
        integrations.workspaceId,
        integrations.projectId,
        integrations.id,
      ],
    }).onDelete('restrict'),
    unique('integration_contract_tests_scenario_unique').on(
      table.integrationId,
      table.scenario,
    ),
    check(
      'integration_contract_tests_attempts_positive',
      sql`${table.attempts} > 0 AND ${table.attempts} <= 3`,
    ),
    check(
      'integration_contract_tests_scenario_supported',
      sql`${table.scenario} IN ('happy-path','malformed-payload','timeout','retry','duplicate-delivery','rate-limit','signature-failure')`,
    ),
  ],
);

export const privateIntegrationPlans = pgTable(
  'private_integration_plans',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    integrationType: varchar('integration_type', { length: 40 }).notNull(),
    critical: boolean('critical').notNull(),
    businessPurpose: text('business_purpose').notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    dependency: text('dependency').notNull(),
    environment: varchar('environment', { length: 40 }).notNull(),
    authenticationMethod: varchar('authentication_method', {
      length: 60,
    }).notNull(),
    requiredScopes: jsonb('required_scopes')
      .$type<readonly string[]>()
      .notNull(),
    endpoint: text('endpoint').notNull(),
    payloadSchema: jsonb('payload_schema')
      .$type<PrivateIntegrationPlanFields['payloadSchema']>()
      .notNull(),
    retryCount: integer('retry_count').notNull(),
    timeoutMs: integer('timeout_ms').notNull(),
    idempotencyMode: varchar('idempotency_mode', { length: 40 }).notNull(),
    rateLimitPerMinute: integer('rate_limit_per_minute').notNull(),
    signatureContract: varchar('signature_contract', { length: 40 }).notNull(),
    monitoringOwner: varchar('monitoring_owner', { length: 160 }).notNull(),
    rollbackPlan: text('rollback_plan').notNull(),
    fixtureVersion: integer('fixture_version').notNull(),
    checkPolicyVersion: integer('check_policy_version').notNull(),
    runnerVersion: integer('runner_version').notNull(),
    createdByUserId: identifier('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'private_integration_plans_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('private_integration_plans_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('private_integration_plans_project_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.name,
      table.id,
    ),
    check(
      'private_integration_plans_type_supported',
      sql`${table.integrationType} IN ('rest-api','outbound-webhook','inbound-webhook','sso','scheduled-file-exchange','analytics-export')`,
    ),
    check(
      'private_integration_plans_versions_supported',
      sql`${table.fixtureVersion} = 1 AND ${table.checkPolicyVersion} = 1 AND ${table.runnerVersion} = 1 AND ${table.version} > 0`,
    ),
    check(
      'private_integration_plans_timeout_bounded',
      sql`${table.timeoutMs} BETWEEN 100 AND 120000`,
    ),
    check(
      'private_integration_plans_structured_contract',
      sql`${table.environment} IN ('synthetic-test','synthetic-staging') AND ${table.authenticationMethod} IN ('oauth-2-client-credentials','signed-webhook','saml-2','none') AND ${table.retryCount} BETWEEN 0 AND 10 AND ${table.idempotencyMode} IN ('none','event-identifier') AND ${table.rateLimitPerMinute} BETWEEN 1 AND 100000 AND ${table.signatureContract} IN ('none','hmac-sha256','ed25519')`,
    ),
    check(
      'private_integration_plans_scopes_array',
      sql`jsonb_typeof(${table.requiredScopes}) = 'array' AND jsonb_array_length(${table.requiredScopes}) BETWEEN 1 AND 30`,
    ),
  ],
);

export const privateIntegrationPlanVersions = pgTable(
  'private_integration_plan_versions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    integrationId: identifier('integration_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    snapshot: jsonb('snapshot').$type<PrivateIntegrationPlanFields>().notNull(),
    snapshotDigest: varchar('snapshot_digest', { length: 71 }).notNull(),
    createdByUserId: identifier('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'private_integration_versions_scoped_plan_fk',
      columns: [table.workspaceId, table.projectId, table.integrationId],
      foreignColumns: [
        privateIntegrationPlans.workspaceId,
        privateIntegrationPlans.projectId,
        privateIntegrationPlans.id,
      ],
    }).onDelete('cascade'),
    unique('private_integration_versions_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('private_integration_versions_number_unique').on(
      table.workspaceId,
      table.projectId,
      table.integrationId,
      table.versionNumber,
    ),
    index('private_integration_versions_plan_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.integrationId,
      table.versionNumber,
    ),
    check(
      'private_integration_versions_number_positive',
      sql`${table.versionNumber} > 0`,
    ),
    check(
      'private_integration_versions_digest_sha256',
      sql`${table.snapshotDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
  ],
);

export const privateIntegrationTestRuns = pgTable(
  'private_integration_test_runs',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    integrationId: identifier('integration_id').notNull(),
    checkType: varchar('check_type', { length: 60 }).notNull(),
    outcome: varchar('outcome', { length: 20 }).notNull(),
    attempts: integer('attempts').notNull(),
    evidenceCode: varchar('evidence_code', { length: 180 }).notNull(),
    evidenceDigest: varchar('evidence_digest', { length: 71 }).notNull(),
    integrationPlanVersion: integer('integration_plan_version').notNull(),
    fixtureVersion: integer('fixture_version').notNull(),
    checkPolicyVersion: integer('check_policy_version').notNull(),
    runnerVersion: integer('runner_version').notNull(),
    actorUserId: identifier('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    executedAt: occurredAt('executed_at').notNull(),
    completedAt: occurredAt('completed_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'private_integration_runs_scoped_plan_version_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.integrationId,
        table.integrationPlanVersion,
      ],
      foreignColumns: [
        privateIntegrationPlanVersions.workspaceId,
        privateIntegrationPlanVersions.projectId,
        privateIntegrationPlanVersions.integrationId,
        privateIntegrationPlanVersions.versionNumber,
      ],
    }).onDelete('restrict'),
    unique('private_integration_runs_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    index('private_integration_runs_plan_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.integrationId,
      table.executedAt,
      table.id,
    ),
    index('private_integration_runs_history_keyset_idx').on(
      table.workspaceId,
      table.projectId,
      desc(table.executedAt),
      desc(table.id),
    ),
    index('private_integration_runs_latest_check_idx').on(
      table.workspaceId,
      table.projectId,
      table.integrationId,
      table.checkType,
      desc(table.executedAt),
      desc(table.id),
    ),
    index('private_integration_runs_current_evidence_idx').on(
      table.workspaceId,
      table.projectId,
      table.integrationId,
      table.integrationPlanVersion,
      table.fixtureVersion,
      table.checkPolicyVersion,
      table.runnerVersion,
      table.checkType,
      table.executedAt,
      table.id,
    ),
    check(
      'private_integration_runs_check_supported',
      sql`${table.checkType} IN ('connectivity','authentication-contract','schema','happy-path','malformed-payload','timeout','retry','duplicate-delivery','rate-limit','signature-failure')`,
    ),
    check(
      'private_integration_runs_outcome_supported',
      sql`${table.outcome} IN ('passed','failed')`,
    ),
    check(
      'private_integration_runs_attempts_bounded',
      sql`${table.attempts} BETWEEN 1 AND 3`,
    ),
    check(
      'private_integration_runs_pins_supported',
      sql`${table.integrationPlanVersion} > 0 AND ${table.fixtureVersion} IN (1,2) AND ${table.checkPolicyVersion} = 1 AND ${table.runnerVersion} = 1`,
    ),
    check(
      'private_integration_runs_attempts_exact',
      sql`(${table.checkType} = 'retry' AND ${table.attempts} BETWEEN 2 AND 3) OR (${table.checkType} = 'duplicate-delivery' AND ${table.attempts} = 2) OR (${table.checkType} NOT IN ('retry','duplicate-delivery') AND ${table.attempts} = 1)`,
    ),
    check(
      'private_integration_runs_evidence_code_safe',
      sql`${table.evidenceCode} ~ '^fixture-v(1|2):(connectivity|authentication-contract|schema|happy-path|malformed-payload|timeout|retry|duplicate-delivery|rate-limit|signature-failure):(matched|mismatch)$'`,
    ),
    check(
      'private_integration_runs_digest_sha256',
      sql`${table.evidenceDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'private_integration_runs_timestamps_ordered',
      sql`${table.completedAt} >= ${table.executedAt}`,
    ),
  ],
);

export const uatSuites = pgTable(
  'uat_suites',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    versionNumber: integer('version_number').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'uat_suites_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('uat_suites_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check('uat_suites_version_positive', sql`${table.versionNumber} > 0`),
  ],
);

export const uatCases = pgTable(
  'uat_cases',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    suiteId: identifier('suite_id').notNull(),
    title: varchar('title', { length: 220 }).notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    testData: text('test_data').notNull(),
    steps: jsonb('steps').notNull(),
    expected: text('expected').notNull(),
    coverageException: jsonb('coverage_exception'),
    sortOrder: integer('sort_order').notNull(),
    objective: text('objective'),
    preconditions: text('preconditions'),
    priority: requirementPriority('priority').notNull().default('medium'),
    evidenceRequirement: text('evidence_requirement'),
    replacesCaseId: identifier('replaces_case_id'),
    retiredAt: occurredAt('retired_at'),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'uat_cases_scoped_suite_fk',
      columns: [table.workspaceId, table.projectId, table.suiteId],
      foreignColumns: [
        uatSuites.workspaceId,
        uatSuites.projectId,
        uatSuites.id,
      ],
    }).onDelete('restrict'),
    unique('uat_cases_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('uat_cases_suite_order_unique').on(table.suiteId, table.sortOrder),
    check('uat_cases_sort_positive', sql`${table.sortOrder} > 0`),
    check('uat_cases_version_positive', sql`${table.version} > 0`),
  ],
);

export const uatCaseRequirements = pgTable(
  'uat_case_requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    caseId: identifier('case_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'uat_case_requirements_scoped_case_fk',
      columns: [table.workspaceId, table.projectId, table.caseId],
      foreignColumns: [uatCases.workspaceId, uatCases.projectId, uatCases.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'uat_case_requirements_scoped_requirement_fk',
      columns: [table.workspaceId, table.projectId, table.requirementId],
      foreignColumns: [
        requirements.workspaceId,
        requirements.projectId,
        requirements.id,
      ],
    }).onDelete('restrict'),
    unique('uat_case_requirements_unique').on(
      table.caseId,
      table.requirementId,
    ),
  ],
);

export const uatRuns = pgTable(
  'uat_runs',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    suiteId: identifier('suite_id').notNull(),
    createdAt: occurredAt('created_at').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'uat_runs_scoped_suite_fk',
      columns: [table.workspaceId, table.projectId, table.suiteId],
      foreignColumns: [
        uatSuites.workspaceId,
        uatSuites.projectId,
        uatSuites.id,
      ],
    }).onDelete('restrict'),
    unique('uat_runs_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
  ],
);

export const uatResultEvents = pgTable(
  'uat_result_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    runId: identifier('run_id').notNull(),
    caseId: identifier('case_id').notNull(),
    outcome: varchar('outcome', { length: 20 }).notNull(),
    priorResultId: identifier('prior_result_id'),
    note: text('note'),
    actorUserId: identifier('actor_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    recordedAt: occurredAt('recorded_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'uat_results_scoped_run_fk',
      columns: [table.workspaceId, table.projectId, table.runId],
      foreignColumns: [uatRuns.workspaceId, uatRuns.projectId, uatRuns.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'uat_results_scoped_case_fk',
      columns: [table.workspaceId, table.projectId, table.caseId],
      foreignColumns: [uatCases.workspaceId, uatCases.projectId, uatCases.id],
    }).onDelete('restrict'),
    unique('uat_results_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('uat_results_scoped_case_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.caseId,
      table.id,
    ),
    foreignKey({
      name: 'uat_results_same_case_prior_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.caseId,
        table.priorResultId,
      ],
      foreignColumns: [
        table.workspaceId,
        table.projectId,
        table.caseId,
        table.id,
      ],
    }).onDelete('restrict'),
    check(
      'uat_results_outcome_supported',
      sql`${table.outcome} IN ('passed','failed','blocked','skipped')`,
    ),
    check(
      'uat_results_skip_has_reason',
      sql`${table.outcome} <> 'skipped' OR length(trim(coalesce(${table.note}, ''))) > 0`,
    ),
    uniqueIndex('uat_results_one_successor').on(table.priorResultId),
    uniqueIndex('uat_results_one_first')
      .on(table.caseId)
      .where(sql`${table.priorResultId} IS NULL`),
  ],
);

export const defects = pgTable(
  'defects',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    severity: varchar('severity', { length: 2 }).notNull(),
    state: varchar('state', { length: 40 }).notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    fixTarget: varchar('fix_target', { length: 180 }).notNull(),
    evidence: text('evidence').notNull(),
    resolution: text('resolution'),
    environment: varchar('environment', { length: 160 }),
    expectedBehaviour: text('expected_behaviour'),
    actualBehaviour: text('actual_behaviour'),
    reproducibility: varchar('reproducibility', { length: 20 }),
    sourceResultId: identifier('source_result_id'),
    fixCycle: integer('fix_cycle').notNull().default(1),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'defects_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('defects_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    foreignKey({
      name: 'defects_scoped_source_result_fk',
      columns: [table.workspaceId, table.projectId, table.sourceResultId],
      foreignColumns: [
        uatResultEvents.workspaceId,
        uatResultEvents.projectId,
        uatResultEvents.id,
      ],
    }).onDelete('restrict'),
    check(
      'defects_versions_positive',
      sql`${table.version} > 0 AND ${table.fixCycle} > 0`,
    ),
    check(
      'defects_severity_supported',
      sql`${table.severity} IN ('S1','S2','S3','S4')`,
    ),
    check(
      'defects_state_supported',
      sql`${table.state} IN ('open','fixed-awaiting-retest','closed','accepted-known-issue')`,
    ),
  ],
);

export const defectRetestEvents = pgTable(
  'defect_retest_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    defectId: identifier('defect_id').notNull(),
    outcome: varchar('outcome', { length: 12 }).notNull(),
    evidence: text('evidence').notNull(),
    fixCycle: integer('fix_cycle').notNull().default(1),
    actorUserId: identifier('actor_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    recordedAt: occurredAt('recorded_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'defect_retests_scoped_defect_fk',
      columns: [table.workspaceId, table.projectId, table.defectId],
      foreignColumns: [defects.workspaceId, defects.projectId, defects.id],
    }).onDelete('restrict'),
    unique('defect_retests_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'defect_retests_outcome_supported',
      sql`${table.outcome} IN ('passed','failed')`,
    ),
  ],
);

export const knownIssueExceptions = pgTable(
  'known_issue_exceptions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    defectId: identifier('defect_id').notNull(),
    reason: text('reason').notNull(),
    fixCycle: integer('fix_cycle').notNull().default(1),
    approvedByUserId: identifier('approved_by_user_id').references(
      () => users.id,
      {
        onDelete: 'restrict',
      },
    ),
    approvedByRole: varchar('approved_by_role', { length: 80 }).notNull(),
    approvedAt: occurredAt('approved_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'known_issue_exceptions_scoped_defect_fk',
      columns: [table.workspaceId, table.projectId, table.defectId],
      foreignColumns: [defects.workspaceId, defects.projectId, defects.id],
    }).onDelete('restrict'),
    unique('known_issue_exceptions_defect_cycle_unique').on(
      table.defectId,
      table.fixCycle,
    ),
  ],
);

export const signOffPolicies = pgTable(
  'sign_off_policies',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    version: varchar('version', { length: 80 }).notNull(),
    currentScopeVersion: integer('current_scope_version').notNull(),
    requiredSigners: jsonb('required_signers').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'sign_off_policies_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('sign_off_policies_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'sign_off_policies_scope_version_positive',
      sql`${table.currentScopeVersion} > 0`,
    ),
  ],
);

export const signOffScopeChanges = pgTable(
  'sign_off_scope_changes',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    policyId: identifier('policy_id').notNull(),
    scopeVersion: integer('scope_version').notNull(),
    affectedScopes: jsonb('affected_scopes').notNull(),
    reason: text('reason').notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'sign_off_scope_changes_scoped_policy_fk',
      columns: [table.workspaceId, table.projectId, table.policyId],
      foreignColumns: [
        signOffPolicies.workspaceId,
        signOffPolicies.projectId,
        signOffPolicies.id,
      ],
    }).onDelete('restrict'),
    unique('sign_off_scope_changes_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'sign_off_scope_changes_version_positive',
      sql`${table.scopeVersion} > 0`,
    ),
    check(
      'sign_off_scope_changes_reason_not_empty',
      sql`length(trim(${table.reason})) > 0`,
    ),
  ],
);

export const signOffEvents = pgTable(
  'sign_off_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    policyId: identifier('policy_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    outcome: varchar('outcome', { length: 20 }).notNull(),
    signerRole: varchar('signer_role', { length: 100 }).notNull(),
    statement: text('statement').notNull(),
    signerName: varchar('signer_name', { length: 160 }),
    signerUserId: identifier('signer_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    knownIssueIds: jsonb('known_issue_ids').notNull(),
    readinessPolicyVersion: varchar('readiness_policy_version', {
      length: 40,
    }).notNull(),
    scopeVersion: integer('scope_version').notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    supersedesEventId: identifier('supersedes_event_id'),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'sign_off_events_scoped_policy_fk',
      columns: [table.workspaceId, table.projectId, table.policyId],
      foreignColumns: [
        signOffPolicies.workspaceId,
        signOffPolicies.projectId,
        signOffPolicies.id,
      ],
    }).onDelete('restrict'),
    unique('sign_off_events_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'sign_off_events_outcome_supported',
      sql`${table.outcome} IN ('signed','rejected','superseded')`,
    ),
    check(
      'sign_off_events_statement_not_empty',
      sql`length(trim(${table.statement})) > 0`,
    ),
    check(
      'sign_off_events_scope_version_positive',
      sql`${table.scopeVersion} > 0`,
    ),
  ],
);

export const readinessCalculations = pgTable(
  'readiness_calculations',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    policyVersion: varchar('policy_version', { length: 40 }).notNull(),
    previousCalculationId: identifier('previous_calculation_id'),
    inputs: jsonb('inputs').notNull(),
    dimensionResults: jsonb('dimension_results').notNull(),
    rawWeightedScore: integer('raw_weighted_score').notNull(),
    activeCaps: jsonb('active_caps').notNull(),
    finalScore: integer('final_score').notNull(),
    label: varchar('label', { length: 40 }).notNull(),
    explanation: jsonb('explanation').notNull(),
    changedRecordIds: jsonb('changed_record_ids').notNull(),
    evidenceDigest: varchar('evidence_digest', { length: 71 }),
    calculatedAt: occurredAt('calculated_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'readiness_calculations_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('readiness_calculations_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'readiness_calculations_scores_valid',
      sql`${table.rawWeightedScore} BETWEEN 0 AND 100 AND ${table.finalScore} BETWEEN 0 AND 100 AND ${table.finalScore} <= ${table.rawWeightedScore}`,
    ),
    check(
      'readiness_calculations_label_supported',
      sql`${table.label} IN ('ready','ready-with-conditions','at-risk','not-ready')`,
    ),
  ],
);

export const goLiveRecords = pgTable(
  'go_live_records',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    readinessCalculationId: identifier('readiness_calculation_id').notNull(),
    readinessPolicyVersion: varchar('readiness_policy_version', {
      length: 40,
    }).notNull(),
    recommendation: varchar('recommendation', { length: 40 }).notNull(),
    conditions: jsonb('conditions').$type<readonly string[]>().notNull(),
    decision: varchar('decision', { length: 40 }).notNull(),
    decisionStatement: text('decision_statement').notNull(),
    decidedAt: occurredAt('decided_at').notNull(),
    decidedByUserId: identifier('decided_by_user_id').references(
      () => users.id,
      {
        onDelete: 'restrict',
      },
    ),
    actualGoLiveAt: occurredAt('actual_go_live_at'),
    rollbackReference: text('rollback_reference').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'go_live_records_scoped_readiness_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.readinessCalculationId,
      ],
      foreignColumns: [
        readinessCalculations.workspaceId,
        readinessCalculations.projectId,
        readinessCalculations.id,
      ],
    }).onDelete('restrict'),
    unique('go_live_records_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'go_live_records_recommendation_supported',
      sql`${table.recommendation} IN ('go','go-with-conditions','no-go')`,
    ),
    check(
      'go_live_records_decision_supported',
      sql`${table.decision} IN ('approved','approved-with-conditions','deferred')`,
    ),
    check(
      'go_live_records_statement_not_empty',
      sql`length(trim(${table.decisionStatement})) > 0`,
    ),
    check(
      'go_live_records_rollback_reference_not_empty',
      sql`length(trim(${table.rollbackReference})) > 0`,
    ),
  ],
);

export const readinessCheckStatements = pgTable(
  'readiness_check_statements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    checkId: varchar('check_id', { length: 80 }).notNull(),
    kind: varchar('kind', { length: 20 }).notNull(),
    statement: text('statement').notNull(),
    actorUserId: identifier('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    auditEventId: identifier('audit_event_id').notNull(),
    sequence: integer('sequence').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'readiness_check_statements_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('readiness_check_statements_sequence_unique').on(
      table.projectId,
      table.checkId,
      table.sequence,
    ),
    check(
      'readiness_check_statements_kind_supported',
      sql`${table.kind} IN ('attested','not-applicable','withdrawn')`,
    ),
    check(
      'readiness_check_statements_statement_not_empty',
      sql`length(trim(${table.statement})) > 0`,
    ),
  ],
);

export const handoverVersions = pgTable(
  'handover_versions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    readinessCalculationId: identifier('readiness_calculation_id').notNull(),
    goLiveRecordId: identifier('go_live_record_id'),
    rows: jsonb('rows').$type<readonly HandoverExportRow[]>().notNull(),
    contentDigest: varchar('content_digest', { length: 71 }).notNull(),
    issuedByUserId: identifier('issued_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    issuedAt: occurredAt('issued_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'handover_versions_scoped_readiness_fk',
      columns: [
        table.workspaceId,
        table.projectId,
        table.readinessCalculationId,
      ],
      foreignColumns: [
        readinessCalculations.workspaceId,
        readinessCalculations.projectId,
        readinessCalculations.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'handover_versions_scoped_go_live_fk',
      columns: [table.workspaceId, table.projectId, table.goLiveRecordId],
      foreignColumns: [
        goLiveRecords.workspaceId,
        goLiveRecords.projectId,
        goLiveRecords.id,
      ],
    }).onDelete('restrict'),
    unique('handover_versions_project_number_unique').on(
      table.projectId,
      table.versionNumber,
    ),
    check('handover_versions_number_positive', sql`${table.versionNumber} > 0`),
    check(
      'handover_versions_digest_sha256',
      sql`${table.contentDigest} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
  ],
);

export const trainingAssets = pgTable(
  'training_assets',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    title: varchar('title', { length: 220 }).notNull(),
    audience: varchar('audience', { length: 160 }).notNull(),
    format: varchar('format', { length: 100 }).notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    versionNumber: integer('version_number').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'training_assets_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('training_assets_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check('training_assets_version_positive', sql`${table.versionNumber} > 0`),
  ],
);

export const trainingAssetRequirements = pgTable(
  'training_asset_requirements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    assetId: identifier('asset_id').notNull(),
    requirementId: identifier('requirement_id').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'training_asset_requirements_scoped_asset_fk',
      columns: [table.workspaceId, table.projectId, table.assetId],
      foreignColumns: [
        trainingAssets.workspaceId,
        trainingAssets.projectId,
        trainingAssets.id,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'training_asset_requirements_scoped_requirement_fk',
      columns: [table.workspaceId, table.projectId, table.requirementId],
      foreignColumns: [
        requirements.workspaceId,
        requirements.projectId,
        requirements.id,
      ],
    }).onDelete('restrict'),
    unique('training_asset_requirements_link_unique').on(
      table.assetId,
      table.requirementId,
    ),
  ],
);

export const trainingCohorts = pgTable(
  'training_cohorts',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    audience: text('audience').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'training_cohorts_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('training_cohorts_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
  ],
);

export const trainingSessions = pgTable(
  'training_sessions',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    cohortId: identifier('cohort_id').notNull(),
    assetIds: jsonb('asset_ids').notNull(),
    scheduledDate: date('scheduled_date', { mode: 'string' }).notNull(),
    facilitator: varchar('facilitator', { length: 160 }).notNull(),
    inviteCount: integer('invite_count').notNull(),
    attendanceCount: integer('attendance_count').notNull(),
    completionCount: integer('completion_count').notNull(),
    feedbackAverage: integer('feedback_average_basis_points').notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'training_sessions_scoped_cohort_fk',
      columns: [table.workspaceId, table.projectId, table.cohortId],
      foreignColumns: [
        trainingCohorts.workspaceId,
        trainingCohorts.projectId,
        trainingCohorts.id,
      ],
    }).onDelete('restrict'),
    unique('training_sessions_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'training_sessions_counts_valid',
      sql`${table.inviteCount} >= 0 AND ${table.attendanceCount} >= 0 AND ${table.completionCount} >= 0 AND ${table.completionCount} <= ${table.attendanceCount} AND ${table.attendanceCount} <= ${table.inviteCount}`,
    ),
    check(
      'training_sessions_feedback_valid',
      sql`${table.feedbackAverage} BETWEEN 0 AND 500`,
    ),
  ],
);

export const adoptionMetrics = pgTable(
  'adoption_metrics',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    owner: varchar('owner', { length: 160 }).notNull(),
    source: text('source').notNull(),
    baseline: integer('baseline').notNull(),
    target: integer('target').notNull(),
    unit: varchar('unit', { length: 40 }).notNull(),
    cadence: varchar('cadence', { length: 80 }).notNull(),
    caveat: text('caveat').notNull(),
    direction: varchar('direction', { length: 12 }).notNull(),
    definedAt: occurredAt('defined_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'adoption_metrics_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('adoption_metrics_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    check(
      'adoption_metrics_direction_supported',
      sql`${table.direction} IN ('increase','decrease')`,
    ),
  ],
);

export const adoptionMeasurements = pgTable(
  'adoption_measurements',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    metricId: identifier('metric_id').notNull(),
    measuredAt: date('measured_at', { mode: 'string' }).notNull(),
    value: integer('value').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'adoption_measurements_scoped_metric_fk',
      columns: [table.workspaceId, table.projectId, table.metricId],
      foreignColumns: [
        adoptionMetrics.workspaceId,
        adoptionMetrics.projectId,
        adoptionMetrics.id,
      ],
    }).onDelete('restrict'),
    unique('adoption_measurements_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
  ],
);

export const demoSandboxSessions = pgTable(
  'demo_sandbox_sessions',
  {
    id: identifier('id').primaryKey(),
    tokenDigest: varchar('token_digest', { length: 64 }).notNull().unique(),
    sourceProjectSlug: varchar('source_project_slug', { length: 80 }).notNull(),
    snapshot: jsonb('snapshot').$type<SandboxSnapshot>().notNull(),
    expiresAt: occurredAt('expires_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('demo_sandbox_sessions_expiry_idx').on(table.expiresAt),
    check(
      'demo_sandbox_sessions_source_supported',
      sql`${table.sourceProjectSlug} IN ('juniper-metrics','northstar-freight')`,
    ),
  ],
);

export const demoSandboxUploads = pgTable(
  'demo_sandbox_uploads',
  {
    id: identifier('id').primaryKey(),
    sessionId: identifier('session_id')
      .notNull()
      .references(() => demoSandboxSessions.id, { onDelete: 'cascade' }),
    storageKey: varchar('storage_key', { length: 160 }).notNull().unique(),
    expiresAt: occurredAt('expires_at').notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [index('demo_sandbox_uploads_session_idx').on(table.sessionId)],
);

export const demoSandboxRateLimits = pgTable(
  'demo_sandbox_rate_limits',
  {
    keyDigest: varchar('key_digest', { length: 64 }).primaryKey(),
    windowStartedAt: occurredAt('window_started_at').notNull(),
    attempts: integer('attempts').notNull(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [
    check(
      'demo_sandbox_rate_limits_attempts_positive',
      sql`${table.attempts} > 0`,
    ),
  ],
);

export const corpusDocuments = pgTable(
  'corpus_documents',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    entityType: varchar('entity_type', { length: 100 }).notNull(),
    entityId: identifier('entity_id').notNull(),
    entityVersion: integer('entity_version').notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    canonicalText: text('canonical_text').notNull(),
    sourcePath: varchar('source_path', { length: 500 }).notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    approvedAt: occurredAt('approved_at').notNull(),
    indexedAt: occurredAt('indexed_at').notNull(),
    visibility: varchar('visibility', { length: 20 }).notNull(),
    permissionTags: jsonb('permission_tags')
      .$type<readonly string[]>()
      .notNull(),
    contentChecksum: varchar('content_checksum', { length: 71 }).notNull(),
    state: varchar('state', { length: 20 }).notNull(),
    isPromptInjectionFixture: boolean('is_prompt_injection_fixture')
      .notNull()
      .default(false),
    supersededAt: occurredAt('superseded_at'),
    deletedAt: occurredAt('deleted_at'),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
    updatedAt: occurredAt('updated_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'corpus_documents_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    unique('corpus_documents_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('corpus_documents_entity_version_unique').on(
      table.workspaceId,
      table.projectId,
      table.entityType,
      table.entityId,
      table.entityVersion,
    ),
    uniqueIndex('corpus_documents_one_active_entity_idx')
      .on(table.workspaceId, table.projectId, table.entityType, table.entityId)
      .where(sql`${table.state} = 'active'`),
    check(
      'corpus_documents_entity_version_positive',
      sql`${table.entityVersion} > 0`,
    ),
    check(
      'corpus_documents_visibility_supported',
      sql`${table.visibility} IN ('public','workspace')`,
    ),
    check(
      'corpus_documents_state_supported',
      sql`${table.state} IN ('active','superseded','deleted')`,
    ),
    check(
      'corpus_documents_checksum_sha256',
      sql`${table.contentChecksum} ~ '^sha256:[0-9a-f]{64}$'`,
    ),
    check(
      'corpus_documents_text_not_empty',
      sql`length(trim(${table.canonicalText})) > 0`,
    ),
  ],
);

export const corpusChunks = pgTable(
  'corpus_chunks',
  {
    id: identifier('id').primaryKey(),
    documentId: identifier('document_id').notNull(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id').notNull(),
    ordinal: integer('ordinal').notNull(),
    text: text('text').notNull(),
    entityType: varchar('entity_type', { length: 100 }).notNull(),
    entityId: identifier('entity_id').notNull(),
    entityVersion: integer('entity_version').notNull(),
    sourcePath: varchar('source_path', { length: 500 }).notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    indexedAt: occurredAt('indexed_at').notNull(),
    visibility: varchar('visibility', { length: 20 }).notNull(),
    permissionTags: jsonb('permission_tags')
      .$type<readonly string[]>()
      .notNull(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'corpus_chunks_scoped_document_fk',
      columns: [table.workspaceId, table.projectId, table.documentId],
      foreignColumns: [
        corpusDocuments.workspaceId,
        corpusDocuments.projectId,
        corpusDocuments.id,
      ],
    }).onDelete('cascade'),
    unique('corpus_chunks_scoped_id_unique').on(
      table.workspaceId,
      table.projectId,
      table.id,
    ),
    unique('corpus_chunks_document_ordinal_unique').on(
      table.workspaceId,
      table.projectId,
      table.documentId,
      table.ordinal,
    ),
    index('corpus_chunks_scope_idx').on(
      table.workspaceId,
      table.projectId,
      table.entityType,
      table.entityId,
    ),
    check('corpus_chunks_ordinal_positive', sql`${table.ordinal} > 0`),
    check(
      'corpus_chunks_entity_version_positive',
      sql`${table.entityVersion} > 0`,
    ),
    check(
      'corpus_chunks_visibility_supported',
      sql`${table.visibility} IN ('public','workspace')`,
    ),
    check('corpus_chunks_text_not_empty', sql`length(trim(${table.text})) > 0`),
  ],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'restrict' }),
    projectId: identifier('project_id').notNull(),
    actorId: identifier('actor_id').notNull(),
    actorKind: varchar('actor_kind', { length: 40 }).notNull(),
    occurredAt: occurredAt('occurred_at').notNull(),
    action: varchar('action', { length: 160 }).notNull(),
    entityType: varchar('entity_type', { length: 100 }).notNull(),
    entityId: identifier('entity_id').notNull(),
    reason: text('reason'),
    correlationId: varchar('correlation_id', { length: 160 }).notNull(),
    source: varchar('source', { length: 40 }).notNull(),
    beforeSummary: jsonb('before_summary').$type<RedactedAuditSummary>(),
    afterSummary: jsonb('after_summary').$type<RedactedAuditSummary>(),
    createdAt: occurredAt('created_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'audit_events_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('restrict'),
    index('audit_events_workspace_project_order_idx').on(
      table.workspaceId,
      table.projectId,
      table.occurredAt,
      table.id,
    ),
    unique('audit_events_workspace_correlation_id_unique').on(
      table.workspaceId,
      table.correlationId,
      table.id,
    ),
    check(
      'audit_events_action_not_empty',
      sql`length(trim(${table.action})) > 0`,
    ),
    check(
      'audit_events_before_summary_redacted',
      sql`audit_summary_is_redacted(${table.beforeSummary})`,
    ),
    check(
      'audit_events_after_summary_redacted',
      sql`audit_summary_is_redacted(${table.afterSummary})`,
    ),
  ],
);

export const seedVersions = pgTable('seed_versions', {
  id: identifier('id').primaryKey(),
  version: integer('version').notNull(),
  checksum: varchar('checksum', { length: 128 }).notNull(),
  appliedAt: occurredAt('applied_at').notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: identifier('id').primaryKey(),
    workspaceId: identifier('workspace_id').notNull(),
    projectId: identifier('project_id'),
    userId: identifier('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 40 }).$type<NoticeKind>().notNull(),
    detail: varchar('detail', { length: 120 }),
    createdAt: occurredAt('created_at').notNull(),
    readAt: occurredAt('read_at'),
  },
  (table) => [
    foreignKey({
      name: 'notifications_workspace_fk',
      columns: [table.workspaceId],
      foreignColumns: [workspaces.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'notifications_workspace_project_fk',
      columns: [table.workspaceId, table.projectId],
      foreignColumns: [
        implementationProjects.workspaceId,
        implementationProjects.id,
      ],
    }).onDelete('cascade'),
    index('notifications_reader_idx').on(
      table.userId,
      table.workspaceId,
      table.createdAt,
    ),
    index('notifications_retention_idx').on(table.createdAt),
  ],
);

/** Has no column for a message, person, address, or record on purpose. */
export const operationalEvents = pgTable(
  'operational_events',
  {
    id: identifier('id').primaryKey(),
    kind: varchar('kind', { length: 20 })
      .$type<'server-error' | 'slow-operation'>()
      .notNull(),
    route: varchar('route', { length: 200 }).notNull(),
    errorClass: varchar('error_class', { length: 80 }),
    digest: varchar('digest', { length: 40 }),
    durationMs: integer('duration_ms'),
    occurredAt: occurredAt('occurred_at').notNull(),
  },
  (table) => [
    index('operational_events_order_idx').on(table.occurredAt),
    check(
      'operational_events_kind_supported',
      sql`${table.kind} in ('server-error', 'slow-operation')`,
    ),
    check(
      'operational_events_duration_nonnegative',
      sql`${table.durationMs} is null or ${table.durationMs} >= 0`,
    ),
  ],
);
