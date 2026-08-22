import { sql } from 'drizzle-orm';
import {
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
  varchar,
} from 'drizzle-orm/pg-core';

import type { RedactedAuditSummary } from '../domain/contracts';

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

export const users = pgTable(
  'users',
  {
    id: identifier('id').primaryKey(),
    displayName: varchar('display_name', { length: 160 }).notNull(),
    ...mutableRecordColumns(),
  },
  (table) => [check('users_version_positive', sql`${table.version} > 0`)],
);

export const workspaces = pgTable(
  'workspaces',
  {
    id: identifier('id').primaryKey(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 160 }).notNull(),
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
    name: varchar('name', { length: 200 }).notNull(),
    objective: text('objective').notNull(),
    phase: projectPhase('phase').notNull().default('draft'),
    targetGoLiveDate: date('target_go_live_date', { mode: 'string' }),
    isCanonicalSeed: boolean('is_canonical_seed').notNull().default(false),
    ...mutableRecordColumns(),
  },
  (table) => [
    foreignKey({
      name: 'implementation_projects_workspace_customer_fk',
      columns: [table.workspaceId, table.customerId],
      foreignColumns: [customers.workspaceId, customers.id],
    }).onDelete('restrict'),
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
