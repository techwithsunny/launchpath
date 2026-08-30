import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { and, count, eq, gte, inArray, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createLaunchPathAuth } from '../../adapters/auth/better-auth-factory';

import {
  correlationId,
  entityId,
  isoTimestamp,
  optimisticVersion,
  principalId,
  workspaceId,
  type EntityId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import {
  evaluateWorkspacePermission,
  type WorkspaceRole,
} from '../../domain/workspace-permissions';
import type { ApprovedCorpusRecord } from '../../domain/evidence-corpus';
import {
  DEFAULT_PRIVATE_CSV_LIMITS,
  DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
} from '../../domain/private-csv-upload';
import {
  DEFAULT_PRIVATE_VALIDATION_LIMITS,
  runPrivateValidation,
} from '../../domain/private-validation';
import { safeInterimExportFilename } from '../../domain/import-export-lifecycle';
import {
  containsCredentialLikeValue,
  privateIntegrationTypes,
  type PrivateIntegrationPlanFields,
} from '../../domain/integration-readiness';
import { createDatabaseClient, type DatabaseClient } from '../../db/client';
import { PostgresCorpusRepository } from '../../db/repositories/corpus-repository';
import { PostgresPrivateProjectRepository } from '../../db/repositories/private-project-repository';
import { PostgresPrivateMappingRepository } from '../../db/repositories/private-mapping-repository';
import { PostgresPrivateValidationRepository } from '../../db/repositories/private-validation-repository';
import { PostgresPrivateIntegrationReadinessRepository } from '../../db/repositories/private-integration-readiness-repository';
import { PostgresPrivateImportExportRepository } from '../../db/repositories/private-import-export-repository';
import { PostgresPrivateUploadRepository } from '../../db/repositories/private-upload-repository';
import { PostgresPrivateWorkflowsRepository } from '../../db/repositories/private-workflows-repository';
import { PrivateImportExportService } from '../../modules/data-migration/private-import-export-service';
import type { ExpiringObjectStorage } from '../../modules/data-migration/object-storage';
import { PostgresProjectRepository } from '../../db/repositories/project-repository';
import { PostgresProjectAuditRepository } from '../../db/repositories/project-audit-repository';
import { PostgresProjectTemplateRepository } from '../../db/repositories/project-template-repository';
import { PostgresWorkspaceAccessRepository } from '../../db/repositories/workspace-access-repository';
import {
  approvalEvents,
  authAccounts,
  auditEvents,
  changeRequests,
  configurationDecisionOptions,
  configurationDecisions,
  corpusChunks,
  corpusDocuments,
  customers,
  dataSources,
  dataUploads,
  implementationProjects,
  interimExports,
  mappingRules,
  mappingSets,
  migrationPreviewDecisions,
  migrationPreviews,
  processStepRevisions,
  processSteps,
  privateIntegrationPlans,
  privateIntegrationPlanVersions,
  privateIntegrationTestRuns,
  projectTemplateVersions,
  projectTemplates,
  questionnaireResponses,
  questionnaireTemplates,
  requirements,
  scopeBaselines,
  scopeItems,
  seedVersions,
  simulatedImportRuns,
  targetFields,
  targetObjects,
  tasks,
  users,
  validationIssues,
  validationRuns,
  workspaceAccessEvents,
  workspaceMemberships,
  workspaces,
} from '../../db/schema';
import { CorpusIngestionService } from '../../modules/copilot/corpus-ingestion';
import { privateValidationEvidenceDigest } from '../../modules/data-migration/private-validation-digest';
import { decodePrivateValidationHistoryCursor } from '../../modules/data-migration/private-validation-repository';
import { PrivateIntegrationReadinessService } from '../../modules/integrations/private-readiness-service';
import { decodePrivateIntegrationHistoryCursor } from '../../modules/integrations/private-readiness-repository';
import {
  privateIntegrationEvidenceDigest,
  privateIntegrationPlanDigest,
} from '../../modules/integrations/private-readiness-digest';
import { seedJuniperDiscovery } from '../../db/seeds/juniper-discovery';
import { seedJuniperConfigurationDecisions } from '../../db/seeds/juniper-configuration-decisions';
import { seedJuniperDataMigration } from '../../db/seeds/juniper-data-migration';
import { seedJuniperMetrics } from '../../db/seeds/juniper-metrics';
import { seedJuniperMappings } from '../../db/seeds/juniper-mappings';
import { seedJuniperProcessMap } from '../../db/seeds/juniper-process-map';
import { seedJuniperScope } from '../../db/seeds/juniper-scope';
import { withAuditedTransaction } from '../../db/transactions/with-audited-transaction';
import {
  JUNIPER_PROJECT_ID,
  JUNIPER_WORKSPACE_ID,
  juniperMetricsSeed,
} from '../../fixtures/juniper-metrics';
import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperConfigurationDecisionsSeed } from '../../fixtures/juniper-configuration-decisions';
import { juniperDataMigrationSeed } from '../../fixtures/juniper-data-migration';
import { juniperMappingSeed } from '../../fixtures/juniper-mappings';
import { juniperProcessMapSeed } from '../../fixtures/juniper-process-map';
import { juniperScopeSeed } from '../../fixtures/juniper-scope';

const POSTGRES_IMAGE =
  'postgres:18.6-alpine3.24@sha256:432b3b824c0769275ec9b0947736ef8b376d6997bcaa9de29818f613819c2feb';
const workspaceAlphaId = deterministicId<'workspace'>(
  'workspace',
  'Fictional Alpha',
);
const workspaceBetaId = deterministicId<'workspace'>(
  'workspace',
  'Fictional Beta',
);
const customerAlphaId = deterministicId<'customer'>(
  'customer',
  'Fictional Alpha',
);
const customerBetaId = deterministicId<'customer'>(
  'customer',
  'Fictional Beta',
);
const projectAlphaId = deterministicId<'implementation-project'>(
  'project',
  'Fictional Alpha rollout',
);
const projectBetaId = deterministicId<'implementation-project'>(
  'project',
  'Fictional Beta rollout',
);

async function migrationSlice(maximumIndex: number): Promise<string> {
  const source = join(process.cwd(), 'db/migrations');
  const target = await mkdtemp(join(tmpdir(), 'launchpath-migrations-'));
  await mkdir(join(target, 'meta'));
  for (const filename of await readdir(source)) {
    const match = /^(\d{4})_.+\.sql$/u.exec(filename);
    if (match !== null && Number(match[1]) <= maximumIndex)
      await copyFile(join(source, filename), join(target, filename));
  }
  const journal = JSON.parse(
    await readFile(join(source, 'meta/_journal.json'), 'utf8'),
  ) as { entries: Array<{ idx: number }> };
  await writeFile(
    join(target, 'meta/_journal.json'),
    JSON.stringify({
      ...journal,
      entries: journal.entries.filter(({ idx }) => idx <= maximumIndex),
    }),
    'utf8',
  );
  return target;
}

function timestampIso(value: Date | string): string;
function timestampIso(value: undefined): undefined;
function timestampIso(value: Date | string | undefined): string | undefined;
function timestampIso(value: Date | string | undefined): string | undefined {
  if (value === undefined) return undefined;
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function encodeNested(value: string, rounds: number): string {
  let encoded = value;
  for (let round = 0; round < rounds; round += 1)
    encoded = encodeURIComponent(encoded);
  return encoded;
}

function errorCauseMessages(error: unknown): string {
  const messages: string[] = [];
  let current = error;
  const visited = new Set<unknown>();
  while (current !== undefined && !visited.has(current)) {
    visited.add(current);
    if (current instanceof Error) messages.push(current.message);
    else {
      try {
        messages.push(JSON.stringify(current));
      } catch {
        messages.push(String(current));
      }
    }
    current =
      typeof current === 'object' && current !== null && 'cause' in current
        ? current.cause
        : undefined;
  }
  return messages.join('\n');
}

function postgresJsonbDigest(value: unknown): string {
  const encode = (entry: unknown): string => {
    if (entry === null || typeof entry !== 'object')
      return JSON.stringify(entry);
    if (Array.isArray(entry)) return `[${entry.map(encode).join(', ')}]`;
    return `{${Object.entries(entry as Record<string, unknown>)
      .sort(
        ([left], [right]) =>
          left.length - right.length || left.localeCompare(right),
      )
      .map(([key, nested]) => `${JSON.stringify(key)}: ${encode(nested)}`)
      .join(', ')}}`;
  };
  return `sha256:${createHash('sha256').update(encode(value)).digest('hex')}`;
}

async function expectRejectionCause(
  operation: PromiseLike<unknown>,
  expected: RegExp,
): Promise<void> {
  let rejection: unknown;
  try {
    await operation;
  } catch (error) {
    rejection = error;
  }
  expect(rejection).toBeDefined();
  expect(errorCauseMessages(rejection)).toMatch(expected);
}

describe.sequential('PostgreSQL foundation', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let client: DatabaseClient | undefined;

  beforeAll(async () => {
    container = await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase('launchpath_test')
      .withUsername('launchpath_test')
      .withPassword('synthetic_test_only')
      .start();
    client = createDatabaseClient(container.getConnectionUri());

    await migrate(client.db, { migrationsFolder: 'db/migrations' });

    await client.db.insert(workspaces).values([
      {
        id: workspaceAlphaId,
        slug: 'fictional-alpha',
        name: 'Fictional Alpha Workspace',
      },
      {
        id: workspaceBetaId,
        slug: 'fictional-beta',
        name: 'Fictional Beta Workspace',
      },
    ]);
    await client.db.insert(customers).values([
      {
        id: customerAlphaId,
        workspaceId: workspaceAlphaId,
        name: 'Fictional Alpha Company',
        isFictional: true,
      },
      {
        id: customerBetaId,
        workspaceId: workspaceBetaId,
        name: 'Fictional Beta Company',
        isFictional: true,
      },
    ]);
    await client.db.insert(implementationProjects).values([
      {
        id: projectAlphaId,
        workspaceId: workspaceAlphaId,
        customerId: customerAlphaId,
        name: 'Fictional Alpha Rollout',
        objective: 'Verify workspace isolation using synthetic records.',
      },
      {
        id: projectBetaId,
        workspaceId: workspaceBetaId,
        customerId: customerBetaId,
        name: 'Fictional Beta Rollout',
        objective: 'Verify fail-closed repository queries.',
      },
    ]);
  });

  afterAll(async () => {
    await client?.close();
    await container?.stop();
  });

  function database(): DatabaseClient {
    if (client === undefined) {
      throw new Error('PostgreSQL test client was not started.');
    }

    return client;
  }

  it('upgrades a seeded 0024 database through 0025 without weakening canonical triggers', async () => {
    if (container === undefined)
      throw new Error('PostgreSQL upgrade container was not started.');
    const databaseName = 'launchpath_upgrade_0025';
    const databaseUrl = new URL(container.getConnectionUri());
    databaseUrl.pathname = `/${databaseName}`;
    const migrations24 = await migrationSlice(24);
    const migrations25 = await migrationSlice(25);
    let upgradeClient: DatabaseClient | undefined;
    try {
      await database().sql.unsafe(`create database "${databaseName}"`);
      upgradeClient = createDatabaseClient(databaseUrl.toString());
      await migrate(upgradeClient.db, { migrationsFolder: migrations24 });
      await upgradeClient.sql`
          insert into workspaces (id, slug, name)
          values ('workspace_upgrade_fixture', 'upgrade-fixture', 'Fictional Upgrade Workspace')
        `;
      await upgradeClient.sql`
          insert into customers (id, workspace_id, name, is_fictional)
          values ('customer_upgrade_fixture', 'workspace_upgrade_fixture', 'Fictional Upgrade Company', true)
        `;
      await upgradeClient.sql`
          insert into implementation_projects (
            id, workspace_id, customer_id, slug, name, objective, is_canonical_seed
          ) values (
            'project_upgrade_fixture',
            'workspace_upgrade_fixture',
            'customer_upgrade_fixture',
            'upgrade-fixture',
            'Fictional Upgrade Project',
            'Verify the canonical migration upgrade path.',
            true
          )
        `;
      await upgradeClient.sql`
          insert into data_sources (
            id, workspace_id, project_id, name, format, is_synthetic
          ) values (
            'source_upgrade_fixture',
            'workspace_upgrade_fixture',
            'project_upgrade_fixture',
            'Fictional upgrade source',
            'csv',
            true
          )
        `;
      await upgradeClient.sql`
          insert into data_uploads (
            id, workspace_id, project_id, data_source_id, original_filename,
            safe_filename, storage_key, mime_type, byte_size, row_count,
            column_count, checksum, expires_at, synthetic_data_declared, status
          ) values (
            'upload_upgrade_fixture',
            'workspace_upgrade_fixture',
            'project_upgrade_fixture',
            'source_upgrade_fixture',
            'Fictional-Upgrade.csv',
            'Fictional-Upgrade.csv',
            'stored_object_aaaaaaaaaaaaaaaa',
            'text/csv',
            64,
            1,
            2,
            'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            '2026-08-27T00:00:00.000Z',
            true,
            'validated'
          )
        `;

      await migrate(upgradeClient.db, { migrationsFolder: migrations25 });

      const [upgraded] = await upgradeClient.sql<
        Array<{
          processing_authority_declared: boolean;
          lifecycle_outcome: string;
        }>
      >`
          select processing_authority_declared, lifecycle_outcome
          from data_uploads
          where id = 'upload_upgrade_fixture'
        `;
      expect(upgraded).toEqual({
        processing_authority_declared: true,
        lifecycle_outcome: 'pre-wp10-synthetic-fixture',
      });
      await expect(
        upgradeClient.sql`
            update data_uploads
            set lifecycle_outcome = 'unsafe-trigger-bypass'
            where id = 'upload_upgrade_fixture'
          `,
      ).rejects.toThrow('canonical public project records are read-only');
      const [trigger] = await upgradeClient.sql<Array<{ tgenabled: string }>>`
          select tgenabled
          from pg_trigger
          where tgname = 'data_uploads_canonical_read_only'
        `;
      expect(trigger?.tgenabled).toBe('O');
    } finally {
      await upgradeClient?.close();
      await database().sql.unsafe(
        `drop database if exists "${databaseName}" with (force)`,
      );
      await Promise.all([
        rm(migrations24, { recursive: true, force: true }),
        rm(migrations25, { recursive: true, force: true }),
      ]);
    }
  }, 120_000);

  it('upgrades seeded 0025 mapping evidence through 0026 and retains canonical triggers', async () => {
    if (container === undefined)
      throw new Error('PostgreSQL upgrade container was not started.');
    const databaseName = 'launchpath_upgrade_0026';
    const databaseUrl = new URL(container.getConnectionUri());
    databaseUrl.pathname = `/${databaseName}`;
    const migrations25 = await migrationSlice(25);
    const migrations26 = await migrationSlice(26);
    let upgradeClient: DatabaseClient | undefined;
    try {
      await database().sql.unsafe(`create database "${databaseName}"`);
      upgradeClient = createDatabaseClient(databaseUrl.toString());
      await migrate(upgradeClient.db, { migrationsFolder: migrations25 });
      await upgradeClient.sql`
        insert into workspaces (id, slug, name)
        values ('workspace_mapping_upgrade', 'mapping-upgrade', 'Fictional Mapping Upgrade')
      `;
      await upgradeClient.sql`
        insert into customers (id, workspace_id, name, is_fictional)
        values ('customer_mapping_upgrade', 'workspace_mapping_upgrade', 'Fictional Mapping Company', true)
      `;
      await upgradeClient.sql`
        insert into implementation_projects (
          id, workspace_id, customer_id, slug, name, objective, is_canonical_seed
        ) values (
          'project_mapping_upgrade', 'workspace_mapping_upgrade',
          'customer_mapping_upgrade', 'mapping-upgrade', 'Fictional Mapping Project',
          'Retain immutable mapping evidence through upgrade.', true
        )
      `;
      await upgradeClient.sql`
        insert into target_objects (
          id, workspace_id, project_id, key, name, version_number, status,
          published_at, created_at
        ) values
        (
          'target_mapping_upgrade_v1', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'organisation', 'Fictional Organisation',
          1, 'superseded', '2026-08-25T09:00:00.000Z', '2026-08-25T09:00:00.000Z'
        ),
        (
          'target_mapping_upgrade', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'organisation', 'Fictional Organisation',
          2, 'published', '2026-08-25T10:00:00.000Z', '2026-08-25T10:00:00.000Z'
        )
      `;
      await upgradeClient.sql`
        insert into target_fields (
          id, workspace_id, project_id, target_object_id, key, label,
          data_type, required, sort_order, created_at
        ) values (
          'field_mapping_upgrade', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'target_mapping_upgrade', 'name', 'Name',
          'text', true, 1, '2026-08-25T10:00:00.000Z'
        )
      `;
      await upgradeClient.sql`
        insert into mapping_sets (
          id, workspace_id, project_id, target_object_id, version_number,
          status, created_at
        ) values
        (
          'mapping_upgrade_history_v1', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'target_mapping_upgrade_v1', 1,
          'superseded', '2026-08-25T09:01:00.000Z'
        ),
        (
          'mapping_upgrade_v1', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'target_mapping_upgrade', 1,
          'published', '2026-08-25T10:01:00.000Z'
        )
      `;
      await upgradeClient.sql`
        insert into mapping_rules (
          id, workspace_id, project_id, mapping_set_id, target_field_key,
          rule_kind, configuration, sort_order, created_at
        ) values
        (
          'mapping_rule_upgrade_history', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'mapping_upgrade_history_v1', 'name', 'trim',
          '{"source":"company_name"}'::jsonb, 1, '2026-08-25T09:01:00.000Z'
        ),
        (
          'mapping_rule_upgrade', 'workspace_mapping_upgrade',
          'project_mapping_upgrade', 'mapping_upgrade_v1', 'name', 'trim',
          '{"source":"company_name"}'::jsonb, 1, '2026-08-25T10:01:00.000Z'
        )
      `;

      await migrate(upgradeClient.db, { migrationsFolder: migrations26 });

      const [upgraded] = await upgradeClient.sql<
        Array<{ published_at: Date | string; version: number }>
      >`
        select published_at, version
        from mapping_sets
        where id = 'mapping_upgrade_v1'
      `;
      expect(timestampIso(upgraded?.published_at)).toBe(
        '2026-08-25T10:01:00.000Z',
      );
      expect(upgraded?.version).toBe(1);
      const [targetHistory] = await upgradeClient.sql<
        Array<{
          published_at: Date | string;
          superseded_at: Date | string;
        }>
      >`
        select published_at, superseded_at
        from target_objects
        where id = 'target_mapping_upgrade_v1'
      `;
      expect(timestampIso(targetHistory?.superseded_at)).toBe(
        timestampIso(targetHistory?.published_at),
      );
      const [mappingHistory] = await upgradeClient.sql<
        Array<{
          published_at: Date | string;
          superseded_at: Date | string;
        }>
      >`
        select published_at, superseded_at
        from mapping_sets
        where id = 'mapping_upgrade_history_v1'
      `;
      expect(timestampIso(mappingHistory?.published_at)).toBe(
        '2026-08-25T09:01:00.000Z',
      );
      expect(timestampIso(mappingHistory?.superseded_at)).toBe(
        timestampIso(mappingHistory?.published_at),
      );
      await expect(
        upgradeClient.sql`
          update mapping_sets set name = 'Attempted rewrite'
          where id = 'mapping_upgrade_v1'
        `,
      ).rejects.toThrow('canonical public project records are read-only');
      await expect(
        upgradeClient.sql`
          update target_objects set name = 'Attempted rewrite'
          where id = 'target_mapping_upgrade'
        `,
      ).rejects.toThrow('canonical public project records are read-only');
      const triggers = await upgradeClient.sql<Array<{ tgname: string }>>`
        select tgname from pg_trigger
        where tgname in (
          'mapping_sets_canonical_read_only',
          'mapping_sets_published_immutable',
          'mapping_rules_published_immutable',
          'target_objects_canonical_read_only',
          'target_objects_published_immutable'
        ) and tgenabled = 'O'
      `;
      expect(triggers.map(({ tgname }) => tgname).sort()).toEqual([
        'mapping_rules_published_immutable',
        'mapping_sets_canonical_read_only',
        'mapping_sets_published_immutable',
        'target_objects_canonical_read_only',
        'target_objects_published_immutable',
      ]);
    } finally {
      await upgradeClient?.close();
      await database().sql.unsafe(
        `drop database if exists "${databaseName}" with (force)`,
      );
      await Promise.all([
        rm(migrations25, { recursive: true, force: true }),
        rm(migrations26, { recursive: true, force: true }),
      ]);
    }
  }, 120_000);

  it('applies the initial migration to an empty PostgreSQL database', async () => {
    const rows = await database().sql<{ table_name: string }[]>`
      select table_name
      from information_schema.tables
      where table_schema = 'public'
      order by table_name
    `;

    expect(rows.map(({ table_name }) => table_name)).toEqual(
      expect.arrayContaining([
        'audit_events',
        'approval_events',
        'auth_accounts',
        'auth_rate_limits',
        'auth_sessions',
        'auth_users',
        'auth_verifications',
        'change_requests',
        'configuration_decision_options',
        'configuration_decision_requirements',
        'configuration_decisions',
        'corpus_chunks',
        'corpus_documents',
        'customers',
        'data_sources',
        'data_uploads',
        'demo_sandbox_rate_limits',
        'demo_sandbox_sessions',
        'demo_sandbox_uploads',
        'implementation_projects',
        'milestones',
        'project_workstreams',
        'process_maps',
        'process_step_requirements',
        'process_step_revisions',
        'process_steps',
        'project_template_versions',
        'project_templates',
        'questionnaire_questions',
        'questionnaire_responses',
        'questionnaire_runs',
        'questionnaire_templates',
        'requirements',
        'scope_baselines',
        'scope_item_requirements',
        'scope_items',
        'risks',
        'seed_versions',
        'stakeholders',
        'tasks',
        'target_fields',
        'target_objects',
        'users',
        'workspace_access_events',
        'workspace_memberships',
        'workspaces',
      ]),
    );
  });

  it('creates a hashed credential account and database session', async () => {
    const auth = createLaunchPathAuth(database().db, {
      baseUrl: 'https://launchpath.example',
      secret: 'fictional-auth-secret-that-is-at-least-32-characters',
    });

    const signUp = await auth.api.signUpEmail({
      body: {
        name: 'Fictional Workspace Owner',
        email: 'owner@fictional.test',
        password: 'synthetic-only-password',
      },
    });

    expect(signUp.user.email).toBe('owner@fictional.test');
    const [account] = await database()
      .db.select()
      .from(authAccounts)
      .where(eq(authAccounts.userId, signUp.user.id));
    expect(account?.providerId).toBe('credential');
    expect(account?.password).not.toBe('synthetic-only-password');
    expect(account?.password).toContain(':');

    const signIn = await auth.api.signInEmail({
      body: {
        email: 'owner@fictional.test',
        password: 'synthetic-only-password',
      },
    });
    expect(signIn.user.id).toBe(signUp.user.id);
  });

  it('maps an identity and atomically creates only its owned workspace access', async () => {
    const repository = new PostgresWorkspaceAccessRepository(database().db);
    const user = await repository.ensureApplicationUser({
      authSubject: 'fictional-auth-subject-owner',
      displayName: 'Fictional Workspace Owner',
      occurredAt: isoTimestamp('2026-08-25T12:00:00.000Z'),
      principalId: principalId('principal-fictional-owner'),
    });
    const ownedWorkspaceId = deterministicId<'workspace'>(
      'workspace',
      'fictional-auth-subject-owner:fictional-owner-room',
    );

    const result = await repository.createOwnedWorkspace({
      id: workspaceId(ownedWorkspaceId),
      eventId: entityId<'workspace-access-event'>('access_event_owner_room'),
      membershipId: entityId<'workspace-membership'>('membership_owner_room'),
      ownerUserId: user.id,
      name: 'Fictional Owner Room',
      slug: 'fictional-owner-room',
      occurredAt: isoTimestamp('2026-08-25T12:01:00.000Z'),
    });

    expect(result.created).toBe(true);
    await expect(repository.listForUser(user.id)).resolves.toEqual([
      expect.objectContaining({
        id: ownedWorkspaceId,
        role: 'owner',
        slug: 'fictional-owner-room',
        status: 'active',
      }),
    ]);
    await expect(
      repository.findForUserBySlug(user.id, 'fictional-beta'),
    ).resolves.toBeNull();

    const duplicate = await repository.createOwnedWorkspace({
      id: workspaceId('workspace_duplicate_owner_room'),
      eventId: entityId<'workspace-access-event'>('access_event_duplicate'),
      membershipId: entityId<'workspace-membership'>('membership_duplicate'),
      ownerUserId: user.id,
      name: 'Duplicate Fictional Owner Room',
      slug: 'fictional-owner-room',
      occurredAt: isoTimestamp('2026-08-25T12:02:00.000Z'),
    });
    expect(duplicate).toEqual({ created: false, reason: 'slug-taken' });
    await expect(
      database()
        .db.select()
        .from(workspaceMemberships)
        .where(eq(workspaceMemberships.id, 'membership_duplicate')),
    ).resolves.toEqual([]);
    await expect(
      database()
        .db.select()
        .from(workspaceAccessEvents)
        .where(eq(workspaceAccessEvents.id, 'access_event_duplicate')),
    ).resolves.toEqual([]);
    expect(
      await database()
        .db.select()
        .from(users)
        .where(eq(users.authSubject, 'fictional-auth-subject-owner')),
    ).toHaveLength(1);

    await expect(
      database()
        .db.update(workspaceAccessEvents)
        .set({ action: 'workspace.rewritten' })
        .where(eq(workspaceAccessEvents.id, 'access_event_owner_room')),
    ).rejects.toThrow();
  });

  it('publishes immutable sequential template versions and clones an exact source', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    if (owner === undefined) throw new Error('Missing fictional owner.');
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (ownedWorkspace === undefined)
      throw new Error('Missing fictional workspace.');

    const repository = new PostgresProjectTemplateRepository(database().db);
    const templateId = entityId<'project-template'>('template_synthetic_saas');
    const initialContent = {
      workstreams: ['Discovery'],
      discoveryQuestions: ['What fictional outcome defines success?'],
      initialScope: {
        inScope: ['Synthetic workflow'],
        outOfScope: ['Production migration'],
        assumptions: ['Fictional data only'],
      },
    } as const;
    const created = await repository.createDraft({
      id: templateId,
      workspaceId: workspaceId(ownedWorkspace.id),
      slug: 'synthetic-saas',
      name: 'Synthetic SaaS implementation',
      description: 'A fictional starter template.',
      content: initialContent,
      actorUserId: entityId<'user'>(owner.id),
      eventId: entityId<'workspace-access-event'>('event_template_created'),
      occurredAt: isoTimestamp('2026-08-25T13:00:00.000Z'),
    });
    expect(created.ok).toBe(true);

    const publishedOne = await repository.publish({
      workspaceId: workspaceId(ownedWorkspace.id),
      templateId,
      versionId: entityId<'project-template-version'>('template_version_1'),
      expectedVersion: 1,
      actorUserId: entityId<'user'>(owner.id),
      eventId: entityId<'workspace-access-event'>('event_template_published_1'),
      occurredAt: isoTimestamp('2026-08-25T13:05:00.000Z'),
    });
    expect(publishedOne.ok).toBe(true);

    const changedContent = {
      ...initialContent,
      workstreams: ['Discovery', 'Configuration'],
    } as const;
    const updated = await repository.updateDraft({
      workspaceId: workspaceId(ownedWorkspace.id),
      templateId,
      expectedVersion: 2,
      name: 'Synthetic SaaS implementation',
      description: 'A fictional starter template with configuration.',
      content: changedContent,
      actorUserId: entityId<'user'>(owner.id),
      eventId: entityId<'workspace-access-event'>('event_template_updated'),
      occurredAt: isoTimestamp('2026-08-25T13:10:00.000Z'),
    });
    expect(updated.ok).toBe(true);

    const publishedTwo = await repository.publish({
      workspaceId: workspaceId(ownedWorkspace.id),
      templateId,
      versionId: entityId<'project-template-version'>('template_version_2'),
      expectedVersion: 3,
      actorUserId: entityId<'user'>(owner.id),
      eventId: entityId<'workspace-access-event'>('event_template_published_2'),
      occurredAt: isoTimestamp('2026-08-25T13:15:00.000Z'),
    });
    expect(publishedTwo.ok).toBe(true);
    if (!publishedTwo.ok) throw new Error('Second template publish failed.');
    expect(publishedTwo.publishedVersion.versionNumber).toBe(2);

    const versions = await repository.listVersions(
      workspaceId(ownedWorkspace.id),
      templateId,
    );
    expect(versions.map((version) => version.versionNumber)).toEqual([2, 1]);
    expect(versions[1]?.content.workstreams).toEqual(['Discovery']);

    const clone = await repository.cloneVersion({
      id: entityId<'project-template'>('template_synthetic_clone'),
      workspaceId: workspaceId(ownedWorkspace.id),
      slug: 'synthetic-saas-clone',
      name: 'Synthetic SaaS clone',
      description: 'Cloned from the first immutable version.',
      content: initialContent,
      sourceTemplateId: templateId,
      sourceVersionNumber: 1,
      actorUserId: entityId<'user'>(owner.id),
      eventId: entityId<'workspace-access-event'>('event_template_cloned'),
      occurredAt: isoTimestamp('2026-08-25T13:20:00.000Z'),
    });
    expect(clone.ok).toBe(true);
    if (!clone.ok) throw new Error('Template clone failed.');
    expect(clone.template.draftContent.workstreams).toEqual(['Discovery']);

    await expect(
      database()
        .db.update(projectTemplateVersions)
        .set({ name: 'Rewritten immutable version' })
        .where(eq(projectTemplateVersions.id, 'template_version_1')),
    ).rejects.toThrow();
    expect(
      await database()
        .db.select()
        .from(projectTemplates)
        .where(eq(projectTemplates.workspaceId, ownedWorkspace.id)),
    ).toHaveLength(2);
  });

  it('creates a complete private project atomically from one template version', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (owner === undefined || ownedWorkspace === undefined) {
      throw new Error('Missing fictional project-creation context.');
    }

    const repository = new PostgresPrivateProjectRepository(database().db);
    const result = await repository.createFromTemplate({
      workspaceId: workspaceId(ownedWorkspace.id),
      actorUserId: entityId<'user'>(owner.id),
      projectId: entityId<'implementation-project'>('private_project_atlas'),
      customerId: entityId<'customer'>('private_customer_atlas'),
      implementationOwnerId: entityId<'stakeholder'>('private_owner_atlas'),
      customerOwnerId: entityId<'stakeholder'>('private_customer_owner_atlas'),
      questionnaireTemplateId: entityId<'questionnaire-template'>(
        'private_questionnaire_atlas',
      ),
      questionnaireRunId: entityId<'questionnaire-run'>('private_run_atlas'),
      baselineId: entityId<'scope-baseline'>('private_baseline_atlas'),
      auditEventId: entityId<'audit-event'>('private_audit_atlas_created'),
      correlationId: correlationId('private-project-atlas-created'),
      templateVersionId:
        entityId<'project-template-version'>('template_version_1'),
      slug: 'fictional-atlas-rollout',
      name: 'Fictional Atlas Rollout',
      objective: 'Validate one synthetic workflow from discovery to scope.',
      customerName: 'Fictional Atlas Company',
      implementationOwnerName: 'Fictional Implementation Lead',
      customerOwnerName: 'Fictional Operations Owner',
      targetGoLiveDate: '2026-12-01',
      occurredAt: isoTimestamp('2026-08-25T14:00:00.000Z'),
    });

    expect(result).toEqual({
      ok: true,
      project: expect.objectContaining({
        slug: 'fictional-atlas-rollout',
        templateVersion: 1,
        workstreamCount: 1,
        questionCount: 1,
        scopeItemCount: 3,
      }),
    });
    const [storedProject] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, 'private_project_atlas'));
    expect(storedProject).toEqual(
      expect.objectContaining({
        isCanonicalSeed: false,
        sourceTemplateVersionId: 'template_version_1',
      }),
    );
    expect(
      await database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, 'private_audit_atlas_created')),
    ).toHaveLength(1);

    const unavailable = await repository.createFromTemplate({
      workspaceId: workspaceId(ownedWorkspace.id),
      actorUserId: entityId<'user'>(owner.id),
      projectId: entityId<'implementation-project'>('private_project_missing'),
      customerId: entityId<'customer'>('private_customer_missing'),
      implementationOwnerId: entityId<'stakeholder'>('private_owner_missing'),
      customerOwnerId: entityId<'stakeholder'>(
        'private_customer_owner_missing',
      ),
      questionnaireTemplateId: entityId<'questionnaire-template'>(
        'private_questionnaire_missing',
      ),
      questionnaireRunId: entityId<'questionnaire-run'>('private_run_missing'),
      baselineId: entityId<'scope-baseline'>('private_baseline_missing'),
      auditEventId: entityId<'audit-event'>('private_audit_missing'),
      correlationId: correlationId('private-project-missing'),
      templateVersionId:
        entityId<'project-template-version'>('missing-version'),
      slug: 'fictional-missing-rollout',
      name: 'Fictional Missing Rollout',
      objective: 'Prove unavailable templates leave no partial project.',
      customerName: 'Fictional Missing Company',
      implementationOwnerName: 'Fictional Lead',
      customerOwnerName: 'Fictional Owner',
      targetGoLiveDate: null,
      occurredAt: isoTimestamp('2026-08-25T14:05:00.000Z'),
    });
    expect(unavailable).toEqual({
      ok: false,
      reason: 'template-unavailable',
    });
    await expect(
      database()
        .db.select()
        .from(customers)
        .where(eq(customers.id, 'private_customer_missing')),
    ).resolves.toEqual([]);

    const duplicate = await repository.createFromTemplate({
      workspaceId: workspaceId(ownedWorkspace.id),
      actorUserId: entityId<'user'>(owner.id),
      projectId: entityId<'implementation-project'>(
        'private_project_duplicate',
      ),
      customerId: entityId<'customer'>('private_customer_duplicate'),
      implementationOwnerId: entityId<'stakeholder'>('private_owner_duplicate'),
      customerOwnerId: entityId<'stakeholder'>(
        'private_customer_owner_duplicate',
      ),
      questionnaireTemplateId: entityId<'questionnaire-template'>(
        'private_questionnaire_duplicate',
      ),
      questionnaireRunId: entityId<'questionnaire-run'>(
        'private_run_duplicate',
      ),
      baselineId: entityId<'scope-baseline'>('private_baseline_duplicate'),
      auditEventId: entityId<'audit-event'>('private_audit_duplicate'),
      correlationId: correlationId('private-project-duplicate'),
      templateVersionId:
        entityId<'project-template-version'>('template_version_1'),
      slug: 'fictional-atlas-rollout',
      name: 'Duplicate Fictional Atlas Rollout',
      objective: 'Prove duplicate slugs roll back the entire transaction.',
      customerName: 'Duplicate Fictional Atlas Company',
      implementationOwnerName: 'Fictional Duplicate Lead',
      customerOwnerName: 'Fictional Duplicate Owner',
      targetGoLiveDate: null,
      occurredAt: isoTimestamp('2026-08-25T14:10:00.000Z'),
    });
    expect(duplicate).toEqual({ ok: false, reason: 'slug-taken' });
    await expect(
      database()
        .db.select()
        .from(customers)
        .where(eq(customers.id, 'private_customer_duplicate')),
    ).resolves.toEqual([]);
  });

  it('reserves, audits, validates, retries, and tombstones a bounded private upload', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (owner === undefined || ownedWorkspace === undefined)
      throw new Error('Missing fictional private upload context.');

    const repository = new PostgresPrivateUploadRepository(database().db);
    await expect(
      repository.listCleanupCandidates(
        new Date('2026-08-26T00:00:00.000Z'),
        100,
      ),
    ).resolves.toEqual({ uploads: [], hasMore: false });
    const privateWorkspaceId = workspaceId(ownedWorkspace.id);
    const privateProjectId = entityId<'implementation-project'>(
      'private_project_atlas',
    );
    const actorUserId = entityId<'user'>(owner.id);
    const uploadId = entityId<'data-upload'>('private_upload_synthetic_atlas');
    const dataSourceId = entityId<'data-source'>(
      'private_upload_source_synthetic_atlas',
    );
    const storageKey = `upl_${'a'.repeat(32)}`;
    const byteSize = new TextEncoder().encode(
      'id,name\n1,Fictional Person\n',
    ).byteLength;
    const reservationInput = {
      uploadId,
      dataSourceId,
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_synthetic_reserved',
      ),
      correlationId: correlationId('private-upload-synthetic-reserved'),
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      actorUserId,
      expectedProjectVersion: 1,
      storageKey,
      safeFilename: 'Synthetic-Contacts.csv',
      mimeType: 'text/csv',
      declaredBytes: byteSize,
      syntheticDataDeclared: true,
      processingAuthorityDeclared: true,
      expiresAt: isoTimestamp('2026-08-26T14:20:00.000Z'),
      grantExpiresAt: isoTimestamp('2026-08-25T14:25:00.000Z'),
      occurredAt: isoTimestamp('2026-08-25T14:20:00.000Z'),
      csvLimits: DEFAULT_PRIVATE_CSV_LIMITS,
      abuseLimits: DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
    } as const;

    const reserved = await repository.reserve(reservationInput);
    expect(reserved).toEqual({
      ok: true,
      reservation: expect.objectContaining({
        storageKey,
        upload: expect.objectContaining({
          id: uploadId,
          status: 'pending',
          version: 1,
        }),
      }),
    });

    const [reservedAudit] = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.id, 'private_upload_audit_synthetic_reserved'));
    expect(reservedAudit).toEqual(
      expect.objectContaining({
        action: 'data-upload.reserved',
        entityId: uploadId,
        afterSummary: {
          status: 'pending',
          outcome: 'reserved',
          version: 1,
        },
      }),
    );
    expect(JSON.stringify(reservedAudit)).not.toContain('Synthetic-Contacts');
    expect(JSON.stringify(reservedAudit)).not.toContain(storageKey);

    const firstClaimId = entityId<'validation-claim'>(
      'private_validation_claim_first',
    );
    const recoveredClaimId = entityId<'validation-claim'>(
      'private_validation_claim_recovered',
    );
    await expect(
      repository.claimValidation({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId: firstClaimId,
        occurredAt: isoTimestamp('2026-08-25T14:20:15.000Z'),
        leaseExpiresAt: isoTimestamp('2026-08-25T14:22:15.000Z'),
      }),
    ).resolves.toMatchObject({ state: 'claimed', claimId: firstClaimId });
    await expect(
      repository.claimValidation({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId: entityId<'validation-claim'>(
          'private_validation_claim_concurrent',
        ),
        occurredAt: isoTimestamp('2026-08-25T14:21:00.000Z'),
        leaseExpiresAt: isoTimestamp('2026-08-25T14:23:00.000Z'),
      }),
    ).resolves.toEqual({ state: 'busy' });
    const expiredLeaseAuditId = entityId<'audit-event'>(
      'private_upload_audit_expired_lease',
    );
    await expect(
      repository.finalize({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId: firstClaimId,
        checksum: `sha256:${'2'.repeat(64)}`,
        validated: {
          safeFilename: 'Synthetic-Contacts.csv',
          byteSize,
          rowCount: 1,
          columnCount: 2,
        },
        occurredAt: isoTimestamp('2026-08-25T14:22:15.000Z'),
        auditEventId: expiredLeaseAuditId,
        correlationId: correlationId('private-upload-expired-lease'),
        actorId: actorUserId,
        actorKind: 'authenticated-member',
        auditSource: 'application',
      }),
    ).resolves.toBe('claim-lost');
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, expiredLeaseAuditId)),
    ).resolves.toEqual([]);
    await expect(
      repository.claimValidation({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId: recoveredClaimId,
        occurredAt: isoTimestamp('2026-08-25T14:22:16.000Z'),
        leaseExpiresAt: isoTimestamp('2026-08-25T14:24:16.000Z'),
      }),
    ).resolves.toMatchObject({
      state: 'claimed',
      claimId: recoveredClaimId,
    });
    const [beforeStaleCleanup] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    await expect(
      repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        validationClaimId: firstClaimId,
        occurredAt: isoTimestamp('2026-08-25T14:22:17.000Z'),
        outcome: 'rejected',
      }),
    ).resolves.toEqual({ state: 'claim-lost' });
    const [afterStaleCleanup] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    expect(afterStaleCleanup).toEqual(beforeStaleCleanup);

    const stale = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_stale'),
      dataSourceId: entityId<'data-source'>('private_upload_source_stale'),
      auditEventId: entityId<'audit-event'>('private_upload_audit_stale'),
      correlationId: correlationId('private-upload-stale'),
      expectedProjectVersion: 99,
      storageKey: `upl_${'b'.repeat(32)}`,
    });
    expect(stale).toEqual({
      ok: false,
      reason: 'project-version-conflict',
    });
    await expect(
      database()
        .db.select()
        .from(dataSources)
        .where(eq(dataSources.id, 'private_upload_source_stale')),
    ).resolves.toEqual([]);

    const crossWorkspace = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_cross_workspace'),
      dataSourceId: entityId<'data-source'>(
        'private_upload_source_cross_workspace',
      ),
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_cross_workspace',
      ),
      correlationId: correlationId('private-upload-cross-workspace'),
      workspaceId: workspaceBetaId,
      storageKey: `upl_${'c'.repeat(32)}`,
    });
    expect(crossWorkspace).toEqual({ ok: false, reason: 'not-found' });

    const identityRateLimited = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_identity_rate'),
      dataSourceId: entityId<'data-source'>(
        'private_upload_source_identity_rate',
      ),
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_identity_rate',
      ),
      correlationId: correlationId('private-upload-identity-rate'),
      storageKey: `upl_${'d'.repeat(32)}`,
      abuseLimits: {
        ...DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
        identityUploadsPerHour: 1,
      },
    });
    expect(identityRateLimited).toEqual({
      ok: false,
      reason: 'identity-rate-limit',
    });

    const globalDailyLimited = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_global_daily'),
      dataSourceId: entityId<'data-source'>(
        'private_upload_source_global_daily',
      ),
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_global_daily',
      ),
      correlationId: correlationId('private-upload-global-daily'),
      workspaceId: workspaceBetaId,
      projectId: projectBetaId,
      storageKey: `upl_${'9'.repeat(32)}`,
      abuseLimits: {
        ...DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
        globalUploadsPerDay: 1,
      },
    });
    expect(globalDailyLimited).toEqual({
      ok: false,
      reason: 'global-daily-rate-limit',
    });

    const quotaLimited = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_quota'),
      dataSourceId: entityId<'data-source'>('private_upload_source_quota'),
      auditEventId: entityId<'audit-event'>('private_upload_audit_quota'),
      correlationId: correlationId('private-upload-quota'),
      storageKey: `upl_${'e'.repeat(32)}`,
      abuseLimits: {
        ...DEFAULT_PRIVATE_UPLOAD_ABUSE_LIMITS,
        workspaceStoredBytes: byteSize,
      },
    });
    expect(quotaLimited).toEqual({
      ok: false,
      reason: 'workspace-storage-quota',
    });

    await database().db.insert(implementationProjects).values({
      id: 'private_upload_canonical_fixture',
      workspaceId: workspaceAlphaId,
      customerId: customerAlphaId,
      slug: 'private-upload-canonical-fixture',
      name: 'Fictional canonical upload fixture',
      objective: 'Prove canonical project uploads remain disabled.',
      isCanonicalSeed: true,
    });
    const canonical = await repository.reserve({
      ...reservationInput,
      uploadId: entityId<'data-upload'>('private_upload_canonical'),
      dataSourceId: entityId<'data-source'>('private_upload_source_canonical'),
      auditEventId: entityId<'audit-event'>('private_upload_audit_canonical'),
      correlationId: correlationId('private-upload-canonical'),
      workspaceId: workspaceAlphaId,
      projectId: entityId<'implementation-project'>(
        'private_upload_canonical_fixture',
      ),
      storageKey: `upl_${'f'.repeat(32)}`,
    });
    expect(canonical).toEqual({
      ok: false,
      reason: 'canonical-project',
    });

    const checksum = `sha256:${'1'.repeat(64)}`;
    await expect(
      repository.finalize({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId: recoveredClaimId,
        checksum,
        validated: {
          safeFilename: 'Synthetic-Contacts.csv',
          byteSize,
          rowCount: 1,
          columnCount: 2,
        },
        occurredAt: isoTimestamp('2026-08-25T14:23:00.000Z'),
        auditEventId: entityId<'audit-event'>(
          'private_upload_audit_synthetic_validated',
        ),
        correlationId: correlationId('private-upload-synthetic-validated'),
        actorId: actorUserId,
        actorKind: 'authenticated-member',
        auditSource: 'application',
      }),
    ).resolves.toBe('finalized');
    const [validatedUpload] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    expect(validatedUpload).toEqual(
      expect.objectContaining({
        status: 'validated',
        validationClaimId: null,
        validationLeaseExpiresAt: null,
      }),
    );

    expect(
      await repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        expectedVersion: 2,
        occurredAt: isoTimestamp('2026-08-25T14:23:10.000Z'),
        outcome: 'user-deleted',
      }),
    ).toEqual({
      state: 'ready',
      storageKey,
      version: 3,
      outcome: 'user-deleted',
      cleanupNotBefore: new Date('2026-08-25T14:25:00.000Z'),
    });
    await repository.recordCleanupFailure({
      uploadId,
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      occurredAt: isoTimestamp('2026-08-25T14:23:20.000Z'),
      outcome: 'user-deleted',
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_synthetic_retry',
      ),
      correlationId: correlationId('private-upload-synthetic-retry'),
      actorId: actorUserId,
      actorKind: 'authenticated-member',
      auditSource: 'application',
    });
    expect(
      await repository.listCleanupCandidates(
        new Date('2026-08-25T14:23:30.000Z'),
        100,
      ),
    ).toEqual({
      uploads: [
        expect.objectContaining({
          id: uploadId,
          status: 'cleanup-failed',
          cleanupOutcome: 'user-deleted',
        }),
      ],
      hasMore: false,
    });
    expect(
      await repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        occurredAt: isoTimestamp('2026-08-25T14:23:30.000Z'),
        outcome: 'user-deleted',
      }),
    ).toEqual({
      state: 'ready',
      storageKey,
      version: 5,
      outcome: 'user-deleted',
      cleanupNotBefore: new Date('2026-08-25T14:25:00.000Z'),
    });
    await repository.recordCleanupDeferred({
      uploadId,
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      occurredAt: isoTimestamp('2026-08-25T14:23:40.000Z'),
      outcome: 'user-deleted',
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_synthetic_deferred',
      ),
      correlationId: correlationId('private-upload-synthetic-deferred'),
      actorId: actorUserId,
      actorKind: 'authenticated-member',
      auditSource: 'application',
    });
    const [deferred] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    expect(deferred).toEqual(
      expect.objectContaining({
        storageKey,
        status: 'delete-pending',
        cleanupOutcome: 'user-deleted',
        lifecycleOutcome: 'user-deleted-awaiting-grant-expiry',
      }),
    );
    await expect(
      repository.listCleanupCandidates(
        new Date('2026-08-25T14:24:00.000Z'),
        100,
      ),
    ).resolves.toEqual({ uploads: [], hasMore: false });
    await expect(
      repository.listCleanupCandidates(
        new Date('2026-08-25T14:25:00.000Z'),
        100,
      ),
    ).resolves.toMatchObject({
      uploads: [
        {
          id: uploadId,
          status: 'delete-pending',
          cleanupOutcome: 'user-deleted',
        },
      ],
      hasMore: false,
    });
    expect(
      await repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        occurredAt: isoTimestamp('2026-08-25T14:25:00.000Z'),
        outcome: 'expired',
      }),
    ).toEqual({
      state: 'ready',
      storageKey,
      version: 7,
      outcome: 'user-deleted',
      cleanupNotBefore: new Date('2026-08-25T14:25:00.000Z'),
    });
    await repository.completeCleanup({
      uploadId,
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      occurredAt: isoTimestamp('2026-08-25T14:25:01.000Z'),
      outcome: 'expired',
      auditEventId: entityId<'audit-event'>(
        'private_upload_audit_synthetic_deleted',
      ),
      correlationId: correlationId('private-upload-synthetic-deleted'),
      actorId: actorUserId,
      actorKind: 'authenticated-member',
      auditSource: 'application',
    });

    const [tombstone] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    expect(tombstone).toEqual(
      expect.objectContaining({
        safeFilename: null,
        storageKey: null,
        mimeType: null,
        checksum,
        byteSize,
        rowCount: 1,
        columnCount: 2,
        status: 'deleted',
        lifecycleOutcome: 'user-deleted',
        cleanupOutcome: 'user-deleted',
        cleanupAttempts: 3,
        version: 8,
      }),
    );
    expect(
      await repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        occurredAt: isoTimestamp('2026-08-25T14:24:00.000Z'),
        outcome: 'user-deleted',
      }),
    ).toEqual({ state: 'complete' });
    const [redactedSource] = await database()
      .db.select()
      .from(dataSources)
      .where(eq(dataSources.id, dataSourceId));
    expect(redactedSource?.name).toBe('Removed synthetic CSV');
  });

  it('rejects finalization after logical expiry while the claim lease is live', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (owner === undefined || ownedWorkspace === undefined)
      throw new Error('Missing fictional private upload context.');

    const privateWorkspaceId = workspaceId(ownedWorkspace.id);
    const privateProjectId = entityId<'implementation-project'>(
      'private_project_atlas',
    );
    const uploadId = entityId<'data-upload'>('private_upload_logical_expiry');
    const dataSourceId = entityId<'data-source'>(
      'private_upload_source_logical_expiry',
    );
    const storageKey = `upl_${'8'.repeat(32)}`;
    const actorUserId = entityId<'user'>(owner.id);
    const claimId = entityId<'validation-claim'>(
      'private_validation_claim_logical_expiry',
    );
    const byteSize = new TextEncoder().encode(
      'id,name\n1,Fictional Person\n',
    ).byteLength;
    await database().db.insert(dataSources).values({
      id: dataSourceId,
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      name: 'Fictional logical-expiry source',
      format: 'csv',
      isSynthetic: true,
    });
    await database()
      .db.insert(dataUploads)
      .values({
        id: uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        dataSourceId,
        createdByUserId: actorUserId,
        safeFilename: 'Synthetic-Expiry.csv',
        storageKey,
        mimeType: 'text/csv',
        byteSize,
        expiresAt: new Date('2026-08-25T14:30:30.000Z'),
        grantExpiresAt: new Date('2026-08-25T14:30:20.000Z'),
        syntheticDataDeclared: true,
        processingAuthorityDeclared: true,
        createdAt: new Date('2026-08-25T14:30:00.000Z'),
        updatedAt: new Date('2026-08-25T14:30:00.000Z'),
      });
    const repository = new PostgresPrivateUploadRepository(database().db);
    await expect(
      repository.claimValidation({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId,
        occurredAt: isoTimestamp('2026-08-25T14:30:10.000Z'),
        leaseExpiresAt: isoTimestamp('2026-08-25T14:32:10.000Z'),
      }),
    ).resolves.toMatchObject({ state: 'claimed', claimId });

    const expiredAuditId = entityId<'audit-event'>(
      'private_upload_audit_logical_expiry',
    );
    await expect(
      repository.finalize({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        storageKey,
        claimId,
        checksum: `sha256:${'3'.repeat(64)}`,
        validated: {
          safeFilename: 'Synthetic-Expiry.csv',
          byteSize,
          rowCount: 1,
          columnCount: 2,
        },
        occurredAt: isoTimestamp('2026-08-25T14:30:30.000Z'),
        auditEventId: expiredAuditId,
        correlationId: correlationId('private-upload-logical-expiry'),
        actorId: actorUserId,
        actorKind: 'authenticated-member',
        auditSource: 'application',
      }),
    ).resolves.toBe('claim-lost');
    const [expiredUpload] = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.id, uploadId));
    expect(expiredUpload).toEqual(
      expect.objectContaining({
        status: 'pending',
        version: 1,
        validationClaimId: claimId,
      }),
    );
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, expiredAuditId)),
    ).resolves.toEqual([]);
    await expect(
      repository.beginCleanup({
        uploadId,
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        occurredAt: isoTimestamp('2026-08-25T14:30:31.000Z'),
        outcome: 'expired',
      }),
    ).resolves.toMatchObject({
      state: 'ready',
      storageKey,
      outcome: 'expired',
    });
  });

  it('maintains discovery evidence and traced requirements with optimistic versions', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (owner === undefined || ownedWorkspace === undefined) {
      throw new Error('Missing fictional discovery context.');
    }

    const repository = new PostgresPrivateWorkflowsRepository(database().db);
    const privateWorkspaceId = workspaceId(ownedWorkspace.id);
    const privateProjectId = entityId<'implementation-project'>(
      'private_project_atlas',
    );
    const initial = await repository.loadDiscovery(
      privateWorkspaceId,
      privateProjectId,
    );
    expect(initial).not.toBeNull();
    const question = initial?.questions[0];
    if (question === undefined) throw new Error('Missing discovery question.');
    expect(question.response).toBeNull();
    await expect(
      repository.loadDiscovery(workspaceId(workspaceAlphaId), privateProjectId),
    ).resolves.toBeNull();

    const deniedAuditId = entityId<'audit-event'>(
      'private_audit_response_cross_workspace',
    );
    await expect(
      repository.saveResponse({
        workspaceId: workspaceId(workspaceAlphaId),
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: deniedAuditId,
        correlationId: correlationId('private-response-cross-workspace'),
        occurredAt: isoTimestamp('2026-08-25T14:19:00.000Z'),
        questionId: question.id,
        currentResponseId: null,
        nextResponseId: entityId<'questionnaire-response'>(
          'private_response_cross_workspace',
        ),
        expectedVersion: 0,
        answer: 'This cross-workspace response must not persist.',
        clarification: null,
        intent: 'save',
      }),
    ).resolves.toEqual({ ok: false, reason: 'forbidden' });
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, deniedAuditId)),
    ).resolves.toEqual([]);

    const responseId = entityId<'questionnaire-response'>(
      'private_response_atlas_1',
    );
    const responseContext = {
      workspaceId: privateWorkspaceId,
      projectId: privateProjectId,
      actorUserId: entityId<'user'>(owner.id),
      questionId: question.id,
      currentResponseId: responseId,
      nextResponseId: entityId<'questionnaire-response'>(
        'private_response_atlas_unused',
      ),
      answer: 'The fictional operations team can complete one intake workflow.',
      clarification: null,
    } as const;

    await expect(
      repository.saveResponse({
        ...responseContext,
        currentResponseId: null,
        nextResponseId: responseId,
        expectedVersion: 0,
        intent: 'save',
        auditEventId: entityId<'audit-event'>('private_audit_response_draft'),
        correlationId: correlationId('private-response-atlas-draft'),
        occurredAt: isoTimestamp('2026-08-25T14:20:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveResponse({
        ...responseContext,
        expectedVersion: 1,
        intent: 'submit',
        auditEventId: entityId<'audit-event'>(
          'private_audit_response_submitted',
        ),
        correlationId: correlationId('private-response-atlas-submitted'),
        occurredAt: isoTimestamp('2026-08-25T14:21:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveResponse({
        ...responseContext,
        expectedVersion: 2,
        intent: 'clarify',
        clarification: 'Name the accountable fictional team.',
        auditEventId: entityId<'audit-event'>(
          'private_audit_response_clarification',
        ),
        correlationId: correlationId('private-response-atlas-clarification'),
        occurredAt: isoTimestamp('2026-08-25T14:22:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveResponse({
        ...responseContext,
        expectedVersion: 3,
        intent: 'submit',
        answer:
          'The fictional implementation team can complete one intake workflow.',
        auditEventId: entityId<'audit-event'>(
          'private_audit_response_resubmitted',
        ),
        correlationId: correlationId('private-response-atlas-resubmitted'),
        occurredAt: isoTimestamp('2026-08-25T14:23:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveResponse({
        ...responseContext,
        expectedVersion: 4,
        intent: 'confirm',
        answer:
          'The fictional implementation team can complete one intake workflow.',
        auditEventId: entityId<'audit-event'>(
          'private_audit_response_confirmed',
        ),
        correlationId: correlationId('private-response-atlas-confirmed'),
        occurredAt: isoTimestamp('2026-08-25T14:24:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });

    const requirementId = entityId<'requirement'>(
      'private_requirement_atlas_1',
    );
    await expect(
      repository.saveRequirement({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: entityId<'audit-event'>(
          'private_audit_requirement_saved',
        ),
        correlationId: correlationId('private-requirement-atlas-saved'),
        occurredAt: isoTimestamp('2026-08-25T14:25:00.000Z'),
        requirementId,
        expectedVersion: 0,
        key: 'REQ-001',
        statement: 'Provide a fictional intake workflow.',
        rationale: 'Supports the synthetic implementation objective.',
        acceptanceCriteria: 'A fictional member completes one intake.',
        priority: 'high',
        ownerStakeholderId: entityId<'stakeholder'>('private_owner_atlas'),
        sourceResponseId: responseId,
      }),
    ).resolves.toEqual({ ok: true });

    const conflictAuditId = entityId<'audit-event'>(
      'private_audit_requirement_conflict',
    );
    await expect(
      repository.saveRequirement({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: conflictAuditId,
        correlationId: correlationId('private-requirement-atlas-conflict'),
        occurredAt: isoTimestamp('2026-08-25T14:26:00.000Z'),
        requirementId,
        expectedVersion: 0,
        key: 'REQ-001',
        statement: 'Attempt a stale fictional requirement update.',
        rationale: 'This stale update must be rejected.',
        acceptanceCriteria: 'No mutation or audit record is committed.',
        priority: 'high',
        ownerStakeholderId: entityId<'stakeholder'>('private_owner_atlas'),
        sourceResponseId: responseId,
      }),
    ).resolves.toEqual({ ok: false, reason: 'version-conflict' });
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, conflictAuditId)),
    ).resolves.toEqual([]);

    const revisedResponseId = entityId<'questionnaire-response'>(
      'private_response_atlas_2',
    );
    await expect(
      repository.saveResponse({
        ...responseContext,
        nextResponseId: revisedResponseId,
        expectedVersion: 5,
        intent: 'save',
        answer: 'A revised fictional intake answer.',
        auditEventId: entityId<'audit-event'>('private_audit_response_revised'),
        correlationId: correlationId('private-response-atlas-revised'),
        occurredAt: isoTimestamp('2026-08-25T14:27:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });

    const discovery = await repository.loadDiscovery(
      privateWorkspaceId,
      privateProjectId,
    );
    expect(discovery?.questions[0]?.response).toEqual(
      expect.objectContaining({
        id: revisedResponseId,
        status: 'draft',
        supersedesResponseId: responseId,
        version: 1,
      }),
    );
    expect(discovery?.requirements[0]).toEqual(
      expect.objectContaining({
        id: requirementId,
        sourceResponseId: responseId,
        version: 1,
      }),
    );
    const [historicalResponse] = await database()
      .db.select()
      .from(questionnaireResponses)
      .where(eq(questionnaireResponses.id, responseId));
    expect(historicalResponse).toEqual(
      expect.objectContaining({ status: 'superseded', version: 6 }),
    );
  });

  it('publishes immutable scope and opens an audited successor draft', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    if (owner === undefined || ownedWorkspace === undefined) {
      throw new Error('Missing fictional scope context.');
    }

    const repository = new PostgresPrivateWorkflowsRepository(database().db);
    const privateWorkspaceId = workspaceId(ownedWorkspace.id);
    const privateProjectId = entityId<'implementation-project'>(
      'private_project_atlas',
    );
    const scope = await repository.loadScope(
      privateWorkspaceId,
      privateProjectId,
    );
    expect(scope?.currentBaseline).toEqual(
      expect.objectContaining({
        versionNumber: 1,
        status: 'draft',
        version: 1,
      }),
    );
    expect(scope?.items).toHaveLength(3);
    const inScopeItem = scope?.items.find((item) => item.type === 'in-scope');
    if (scope === null || inScopeItem === undefined) {
      throw new Error('Missing fictional scope item.');
    }

    await expect(
      repository.saveScopeItem({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: entityId<'audit-event'>('private_audit_scope_item_saved'),
        correlationId: correlationId('private-scope-item-atlas-saved'),
        occurredAt: isoTimestamp('2026-08-25T14:30:00.000Z'),
        baselineId: scope.currentBaseline.id,
        scopeItemId: inScopeItem.id,
        expectedVersion: 1,
        key: inScopeItem.key,
        type: inScopeItem.type,
        statement: 'Synthetic workflow with an explicit fictional owner.',
        ownerStakeholderId: entityId<'stakeholder'>('private_owner_atlas'),
        ownerException: null,
      }),
    ).resolves.toEqual({ ok: true });

    const conflictAuditId = entityId<'audit-event'>(
      'private_audit_scope_item_conflict',
    );
    await expect(
      repository.saveScopeItem({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: conflictAuditId,
        correlationId: correlationId('private-scope-item-atlas-conflict'),
        occurredAt: isoTimestamp('2026-08-25T14:31:00.000Z'),
        baselineId: scope.currentBaseline.id,
        scopeItemId: inScopeItem.id,
        expectedVersion: 1,
        key: inScopeItem.key,
        type: inScopeItem.type,
        statement: 'This stale scope update must not persist.',
        ownerStakeholderId: entityId<'stakeholder'>('private_owner_atlas'),
        ownerException: null,
      }),
    ).resolves.toEqual({ ok: false, reason: 'version-conflict' });
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, conflictAuditId)),
    ).resolves.toEqual([]);

    await expect(
      repository.publishScope({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: entityId<'audit-event'>('private_audit_scope_published'),
        correlationId: correlationId('private-scope-atlas-published'),
        occurredAt: isoTimestamp('2026-08-25T14:32:00.000Z'),
        baselineId: scope.currentBaseline.id,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveScopeItem({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: entityId<'audit-event'>(
          'private_audit_scope_locked_write',
        ),
        correlationId: correlationId('private-scope-atlas-locked-write'),
        occurredAt: isoTimestamp('2026-08-25T14:33:00.000Z'),
        baselineId: scope.currentBaseline.id,
        scopeItemId: inScopeItem.id,
        expectedVersion: 2,
        key: inScopeItem.key,
        type: inScopeItem.type,
        statement: 'Published history cannot be rewritten.',
        ownerStakeholderId: entityId<'stakeholder'>('private_owner_atlas'),
        ownerException: null,
      }),
    ).resolves.toEqual({ ok: false, reason: 'forbidden' });

    const nextBaselineId = entityId<'scope-baseline'>(
      'private_baseline_atlas_v2',
    );
    const staleBaselineAuditId = entityId<'audit-event'>(
      'private_audit_scope_next_stale',
    );
    await expect(
      repository.openNextScope({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: staleBaselineAuditId,
        correlationId: correlationId('private-scope-atlas-next-stale'),
        occurredAt: isoTimestamp('2026-08-25T14:34:00.000Z'),
        currentBaselineId: scope.currentBaseline.id,
        currentVersionNumber: 1,
        expectedVersion: 1,
        nextBaselineId,
      }),
    ).resolves.toEqual({ ok: false, reason: 'version-conflict' });
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, staleBaselineAuditId)),
    ).resolves.toEqual([]);
    await expect(
      repository.openNextScope({
        workspaceId: privateWorkspaceId,
        projectId: privateProjectId,
        actorUserId: entityId<'user'>(owner.id),
        auditEventId: entityId<'audit-event'>('private_audit_scope_next_draft'),
        correlationId: correlationId('private-scope-atlas-next-draft'),
        occurredAt: isoTimestamp('2026-08-25T14:35:00.000Z'),
        currentBaselineId: scope.currentBaseline.id,
        currentVersionNumber: 1,
        expectedVersion: 2,
        nextBaselineId,
      }),
    ).resolves.toEqual({ ok: true });

    const next = await repository.loadScope(
      privateWorkspaceId,
      privateProjectId,
    );
    expect(next?.currentBaseline).toEqual(
      expect.objectContaining({
        id: nextBaselineId,
        versionNumber: 2,
        status: 'draft',
        version: 1,
      }),
    );
    expect(next?.items).toHaveLength(3);
    expect(
      next?.history.map(({ versionNumber, status }) => ({
        versionNumber,
        status,
      })),
    ).toEqual([
      { versionNumber: 2, status: 'draft' },
      { versionNumber: 1, status: 'published' },
    ]);
    await expect(
      database()
        .db.select()
        .from(scopeItems)
        .where(eq(scopeItems.baselineId, scope.currentBaseline.id)),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: inScopeItem.id,
          statement: 'Synthetic workflow with an explicit fictional owner.',
          version: 2,
        }),
      ]),
    );
  });

  it('fails cross-workspace repository reads and writes closed', async () => {
    const repository = new PostgresProjectRepository(database().db);
    const alphaScope = { workspaceId: workspaceId(workspaceAlphaId) };

    await expect(
      repository.findById(alphaScope, projectBetaId),
    ).resolves.toBeNull();

    const update = await repository.updatePhase({
      ...alphaScope,
      projectId: projectBetaId,
      expectedVersion: optimisticVersion(1),
      phase: 'discovery',
      updatedAt: isoTimestamp('2026-08-22T12:30:00.000Z'),
    });

    expect(update.ok).toBe(false);
    if (!update.ok) {
      expect(update.error.code).toBe('forbidden');
    }
  });

  it('rejects a cross-workspace customer reference at the database boundary', async () => {
    await expect(
      database()
        .db.insert(implementationProjects)
        .values({
          id: entityId<'implementation-project'>('project_invalid_scope'),
          workspaceId: workspaceAlphaId,
          customerId: customerBetaId,
          name: 'Invalid synthetic cross-workspace project',
          objective: 'This insert must be rejected.',
        }),
    ).rejects.toThrow();
  });

  it('commits a project mutation and its audit event atomically', async () => {
    const occurredAt = isoTimestamp('2026-08-22T13:00:00.000Z');
    const eventId = entityId<'audit-event'>('audit_project_phase_1');
    const repository = new PostgresProjectRepository(database().db);
    const scope = { workspaceId: workspaceId(workspaceAlphaId) };
    const event = {
      id: eventId,
      projectId: projectAlphaId,
      actor: {
        kind: 'system' as const,
        principalId: principalId('principal_integration_test'),
      },
      occurredAt,
      correlationId: correlationId('corr_project_phase_1'),
      source: 'application' as const,
      action: 'project.phase.changed',
      entityType: 'implementation-project' as const,
      entityId: projectAlphaId,
      reason: 'Synthetic transaction verification.',
      before: { phase: 'draft' },
      after: { phase: 'discovery' },
    };

    const updated = await withAuditedTransaction({
      database: database().db,
      ...scope,
      event,
      mutate: async ({ projects }) => {
        const result = await projects.updatePhase({
          ...scope,
          projectId: projectAlphaId,
          expectedVersion: optimisticVersion(1),
          phase: 'discovery',
          updatedAt: occurredAt,
        });

        if (!result.ok) {
          throw new Error(result.error.message);
        }

        return result.value;
      },
    });

    expect(updated.phase).toBe('discovery');
    expect(updated.version).toBe(2);

    const storedEvents = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.id, eventId));
    expect(storedEvents).toHaveLength(1);

    await expect(
      withAuditedTransaction({
        database: database().db,
        ...scope,
        event,
        mutate: async ({ projects }) => {
          const result = await projects.updatePhase({
            ...scope,
            projectId: projectAlphaId,
            expectedVersion: optimisticVersion(2),
            phase: 'design',
            updatedAt: isoTimestamp('2026-08-22T13:15:00.000Z'),
          });

          if (!result.ok) {
            throw new Error(result.error.message);
          }

          return result.value;
        },
      }),
    ).rejects.toThrow();

    const rolledBack = await repository.findById(scope, projectAlphaId);
    expect(rolledBack?.phase).toBe('discovery');
    expect(rolledBack?.version).toBe(2);
  });

  it('prevents updates to append-only audit events', async () => {
    await expect(
      database()
        .db.update(auditEvents)
        .set({ action: 'audit.rewritten' })
        .where(eq(auditEvents.id, 'audit_project_phase_1')),
    ).rejects.toThrow();

    const [stored] = await database()
      .db.select({ action: auditEvents.action })
      .from(auditEvents)
      .where(eq(auditEvents.id, 'audit_project_phase_1'));
    expect(stored?.action).toBe('project.phase.changed');
  });

  it('scopes project audit reads and orders matching timestamps deterministically', async () => {
    await database()
      .db.insert(auditEvents)
      .values({
        id: 'audit_project_phase_0',
        workspaceId: workspaceAlphaId,
        projectId: projectAlphaId,
        actorId: 'principal_integration_test',
        actorKind: 'system',
        occurredAt: new Date('2026-08-22T13:00:00.000Z'),
        action: 'project.phase.reviewed',
        entityType: 'implementation-project',
        entityId: projectAlphaId,
        reason: 'Synthetic stable-order verification.',
        correlationId: 'corr_project_phase_0',
        source: 'application',
        beforeSummary: { phase: 'discovery' },
        afterSummary: { phase: 'discovery' },
      });

    const repository = new PostgresProjectAuditRepository(database().db);
    const events = await repository.listForProject(
      { workspaceId: workspaceId(workspaceAlphaId) },
      projectAlphaId,
    );

    expect(events.map((event) => event.id)).toEqual([
      'audit_project_phase_0',
      'audit_project_phase_1',
    ]);
    await expect(
      repository.listForProject(
        { workspaceId: workspaceId(workspaceAlphaId) },
        projectBetaId,
      ),
    ).resolves.toEqual([]);
  });

  it('rejects hidden fields and nested values at the audit storage boundary', async () => {
    const common = {
      workspaceId: workspaceAlphaId,
      projectId: projectAlphaId,
      actorId: 'principal_integration_test',
      actorKind: 'system',
      occurredAt: new Date('2026-08-22T14:00:00.000Z'),
      action: 'project.audit.rejected',
      entityType: 'implementation-project',
      entityId: projectAlphaId,
      reason: 'Synthetic redaction-boundary verification.',
      source: 'application',
    };

    await expect(
      database()
        .db.insert(auditEvents)
        .values({
          ...common,
          id: 'audit_hidden_field_rejected',
          correlationId: 'corr_hidden_field_rejected',
          beforeSummary: { password: 'synthetic-do-not-store' },
        }),
    ).rejects.toThrow();

    await expect(
      database()
        .db.insert(auditEvents)
        .values({
          ...common,
          id: 'audit_nested_value_rejected',
          correlationId: 'corr_nested_value_rejected',
          beforeSummary: {
            status: { rawRow: 'synthetic-do-not-store' },
          } as never,
        }),
    ).rejects.toThrow();

    await expect(
      database()
        .db.insert(auditEvents)
        .values({
          ...common,
          id: 'audit_secret_value_rejected',
          correlationId: 'corr_secret_value_rejected',
          beforeSummary: { status: 'token=synthetic-do-not-store' },
        }),
    ).rejects.toThrow();
  });

  it('applies the fictional Juniper Metrics seed idempotently', async () => {
    const first = await seedJuniperMetrics(database().db);
    const second = await seedJuniperMetrics(database().db);

    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const storedTasks = await database()
      .db.select()
      .from(tasks)
      .where(eq(tasks.projectId, JUNIPER_PROJECT_ID));
    const storedVersions = await database().db.select().from(seedVersions);

    expect(storedTasks).toHaveLength(juniperMetricsSeed.tasks.length);
    expect(storedVersions).toEqual([
      expect.objectContaining({
        id: 'launchpath.public.juniper-metrics',
        version: 1,
      }),
    ]);
  });

  it('prevents canonical public project mutation at repository and database boundaries', async () => {
    const repository = new PostgresProjectRepository(database().db);
    const scope = { workspaceId: workspaceId(JUNIPER_WORKSPACE_ID) };

    const result = await repository.updatePhase({
      ...scope,
      projectId: JUNIPER_PROJECT_ID,
      expectedVersion: optimisticVersion(1),
      phase: 'ready-for-go-live',
      updatedAt: isoTimestamp('2026-09-01T10:00:00.000Z'),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('forbidden');
    }

    await expect(
      database()
        .db.update(tasks)
        .set({ status: 'done' })
        .where(eq(tasks.projectId, JUNIPER_PROJECT_ID)),
    ).rejects.toThrow();

    const canonicalTasks = await database()
      .db.select()
      .from(tasks)
      .where(eq(tasks.projectId, JUNIPER_PROJECT_ID));
    expect(canonicalTasks.some((task) => task.status !== 'done')).toBe(true);

    const [project] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, JUNIPER_PROJECT_ID));
    expect(project?.phase).toBe('validate');
    expect(project?.isCanonicalSeed).toBe(true);
  });

  it('seeds immutable discovery history and enforces confirmed requirement sources', async () => {
    const first = await seedJuniperDiscovery(database().db);
    const second = await seedJuniperDiscovery(database().db);

    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const storedResponses = await database()
      .db.select()
      .from(questionnaireResponses)
      .where(eq(questionnaireResponses.projectId, JUNIPER_PROJECT_ID));
    const storedRequirements = await database()
      .db.select()
      .from(requirements)
      .where(eq(requirements.projectId, JUNIPER_PROJECT_ID));

    expect(storedResponses).toHaveLength(juniperDiscoverySeed.responses.length);
    expect(
      storedResponses.some((response) => response.status === 'superseded'),
    ).toBe(true);
    expect(storedRequirements).toHaveLength(
      juniperDiscoverySeed.requirements.length,
    );

    const clarification = storedResponses.find(
      (response) => response.status === 'clarification-needed',
    );
    if (clarification === undefined)
      throw new Error('Missing clarification seed.');

    await expect(
      database().db.insert(requirements).values({
        id: 'requirement_invalid_source',
        workspaceId: JUNIPER_WORKSPACE_ID,
        projectId: JUNIPER_PROJECT_ID,
        key: 'REQ-INVALID',
        statement: 'This synthetic requirement must be rejected.',
        rationale: 'Its source has not been confirmed.',
        sourceResponseId: clarification.id,
        ownerStakeholderId: juniperMetricsSeed.stakeholders[0].id,
        priority: 'low',
        acceptanceCriteria: 'The database rejects this record.',
        status: 'confirmed',
      }),
    ).rejects.toThrow();

    await expect(
      database()
        .db.update(questionnaireTemplates)
        .set({ name: 'Rewritten discovery' })
        .where(eq(questionnaireTemplates.id, juniperDiscoverySeed.template.id)),
    ).rejects.toThrow();

    await expect(
      database()
        .db.update(questionnaireResponses)
        .set({ answer: 'Rewritten canonical answer.' })
        .where(
          eq(questionnaireResponses.id, storedResponses[0]?.id ?? 'missing'),
        ),
    ).rejects.toThrow();
  });

  it('seeds ordered process lanes and preserves deleted-step history', async () => {
    const first = await seedJuniperProcessMap(database().db);
    const second = await seedJuniperProcessMap(database().db);

    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const storedSteps = await database()
      .db.select()
      .from(processSteps)
      .where(eq(processSteps.projectId, JUNIPER_PROJECT_ID));
    const revisions = await database()
      .db.select()
      .from(processStepRevisions)
      .where(eq(processStepRevisions.projectId, JUNIPER_PROJECT_ID));

    expect(storedSteps).toHaveLength(juniperProcessMapSeed.steps.length);
    expect(storedSteps.some((step) => step.deletedAt !== null)).toBe(true);
    expect(revisions).toHaveLength(1);

    await expect(
      database()
        .db.delete(processSteps)
        .where(eq(processSteps.id, storedSteps[0]?.id ?? 'missing')),
    ).rejects.toThrow();
    await expect(
      database()
        .db.update(processStepRevisions)
        .set({ reason: 'Attempted rewrite.' })
        .where(eq(processStepRevisions.id, revisions[0]?.id ?? 'missing')),
    ).rejects.toThrow();
  });

  it('seeds immutable scope baselines and append-only approvals', async () => {
    const first = await seedJuniperScope(database().db);
    const second = await seedJuniperScope(database().db);

    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const baselines = await database()
      .db.select()
      .from(scopeBaselines)
      .where(eq(scopeBaselines.projectId, JUNIPER_PROJECT_ID));
    const items = await database()
      .db.select()
      .from(scopeItems)
      .where(eq(scopeItems.projectId, JUNIPER_PROJECT_ID));
    const changes = await database()
      .db.select()
      .from(changeRequests)
      .where(eq(changeRequests.projectId, JUNIPER_PROJECT_ID));
    const approvals = await database()
      .db.select()
      .from(approvalEvents)
      .where(eq(approvalEvents.projectId, JUNIPER_PROJECT_ID));

    expect(baselines).toHaveLength(juniperScopeSeed.baselines.length);
    expect(baselines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ versionNumber: 1, status: 'superseded' }),
        expect.objectContaining({ versionNumber: 2, status: 'published' }),
      ]),
    );
    expect(items).toHaveLength(
      juniperScopeSeed.baselines.reduce(
        (total, baseline) => total + baseline.items.length,
        0,
      ),
    );
    expect(
      items
        .filter((item) => item.type === 'in-scope')
        .every(
          (item) =>
            item.ownerStakeholderId !== null || item.ownerException !== null,
        ),
    ).toBe(true);
    expect(changes).toEqual([
      expect.objectContaining({
        status: 'approved',
        resultingBaselineId: juniperScopeSeed.baselines[1].id,
      }),
    ]);
    expect(approvals).toHaveLength(1);

    await expect(
      database()
        .db.update(scopeBaselines)
        .set({ status: 'draft' })
        .where(eq(scopeBaselines.id, juniperScopeSeed.baselines[1].id)),
    ).rejects.toThrow();
    await expect(
      database().db.insert(scopeItems).values({
        id: 'scope_item_invalid_owner',
        workspaceId: JUNIPER_WORKSPACE_ID,
        projectId: JUNIPER_PROJECT_ID,
        baselineId: juniperScopeSeed.baselines[1].id,
        key: 'SCP-INVALID',
        type: 'in-scope',
        statement: 'This synthetic ownerless item must be rejected.',
      }),
    ).rejects.toThrow();
    await expect(
      database()
        .db.update(approvalEvents)
        .set({ statement: 'Attempted approval rewrite.' })
        .where(eq(approvalEvents.id, approvals[0]?.id ?? 'missing')),
    ).rejects.toThrow();
  });

  it('seeds configuration options and append-only decision approvals', async () => {
    const first = await seedJuniperConfigurationDecisions(database().db);
    const second = await seedJuniperConfigurationDecisions(database().db);

    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const decisions = await database()
      .db.select()
      .from(configurationDecisions)
      .where(eq(configurationDecisions.projectId, JUNIPER_PROJECT_ID));
    const options = await database()
      .db.select()
      .from(configurationDecisionOptions)
      .where(eq(configurationDecisionOptions.projectId, JUNIPER_PROJECT_ID));

    expect(decisions).toHaveLength(
      juniperConfigurationDecisionsSeed.decisions.length,
    );
    expect(options).toHaveLength(
      juniperConfigurationDecisionsSeed.decisions.reduce(
        (total, decision) => total + decision.options.length,
        0,
      ),
    );
    expect(
      decisions.filter((decision) => decision.status === 'approved'),
    ).toHaveLength(2);

    await expect(
      database()
        .db.update(configurationDecisions)
        .set({ rationale: 'Attempted canonical rewrite.' })
        .where(eq(configurationDecisions.id, decisions[0]?.id ?? 'missing')),
    ).rejects.toThrow();
    await expect(
      database()
        .db.update(configurationDecisionOptions)
        .set({ selected: false })
        .where(
          eq(configurationDecisionOptions.id, options[0]?.id ?? 'missing'),
        ),
    ).rejects.toThrow();
  });

  it('seeds versioned target schemas and upload metadata without raw rows', async () => {
    const first = await seedJuniperDataMigration(database().db);
    const second = await seedJuniperDataMigration(database().db);
    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });

    const objects = await database()
      .db.select()
      .from(targetObjects)
      .where(eq(targetObjects.projectId, JUNIPER_PROJECT_ID));
    const fields = await database()
      .db.select()
      .from(targetFields)
      .where(eq(targetFields.projectId, JUNIPER_PROJECT_ID));
    const sources = await database()
      .db.select()
      .from(dataSources)
      .where(eq(dataSources.projectId, JUNIPER_PROJECT_ID));
    const uploads = await database()
      .db.select()
      .from(dataUploads)
      .where(eq(dataUploads.projectId, JUNIPER_PROJECT_ID));

    expect(objects).toHaveLength(5);
    expect(fields).toHaveLength(
      juniperDataMigrationSeed.targetObjects.reduce(
        (total, object) => total + object.fields.length,
        0,
      ),
    );
    expect(sources).toHaveLength(5);
    expect(uploads).toHaveLength(5);
    expect(
      uploads.every(
        (upload) =>
          upload.syntheticDataDeclared &&
          upload.processingAuthorityDeclared &&
          upload.checksum?.startsWith('sha256:') === true,
      ),
    ).toBe(true);

    const columns = await database().sql<{ column_name: string }[]>`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'data_uploads'
    `;
    expect(columns.map((column) => column.column_name)).not.toEqual(
      expect.arrayContaining(['raw_rows', 'raw_content', 'contents']),
    );

    await expect(
      database()
        .db.update(targetObjects)
        .set({ name: 'Attempted rewrite' })
        .where(eq(targetObjects.id, objects[0]?.id ?? 'missing')),
    ).rejects.toThrow();
    await expect(
      database()
        .db.insert(dataUploads)
        .values({
          id: 'upload_invalid_storage_key',
          workspaceId: JUNIPER_WORKSPACE_ID,
          projectId: JUNIPER_PROJECT_ID,
          dataSourceId: sources[0]?.id ?? 'missing',
          safeFilename: 'unsafe.csv',
          storageKey: '../../unsafe.csv',
          mimeType: 'text/csv',
          byteSize: 1,
          rowCount: 1,
          columnCount: 1,
          checksum: `sha256:${'0'.repeat(64)}`,
          expiresAt: new Date('2026-08-23T08:00:00.000Z'),
          syntheticDataDeclared: true,
          processingAuthorityDeclared: true,
          status: 'validated',
        }),
    ).rejects.toThrow();
  });

  it('seeds immutable mapping evidence after a fresh 0026 migration', async () => {
    const first = await seedJuniperMappings(database().db);
    const second = await seedJuniperMappings(database().db);
    expect(first.status).toBe('applied');
    expect(second).toEqual({ ...first, status: 'current' });
    const sets = await database()
      .db.select()
      .from(mappingSets)
      .where(eq(mappingSets.projectId, JUNIPER_PROJECT_ID));
    const rules = await database()
      .db.select()
      .from(mappingRules)
      .where(eq(mappingRules.projectId, JUNIPER_PROJECT_ID));
    expect(sets).toHaveLength(juniperMappingSeed.mappingSets.length);
    expect(sets.every((set) => set.publishedAt !== null)).toBe(true);
    expect(rules.length).toBeGreaterThan(0);
    await expect(
      database()
        .db.update(mappingRules)
        .set({ configuration: { source: 'attempted_rewrite' } })
        .where(eq(mappingRules.id, rules[0]?.id ?? 'missing')),
    ).rejects.toThrow();
  });

  it('ingests a versioned permission-aware corpus with scoped active reads and durable lineage', async () => {
    const repository = new PostgresCorpusRepository(database().db);
    const service = new CorpusIngestionService(repository);
    const record = (
      workspace: string,
      project: string,
      version: number,
      body: string,
      visibility: ApprovedCorpusRecord['visibility'] = 'workspace',
    ): ApprovedCorpusRecord => ({
      workspaceId: workspace,
      projectId: project,
      entityType: 'requirement',
      entityId: 'requirement_shared_corpus_fixture',
      entityVersion: version,
      title: `Synthetic scoped requirement v${version}`,
      body,
      sourcePath: `/projects/${workspace === workspaceAlphaId ? 'fictional-alpha' : 'fictional-beta'}`,
      occurredAt: `2026-08-23T0${version}:00:00.000Z`,
      approvedAt: `2026-08-23T0${version}:05:00.000Z`,
      visibility,
      permissionTags: visibility === 'workspace' ? ['copilot-evaluator'] : [],
    });
    const alphaV1 = await service.ingest(
      record(
        workspaceAlphaId,
        projectAlphaId,
        1,
        'Alpha evidence is isolated and visibly synthetic.',
      ),
      '2026-08-23T09:00:00.000Z',
    );
    await expect(
      service.ingest(
        record(
          workspaceAlphaId,
          projectAlphaId,
          2,
          'Invalid indexing time must fail before persistence.',
        ),
        'not-a-timestamp',
      ),
    ).rejects.toThrow('canonical UTC ISO');
    await expect(
      service.ingest(
        record(
          workspaceAlphaId,
          projectAlphaId,
          1,
          'Alpha evidence is isolated and visibly synthetic.',
        ),
        '2026-08-23T09:10:00.000Z',
      ),
    ).resolves.toMatchObject({ status: 'current' });
    const beta = await service.ingest(
      record(
        workspaceBetaId,
        projectBetaId,
        1,
        'Beta evidence must never cross into Alpha candidates.',
        'public',
      ),
      '2026-08-23T09:00:00.000Z',
    );
    const alphaContext = {
      workspaceId: workspaceAlphaId,
      projectId: projectAlphaId,
      principalKind: 'workspace-member' as const,
      permissionTags: ['copilot-evaluator'],
    };
    const alphaCandidates = await service.listAccessible(alphaContext);
    expect(alphaCandidates).not.toHaveLength(0);
    expect(
      alphaCandidates.every(
        ({ chunk }) => chunk.workspaceId === workspaceAlphaId,
      ),
    ).toBe(true);
    const betaCandidates = await service.listAccessible({
      ...alphaContext,
      workspaceId: workspaceBetaId,
      projectId: projectBetaId,
      principalKind: 'public-visitor',
      permissionTags: [],
    });
    expect(betaCandidates).not.toHaveLength(0);
    const betaChunkId = betaCandidates[0]?.chunk.id ?? 'missing';
    await expect(
      service.lineage(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        betaChunkId,
      ),
    ).resolves.toBeNull();
    expect(beta.documentId).not.toBe(alphaV1.documentId);

    await expect(
      service.reindex(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        alphaV1.documentId,
        '2026-08-23T09:20:00.000Z',
      ),
    ).resolves.toBe(true);
    await expect(
      service.reindex(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        alphaV1.documentId,
        '2026-08-23T09:20:00.000Z',
      ),
    ).resolves.toBe(true);
    const alphaV1Chunk = (await service.listAccessible(alphaContext))[0]?.chunk;
    expect(alphaV1Chunk?.indexedAt).toBe('2026-08-23T09:20:00.000Z');
    const alphaV2 = await service.ingest(
      record(
        workspaceAlphaId,
        projectAlphaId,
        2,
        'Alpha evidence v2 supersedes v1 without erasing lineage.',
      ),
      '2026-08-23T10:00:00.000Z',
    );
    const activeAfterSupersession = await service.listAccessible(alphaContext);
    expect(
      activeAfterSupersession.every(
        ({ document }) => document.entityVersion === 2,
      ),
    ).toBe(true);
    await expect(
      service.lineage(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        alphaV1Chunk?.id ?? 'missing',
      ),
    ).resolves.toMatchObject({
      entityId: 'requirement_shared_corpus_fixture',
      entityVersion: 1,
      state: 'superseded',
      sourcePath: '/projects/fictional-alpha',
    });

    const [activeDocument] = await database()
      .db.select()
      .from(corpusDocuments)
      .where(eq(corpusDocuments.id, alphaV2.documentId));
    expect(activeDocument).toBeDefined();
    await expect(
      database()
        .db.insert(corpusDocuments)
        .values({
          ...activeDocument!,
          id: 'corpus_document_second_active_fixture',
          entityVersion: 3,
          contentChecksum: `sha256:${'0'.repeat(64)}`,
        }),
    ).rejects.toThrow();

    await expect(
      service.delete(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        alphaV2.documentId,
        '2026-08-23T11:00:00.000Z',
      ),
    ).resolves.toBe(true);
    await expect(
      service.delete(
        { workspaceId: workspaceAlphaId, projectId: projectAlphaId },
        alphaV2.documentId,
        '2026-08-23T11:00:00.000Z',
      ),
    ).resolves.toBe(true);
    await expect(service.listAccessible(alphaContext)).resolves.toHaveLength(0);
    const retainedChunks = await database()
      .db.select()
      .from(corpusChunks)
      .where(eq(corpusChunks.documentId, alphaV2.documentId));
    expect(retainedChunks).not.toHaveLength(0);
    const [deletedDocument] = await database()
      .db.select()
      .from(corpusDocuments)
      .where(eq(corpusDocuments.id, alphaV2.documentId));
    expect(deletedDocument?.state).toBe('deleted');
  });

  it('publishes immutable workspace-scoped schema and mapping versions with audit lineage', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    const [privateProject] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, 'private_project_atlas'));
    if (!owner || !ownedWorkspace || !privateProject)
      throw new Error('Missing fictional mapping context.');

    const workspace = workspaceId(ownedWorkspace.id);
    const project = entityId<'implementation-project'>(privateProject.id);
    const actor = entityId<'user'>(owner.id);
    const repository = new PostgresPrivateMappingRepository(database().db);
    const uploadId = entityId<'data-upload'>('mapping_upload_synthetic');
    const checksum = `sha256:${'9'.repeat(64)}`;
    await database().db.insert(dataSources).values({
      id: 'mapping_source_synthetic',
      workspaceId: workspace,
      projectId: project,
      name: 'Synthetic mapping source',
      format: 'csv',
      isSynthetic: true,
    });
    await database()
      .db.insert(dataUploads)
      .values({
        id: uploadId,
        workspaceId: workspace,
        projectId: project,
        dataSourceId: 'mapping_source_synthetic',
        createdByUserId: actor,
        safeFilename: 'Synthetic-Mapping.csv',
        storageKey: `upl_${'9'.repeat(32)}`,
        mimeType: 'text/csv',
        byteSize: 80,
        rowCount: 2,
        columnCount: 2,
        checksum,
        expiresAt: new Date('2030-08-25T15:00:00.000Z'),
        grantExpiresAt: new Date('2026-08-25T15:05:00.000Z'),
        syntheticDataDeclared: true,
        processingAuthorityDeclared: true,
        status: 'validated',
        lifecycleOutcome: 'validated',
        validatedAt: new Date('2026-08-25T15:00:00.000Z'),
        createdAt: new Date('2026-08-25T15:00:00.000Z'),
        updatedAt: new Date('2026-08-25T15:00:00.000Z'),
      });

    const schemaId = entityId<'target-object'>(
      'private_schema_organisation_v1',
    );
    const mutationContext = {
      workspaceId: workspace,
      projectId: project,
      actorUserId: actor,
    } as const;
    await expect(
      repository.createSchemaDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_schema_created_audit'),
        correlationId: correlationId('private-schema-created'),
        occurredAt: isoTimestamp('2026-08-25T15:01:00.000Z'),
        schemaId,
        key: 'organisation',
        name: 'Synthetic organisation contract',
        expectedProjectVersion: privateProject.version,
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.createSchemaDraft({
        ...mutationContext,
        workspaceId: workspaceId(workspaceAlphaId),
        auditEventId: entityId<'audit-event'>('private_schema_denied_audit'),
        correlationId: correlationId('private-schema-denied'),
        occurredAt: isoTimestamp('2026-08-25T15:01:01.000Z'),
        schemaId: entityId<'target-object'>('private_schema_denied'),
        key: 'organisation',
        name: 'Must not persist',
        expectedProjectVersion: privateProject.version,
      }),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    await expect(
      repository.saveSchemaDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_schema_saved_audit'),
        correlationId: correlationId('private-schema-saved'),
        occurredAt: isoTimestamp('2026-08-25T15:02:00.000Z'),
        schemaId,
        expectedVersion: 1,
        name: 'Synthetic organisation contract',
        fields: [
          {
            key: 'external_id',
            label: 'External ID',
            dataType: 'text',
            required: true,
            referenceObjectKey: null,
            validationPolicy: {
              version: 1,
              unique: true,
              relationshipRequiredField: null,
              notEqualField: null,
            },
          },
          {
            key: 'name',
            label: 'Name',
            dataType: 'text',
            required: false,
            referenceObjectKey: null,
          },
        ],
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_schema_published_audit'),
        correlationId: correlationId('private-schema-published'),
        occurredAt: isoTimestamp('2026-08-25T15:03:00.000Z'),
        schemaId,
        expectedVersion: 2,
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.saveSchemaDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_schema_stale_audit'),
        correlationId: correlationId('private-schema-stale'),
        occurredAt: isoTimestamp('2026-08-25T15:03:01.000Z'),
        schemaId,
        expectedVersion: 2,
        name: 'Attempted overwrite',
        fields: [],
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid-state' });

    const mappingId = entityId<'mapping-set'>(
      'private_mapping_organisation_v1',
    );
    await expect(
      repository.createMappingDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_mapping_created_audit'),
        correlationId: correlationId('private-mapping-created'),
        occurredAt: isoTimestamp('2026-08-25T15:04:00.000Z'),
        mappingSetId: mappingId,
        name: 'Synthetic organisation mapping',
        targetObjectId: schemaId,
        dataUploadId: uploadId,
      }),
    ).resolves.toEqual({ ok: true });
    for (const [index, rule] of (
      [
        ['external_id', 'copy', { source: 'source_id' }],
        ['name', 'trim', { source: 'company_name' }],
      ] as const
    ).entries()) {
      await expect(
        repository.saveMappingRule({
          ...mutationContext,
          auditEventId: entityId<'audit-event'>(
            `private_mapping_rule_${index}_audit`,
          ),
          correlationId: correlationId(`private-mapping-rule-${index}`),
          occurredAt: isoTimestamp(`2026-08-25T15:0${5 + index}:00.000Z`),
          mappingSetId: mappingId,
          mappingRuleId: entityId<'mapping-rule'>(
            `private_mapping_rule_${index}`,
          ),
          expectedVersion: index + 1,
          targetFieldKey: rule[0],
          kind: rule[1] as 'copy' | 'trim',
          configuration: rule[2],
        }),
      ).resolves.toEqual({ ok: true });
    }
    let releasePreview!: () => void;
    let previewLocked!: () => void;
    const previewLock = new Promise<void>((resolve) => {
      previewLocked = resolve;
    });
    const previewRelease = new Promise<void>((resolve) => {
      releasePreview = resolve;
    });
    const previewRepository = new PostgresPrivateMappingRepository(
      database().db,
      {
        afterPreviewSourceLocked: async () => {
          previewLocked();
          await previewRelease;
        },
      },
    );
    const previewRead = previewRepository.loadPreviewSource(
      workspace,
      project,
      mappingId,
      3,
    );
    await previewLock;
    const concurrentSave = repository.saveMappingRule({
      ...mutationContext,
      auditEventId: entityId<'audit-event'>(
        'private_mapping_concurrent_save_audit',
      ),
      correlationId: correlationId('private-mapping-concurrent-save'),
      occurredAt: isoTimestamp('2026-08-25T15:06:30.000Z'),
      mappingSetId: mappingId,
      mappingRuleId: entityId<'mapping-rule'>('private_mapping_rule_1'),
      expectedVersion: 3,
      targetFieldKey: 'name',
      kind: 'lookup',
      configuration: {
        source: 'company_name',
        syntheticReference: true,
        table: { 'Fictional Atlas': 'Fictional Atlas Normalized' },
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    releasePreview();
    const [consistentPreview, concurrentSaveResult] = await Promise.all([
      previewRead,
      concurrentSave,
    ]);
    expect(consistentPreview?.mapping).toMatchObject({
      version: 3,
      rules: expect.arrayContaining([
        expect.objectContaining({
          targetFieldKey: 'name',
          rule: { kind: 'trim', source: 'company_name' },
        }),
      ]),
    });
    expect(concurrentSaveResult).toEqual({ ok: true });
    const [storedLookupRule] = await database()
      .db.select({ configuration: mappingRules.configuration })
      .from(mappingRules)
      .where(
        and(
          eq(mappingRules.workspaceId, workspace),
          eq(mappingRules.projectId, project),
          eq(mappingRules.mappingSetId, mappingId),
          eq(mappingRules.targetFieldKey, 'name'),
        ),
      );
    expect(storedLookupRule?.configuration).toEqual({
      source: 'company_name',
      syntheticReference: true,
      table: { 'Fictional Atlas': 'Fictional Atlas Normalized' },
    });
    if (consistentPreview === null)
      throw new Error('Expected a scoped preview source.');
    await expect(
      repository.revalidatePreviewSource(workspace, project, consistentPreview),
    ).resolves.toBe(false);
    const currentPreview = await repository.loadPreviewSource(
      workspace,
      project,
      mappingId,
      4,
    );
    if (currentPreview === null)
      throw new Error('Expected the revised preview source.');
    expect(currentPreview.mapping.rules).toContainEqual(
      expect.objectContaining({
        targetFieldKey: 'name',
        rule: {
          kind: 'lookup',
          source: 'company_name',
          syntheticReference: true,
          table: { 'Fictional Atlas': 'Fictional Atlas Normalized' },
        },
      }),
    );
    await expect(
      repository.revalidatePreviewSource(workspace, project, currentPreview),
    ).resolves.toBe(true);
    await expect(
      repository.publishMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_mapping_published_audit',
        ),
        correlationId: correlationId('private-mapping-published'),
        occurredAt: isoTimestamp('2026-08-25T15:07:00.000Z'),
        mappingSetId: mappingId,
        expectedVersion: 4,
        sourceFields: ['source_id', 'company_name'],
      }),
    ).resolves.toEqual({ ok: true });

    const loaded = await repository.load(workspace, project);
    expect(loaded?.schemas).toContainEqual(
      expect.objectContaining({
        id: schemaId,
        status: 'published',
        fields: expect.arrayContaining([
          expect.objectContaining({
            key: 'external_id',
            validationPolicy: expect.objectContaining({ unique: true }),
          }),
        ]),
      }),
    );
    expect(loaded?.mappings).toContainEqual(
      expect.objectContaining({
        id: mappingId,
        status: 'published',
        uploadChecksum: checksum,
        rules: expect.arrayContaining([
          expect.objectContaining({ targetFieldKey: 'external_id' }),
          expect.objectContaining({
            targetFieldKey: 'name',
            rule: expect.objectContaining({
              kind: 'lookup',
              syntheticReference: true,
            }),
          }),
        ]),
      }),
    );
    await expect(
      repository.load(workspaceId(workspaceAlphaId), project),
    ).resolves.toBeNull();
    await expectRejectionCause(
      database()
        .db.update(targetObjects)
        .set({ name: 'Attempted published overwrite' })
        .where(eq(targetObjects.id, schemaId)),
      /target schema lifecycle transition is not allowed/u,
    );
    await expectRejectionCause(
      database()
        .db.update(mappingRules)
        .set({ configuration: { source: 'other_source' } })
        .where(eq(mappingRules.mappingSetId, mappingId)),
      /immutable/u,
    );
    const [publicationAudit] = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.id, 'private_mapping_published_audit'));
    expect(publicationAudit).toMatchObject({
      action: 'mapping-set.published',
      entityId: mappingId,
      afterSummary: { status: 'published', version: 1 },
    });
    expect(publicationAudit?.afterSummary).not.toHaveProperty('recordVersion');
    expect(JSON.stringify(publicationAudit)).not.toContain('company_name');

    const cloneId = entityId<'mapping-set'>('private_mapping_organisation_v2');
    await expect(
      repository.cloneMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_mapping_cloned_audit'),
        correlationId: correlationId('private-mapping-cloned'),
        occurredAt: isoTimestamp('2026-08-25T15:08:00.000Z'),
        sourceMappingSetId: mappingId,
        mappingSetId: cloneId,
      }),
    ).resolves.toEqual({ ok: true });
    const [clone] = await database()
      .db.select()
      .from(mappingSets)
      .where(
        and(
          eq(mappingSets.workspaceId, workspace),
          eq(mappingSets.projectId, project),
          eq(mappingSets.id, cloneId),
        ),
      );
    expect(clone).toMatchObject({ status: 'draft', versionNumber: 2 });
    const loadedAfterClone = await repository.load(workspace, project);
    expect(loadedAfterClone?.mappings).toContainEqual(
      expect.objectContaining({
        id: cloneId,
        rules: expect.arrayContaining([
          expect.objectContaining({
            targetFieldKey: 'name',
            rule: expect.objectContaining({
              kind: 'lookup',
              syntheticReference: true,
            }),
          }),
        ]),
      }),
    );

    const unavailableCloneCases = [
      {
        label: 'deleted',
        update: { status: 'deleted' as const },
      },
      {
        label: 'expired',
        update: {
          status: 'validated' as const,
          expiresAt: new Date('2026-08-25T15:07:59.000Z'),
        },
      },
      {
        label: 'missing-storage',
        update: {
          status: 'validated' as const,
          expiresAt: new Date('2030-08-25T15:00:00.000Z'),
          storageKey: null,
        },
      },
      {
        label: 'checksum-mismatch',
        update: {
          status: 'validated' as const,
          storageKey: `upl_${'9'.repeat(32)}`,
          checksum: `sha256:${'8'.repeat(64)}`,
        },
      },
    ] as const;
    for (const [index, unavailable] of unavailableCloneCases.entries()) {
      await database()
        .db.update(dataUploads)
        .set(unavailable.update)
        .where(
          and(
            eq(dataUploads.workspaceId, workspace),
            eq(dataUploads.projectId, project),
            eq(dataUploads.id, uploadId),
          ),
        );
      await expect(
        repository.cloneMapping({
          ...mutationContext,
          auditEventId: entityId<'audit-event'>(
            `private_mapping_unavailable_${unavailable.label}_audit`,
          ),
          correlationId: correlationId(
            `private-mapping-unavailable-${unavailable.label}`,
          ),
          occurredAt: isoTimestamp(
            `2026-08-25T15:08:${String(10 + index).padStart(2, '0')}.000Z`,
          ),
          sourceMappingSetId: mappingId,
          mappingSetId: entityId<'mapping-set'>(
            `private_mapping_unavailable_${unavailable.label}`,
          ),
        }),
      ).resolves.toEqual({ ok: false, reason: 'upload-unavailable' });
      const [failedClone] = await database()
        .db.select({ id: mappingSets.id })
        .from(mappingSets)
        .where(
          and(
            eq(mappingSets.workspaceId, workspace),
            eq(mappingSets.projectId, project),
            eq(
              mappingSets.id,
              `private_mapping_unavailable_${unavailable.label}`,
            ),
          ),
        );
      expect(failedClone).toBeUndefined();
    }
    await database()
      .db.update(dataUploads)
      .set({
        status: 'validated',
        expiresAt: new Date('2030-08-25T15:00:00.000Z'),
        storageKey: `upl_${'9'.repeat(32)}`,
        checksum,
      })
      .where(
        and(
          eq(dataUploads.workspaceId, workspace),
          eq(dataUploads.projectId, project),
          eq(dataUploads.id, uploadId),
        ),
      );
    await expect(
      repository.removeMappingRule({
        ...mutationContext,
        workspaceId: workspaceId(workspaceAlphaId),
        auditEventId: entityId<'audit-event'>(
          'private_mapping_optional_rule_cross_workspace_audit',
        ),
        correlationId: correlationId(
          'private-mapping-optional-rule-cross-workspace',
        ),
        occurredAt: isoTimestamp('2026-08-25T15:08:29.000Z'),
        mappingSetId: cloneId,
        expectedVersion: 1,
        targetFieldKey: 'name',
      }),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    await expect(
      repository.removeMappingRule({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_mapping_optional_rule_removed_audit',
        ),
        correlationId: correlationId('private-mapping-optional-rule-removed'),
        occurredAt: isoTimestamp('2026-08-25T15:08:30.000Z'),
        mappingSetId: cloneId,
        expectedVersion: 1,
        targetFieldKey: 'name',
      }),
    ).resolves.toEqual({ ok: true });
    const removedOptionalRule = await database()
      .db.select()
      .from(mappingRules)
      .where(
        and(
          eq(mappingRules.mappingSetId, cloneId),
          eq(mappingRules.targetFieldKey, 'name'),
        ),
      );
    expect(removedOptionalRule).toHaveLength(0);
    const [removalAudit] = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.id, 'private_mapping_optional_rule_removed_audit'));
    expect(removalAudit).toMatchObject({
      action: 'mapping-set.rule.removed',
      entityId: cloneId,
      afterSummary: { status: 'draft', version: 2 },
    });
    expect(removalAudit?.afterSummary).not.toHaveProperty('recordVersion');

    const schemaCloneTwo = entityId<'target-object'>(
      'private_schema_organisation_v2',
    );
    const schemaCloneThree = entityId<'target-object'>(
      'private_schema_organisation_v3',
    );
    for (const [index, clonedSchemaId] of [
      schemaCloneTwo,
      schemaCloneThree,
    ].entries()) {
      await expect(
        repository.cloneSchema({
          ...mutationContext,
          auditEventId: entityId<'audit-event'>(
            `private_schema_clone_${index + 2}_audit`,
          ),
          correlationId: correlationId(`private-schema-clone-${index + 2}`),
          occurredAt: isoTimestamp(
            timestampIso(
              `2026-08-25T15:${String(9 + index).padStart(2, '0')}:00.000Z`,
            ),
          ),
          sourceSchemaId: schemaId,
          schemaId: clonedSchemaId,
        }),
      ).resolves.toEqual({ ok: true });
    }
    await expectRejectionCause(
      database()
        .db.update(targetFields)
        .set({ targetObjectId: schemaCloneTwo })
        .where(eq(targetFields.targetObjectId, schemaId)),
      /published target schema fields are immutable/u,
    );
    await expectRejectionCause(
      database()
        .db.update(targetObjects)
        .set({ createdAt: new Date('2026-08-25T15:12:00.000Z'), version: 2 })
        .where(eq(targetObjects.id, schemaCloneTwo)),
      /target schema provenance is immutable/u,
    );
    const mappingCloneThree = entityId<'mapping-set'>(
      'private_mapping_organisation_v3',
    );
    await expect(
      repository.cloneMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_mapping_v3_clone_audit'),
        correlationId: correlationId('private-mapping-v3-clone'),
        occurredAt: isoTimestamp('2026-08-25T15:14:00.000Z'),
        sourceMappingSetId: mappingId,
        mappingSetId: mappingCloneThree,
      }),
    ).resolves.toEqual({ ok: true });
    await expectRejectionCause(
      database()
        .db.update(mappingRules)
        .set({ mappingSetId: cloneId })
        .where(eq(mappingRules.mappingSetId, mappingId)),
      /published mapping rules are immutable/u,
    );
    await expectRejectionCause(
      database()
        .db.update(mappingSets)
        .set({ createdAt: new Date('2026-08-25T15:15:00.000Z'), version: 2 })
        .where(eq(mappingSets.id, cloneId)),
      /mapping-set provenance is immutable/u,
    );
    const concurrentMappingPublication = await Promise.all([
      repository.publishMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_mapping_v3_publish_audit',
        ),
        correlationId: correlationId('private-mapping-v3-publish'),
        occurredAt: isoTimestamp('2026-08-25T15:15:00.000Z'),
        mappingSetId: mappingCloneThree,
        expectedVersion: 1,
        sourceFields: ['source_id', 'company_name'],
      }),
      repository.publishMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_mapping_v2_old_audit'),
        correlationId: correlationId('private-mapping-v2-old'),
        occurredAt: isoTimestamp('2026-08-25T15:16:00.000Z'),
        mappingSetId: cloneId,
        expectedVersion: 2,
        sourceFields: ['source_id', 'company_name'],
      }),
    ]);
    expect(concurrentMappingPublication[0]).toEqual({ ok: true });
    expect(
      concurrentMappingPublication[1].ok ||
        concurrentMappingPublication[1].reason === 'invalid-state',
    ).toBe(true);
    const publishedMappings = await database()
      .db.select()
      .from(mappingSets)
      .where(
        and(
          eq(mappingSets.workspaceId, workspace),
          eq(mappingSets.projectId, project),
          eq(mappingSets.targetObjectId, schemaId),
          eq(mappingSets.dataUploadId, uploadId),
          eq(mappingSets.status, 'published'),
        ),
      );
    expect(publishedMappings).toHaveLength(1);
    expect(publishedMappings[0]?.id).toBe(mappingCloneThree);

    await expect(
      repository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_schema_v3_publish_audit',
        ),
        correlationId: correlationId('private-schema-v3-publish'),
        occurredAt: isoTimestamp('2026-08-25T15:16:30.000Z'),
        schemaId: schemaCloneThree,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>('private_schema_v2_old_audit'),
        correlationId: correlationId('private-schema-v2-old'),
        occurredAt: isoTimestamp('2026-08-25T15:16:31.000Z'),
        schemaId: schemaCloneTwo,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid-state' });

    const firstContactDraft = entityId<'target-object'>(
      'private_schema_contact_first',
    );
    const secondContactDraft = entityId<'target-object'>(
      'private_schema_contact_second',
    );
    for (const [index, contactSchemaId] of [
      firstContactDraft,
      secondContactDraft,
    ].entries()) {
      await repository.createSchemaDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          `private_contact_create_${index + 1}_audit`,
        ),
        correlationId: correlationId(`private-contact-create-${index + 1}`),
        occurredAt: isoTimestamp(`2026-08-25T15:${17 + index}:00.000Z`),
        schemaId: contactSchemaId,
        key: 'contact',
        name: `Synthetic contact contract ${index + 1}`,
        expectedProjectVersion: privateProject.version,
      });
      await repository.saveSchemaDraft({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          `private_contact_save_${index + 1}_audit`,
        ),
        correlationId: correlationId(`private-contact-save-${index + 1}`),
        occurredAt: isoTimestamp(`2026-08-25T15:${19 + index}:00.000Z`),
        schemaId: contactSchemaId,
        expectedVersion: 1,
        name: `Synthetic contact contract ${index + 1}`,
        fields: [
          {
            key: 'external_id',
            label: 'External ID',
            dataType: 'text',
            required: true,
            referenceObjectKey: null,
          },
        ],
      });
    }
    const concurrent = await Promise.all([
      repository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_contact_publish_1_audit',
        ),
        correlationId: correlationId('private-contact-publish-1'),
        occurredAt: isoTimestamp('2026-08-25T15:21:00.000Z'),
        schemaId: firstContactDraft,
        expectedVersion: 2,
      }),
      repository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'private_contact_publish_2_audit',
        ),
        correlationId: correlationId('private-contact-publish-2'),
        occurredAt: isoTimestamp('2026-08-25T15:21:01.000Z'),
        schemaId: secondContactDraft,
        expectedVersion: 2,
      }),
    ]);
    expect(concurrent.some((result) => result.ok)).toBe(true);
    const publishedContacts = await database()
      .db.select()
      .from(targetObjects)
      .where(
        and(
          eq(targetObjects.workspaceId, workspace),
          eq(targetObjects.projectId, project),
          eq(targetObjects.key, 'contact'),
          eq(targetObjects.status, 'published'),
        ),
      );
    expect(publishedContacts).toHaveLength(1);
    expect(publishedContacts[0]?.versionNumber).toBe(2);
  });

  it('persists workspace-scoped immutable validation, reconciliation, and exact preview decisions atomically', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    const [privateProject] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, 'private_project_atlas'));
    if (!owner || !ownedWorkspace || !privateProject)
      throw new Error('Missing fictional private validation context.');
    const workspace = workspaceId(ownedWorkspace.id);
    const project = entityId<'implementation-project'>(privateProject.id);
    const actor = entityId<'user'>(owner.id);
    const mappingRepository = new PostgresPrivateMappingRepository(
      database().db,
    );
    const mutationContext = {
      workspaceId: workspace,
      projectId: project,
      actorUserId: actor,
    } as const;
    const sourceId = 'validation_source_synthetic';
    const uploadId = entityId<'data-upload'>('validation_upload_synthetic');
    const schemaId = entityId<'target-object'>('validation_schema_deal_v1');
    const mappingId = entityId<'mapping-set'>('validation_mapping_deal_v1');
    const checksum = `sha256:${'7'.repeat(64)}`;
    await database().db.insert(dataSources).values({
      id: sourceId,
      workspaceId: workspace,
      projectId: project,
      name: 'Fictional validation source',
      format: 'csv',
      isSynthetic: true,
    });
    await database()
      .db.insert(dataUploads)
      .values({
        id: uploadId,
        workspaceId: workspace,
        projectId: project,
        dataSourceId: sourceId,
        createdByUserId: actor,
        safeFilename: 'Synthetic-Validation.csv',
        storageKey: `upl_${'7'.repeat(32)}`,
        mimeType: 'text/csv',
        byteSize: 96,
        rowCount: 2,
        columnCount: 2,
        checksum,
        expiresAt: new Date('2030-08-30T16:00:00.000Z'),
        grantExpiresAt: new Date('2026-08-30T15:05:00.000Z'),
        syntheticDataDeclared: true,
        processingAuthorityDeclared: true,
        status: 'validated',
        lifecycleOutcome: 'validated',
        validatedAt: new Date('2026-08-30T15:00:00.000Z'),
        createdAt: new Date('2026-08-30T15:00:00.000Z'),
        updatedAt: new Date('2026-08-30T15:00:00.000Z'),
      });
    await database()
      .db.insert(targetObjects)
      .values({
        id: schemaId,
        workspaceId: workspace,
        projectId: project,
        key: 'deal',
        name: 'Fictional deal validation contract',
        versionNumber: 1,
        status: 'draft',
        createdAt: new Date('2026-08-30T15:01:00.000Z'),
        updatedAt: new Date('2026-08-30T15:01:00.000Z'),
      });
    await database()
      .db.insert(targetFields)
      .values([
        {
          id: 'validation_field_external_id',
          workspaceId: workspace,
          projectId: project,
          targetObjectId: schemaId,
          key: 'external_id',
          label: 'External ID',
          dataType: 'text',
          required: true,
          validationPolicy: {
            version: 1,
            unique: true,
            relationshipRequiredField: null,
            notEqualField: null,
          },
          sortOrder: 1,
        },
        {
          id: 'validation_field_amount',
          workspaceId: workspace,
          projectId: project,
          targetObjectId: schemaId,
          key: 'amount',
          label: 'Amount',
          dataType: 'decimal',
          required: true,
          sortOrder: 2,
        },
      ]);
    await expect(
      mappingRepository.publishSchema({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'validation_schema_deal_publish_audit',
        ),
        correlationId: correlationId('validation-schema-deal-publish'),
        occurredAt: isoTimestamp('2026-08-30T15:01:00.000Z'),
        schemaId,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: true });
    await database()
      .db.insert(mappingSets)
      .values({
        id: mappingId,
        workspaceId: workspace,
        projectId: project,
        targetObjectId: schemaId,
        dataUploadId: uploadId,
        uploadChecksum: checksum,
        name: 'Fictional deal mapping',
        versionNumber: 1,
        status: 'draft',
        createdAt: new Date('2026-08-30T15:02:00.000Z'),
        updatedAt: new Date('2026-08-30T15:02:00.000Z'),
      });
    await database()
      .db.insert(mappingRules)
      .values([
        {
          id: 'validation_mapping_external_id',
          workspaceId: workspace,
          projectId: project,
          mappingSetId: mappingId,
          targetFieldKey: 'external_id',
          ruleKind: 'copy',
          configuration: { source: 'source_id' },
          sortOrder: 1,
        },
        {
          id: 'validation_mapping_amount',
          workspaceId: workspace,
          projectId: project,
          mappingSetId: mappingId,
          targetFieldKey: 'amount',
          ruleKind: 'copy',
          configuration: { source: 'source_amount' },
          sortOrder: 2,
        },
      ]);
    await expect(
      mappingRepository.publishMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'validation_mapping_deal_publish_audit',
        ),
        correlationId: correlationId('validation-mapping-deal-publish'),
        occurredAt: isoTimestamp('2026-08-30T15:02:00.000Z'),
        mappingSetId: mappingId,
        expectedVersion: 1,
        sourceFields: ['source_id', 'source_amount'],
      }),
    ).resolves.toEqual({ ok: true });
    const repository = new PostgresPrivateValidationRepository(database().db);
    const source = await repository.loadRunSource(
      workspace,
      project,
      mappingId,
      2,
      DEFAULT_PRIVATE_VALIDATION_LIMITS,
    );
    if (source === null) throw new Error('Expected exact validation source.');
    expect(source.schema.fields).toContainEqual(
      expect.objectContaining({
        key: 'external_id',
        validationPolicy: expect.objectContaining({ unique: true }),
      }),
    );
    const malformedSchemaId = 'validation_schema_malformed_policy';
    const malformedMappingId = 'validation_mapping_malformed_policy';
    await database().db.insert(targetObjects).values({
      id: malformedSchemaId,
      workspaceId: workspace,
      projectId: project,
      key: 'synthetic_malformed_policy',
      name: 'Malformed synthetic policy fixture',
      versionNumber: 99,
      status: 'draft',
    });
    await database()
      .db.insert(targetFields)
      .values({
        id: 'validation_field_malformed_policy',
        workspaceId: workspace,
        projectId: project,
        targetObjectId: malformedSchemaId,
        key: 'synthetic_external_id',
        label: 'Synthetic external ID',
        dataType: 'text',
        required: true,
        validationPolicy: {
          version: 2,
          unique: 'yes',
        } as never,
        sortOrder: 1,
      });
    await database()
      .db.update(targetObjects)
      .set({
        status: 'published',
        publishedAt: new Date('2026-08-30T15:07:00.000Z'),
        updatedAt: new Date('2026-08-30T15:07:00.000Z'),
        version: 2,
      })
      .where(eq(targetObjects.id, malformedSchemaId));
    await database().db.insert(mappingSets).values({
      id: malformedMappingId,
      workspaceId: workspace,
      projectId: project,
      targetObjectId: malformedSchemaId,
      dataUploadId: uploadId,
      uploadChecksum: checksum,
      name: 'Malformed policy mapping fixture',
      versionNumber: 1,
      status: 'draft',
    });
    await database()
      .db.insert(mappingRules)
      .values({
        id: 'validation_mapping_rule_malformed_policy',
        workspaceId: workspace,
        projectId: project,
        mappingSetId: malformedMappingId,
        targetFieldKey: 'synthetic_external_id',
        ruleKind: 'copy',
        configuration: { source: 'synthetic_source_id' },
        sortOrder: 1,
      });
    await expect(
      mappingRepository.publishMapping({
        ...mutationContext,
        auditEventId: entityId<'audit-event'>(
          'validation_mapping_malformed_publish_audit',
        ),
        correlationId: correlationId('validation-mapping-malformed-publish'),
        occurredAt: isoTimestamp('2026-08-30T15:07:30.000Z'),
        mappingSetId: entityId<'mapping-set'>(malformedMappingId),
        expectedVersion: 1,
        sourceFields: ['synthetic_source_id'],
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.loadRunSource(
        workspace,
        project,
        entityId<'mapping-set'>(malformedMappingId),
        2,
        DEFAULT_PRIVATE_VALIDATION_LIMITS,
      ),
    ).resolves.toBeNull();
    await expectRejectionCause(
      database()
        .db.insert(validationRuns)
        .values({
          id: 'private_validation_incomplete_direct_insert',
          workspaceId: workspace,
          projectId: project,
          mappingSetId: mappingId,
          validatorVersion: 1,
          inputRows: 2,
          durationMs: 0,
          executedAt: new Date('2026-08-30T15:08:00.000Z'),
        }),
      /private validation run lineage and bounded policy pins are required/u,
    );
    const directRunBase = {
      workspaceId: workspace,
      projectId: project,
      mappingSetId: mappingId,
      dataUploadId: uploadId,
      uploadChecksum: checksum,
      uploadRecordVersion: 1,
      targetObjectId: schemaId,
      targetSchemaVersion: 1,
      targetSchemaRecordVersion: 2,
      mappingSetVersion: 1,
      mappingRecordVersion: 2,
      transformPolicyVersion: 1,
      validationPolicyVersion: 1,
      validatorVersion: 1,
      actorUserId: actor,
      inputRows: 2,
      durationMs: 0,
      executedAt: new Date('2026-08-30T15:08:10.000Z'),
      completedAt: new Date('2026-08-30T15:08:10.000Z'),
      evidenceDigest: `sha256:${'6'.repeat(64)}`,
    } as const;
    const lowerValidLimits = {
      maxBytes: 1_024,
      maxRows: 2,
      maxColumns: 2,
      maxRules: 100,
      maxIssues: 500,
      previewIssues: 10,
      maxCellCharacters: 512,
    };
    await expect(
      database()
        .db.insert(validationRuns)
        .values({
          ...directRunBase,
          id: 'private_validation_lower_valid_limits',
          configuredLimits: lowerValidLimits,
        }),
    ).resolves.toBeDefined();
    const invalidLimitCases = [
      {
        id: 'missing-key',
        configuredLimits: {
          maxBytes: 1_024,
          maxRows: 2,
          maxColumns: 2,
          maxRules: 100,
          maxIssues: 500,
          previewIssues: 10,
        },
      },
      {
        id: 'out-of-range',
        configuredLimits: { ...lowerValidLimits, maxRows: 20_001 },
      },
      {
        id: 'bytes-out-of-range',
        configuredLimits: { ...lowerValidLimits, maxBytes: 5_242_881 },
      },
      {
        id: 'columns-out-of-range',
        configuredLimits: { ...lowerValidLimits, maxColumns: 0 },
      },
      {
        id: 'input-over-limit',
        configuredLimits: { ...lowerValidLimits, maxRows: 1 },
      },
      {
        id: 'fractional',
        configuredLimits: { ...lowerValidLimits, maxRules: 1.5 },
      },
      {
        id: 'extra-key',
        configuredLimits: { ...lowerValidLimits, unexpected: 1 },
      },
      {
        id: 'wrong-type',
        configuredLimits: { ...lowerValidLimits, maxCellCharacters: '512' },
      },
    ] as const;
    for (const invalid of invalidLimitCases)
      await expectRejectionCause(
        database()
          .db.insert(validationRuns)
          .values({
            ...directRunBase,
            id: `private_validation_invalid_limits_${invalid.id}`,
            configuredLimits: invalid.configuredLimits,
          }),
        /private validation configured limits are invalid/u,
      );
    const forgedPinRunId = 'private_validation_forged_approval_pins';
    const mismatchedPreviewRunId = 'private_validation_mismatched_preview_pins';
    await database()
      .db.insert(validationRuns)
      .values([
        {
          ...directRunBase,
          id: forgedPinRunId,
          configuredLimits: lowerValidLimits,
          executedAt: new Date('2026-08-30T15:08:11.000Z'),
          completedAt: new Date('2026-08-30T15:08:11.000Z'),
          evidenceDigest: `sha256:${'7'.repeat(64)}`,
        },
        {
          ...directRunBase,
          id: mismatchedPreviewRunId,
          configuredLimits: lowerValidLimits,
          executedAt: new Date('2026-08-30T15:08:12.000Z'),
          completedAt: new Date('2026-08-30T15:08:12.000Z'),
          evidenceDigest: `sha256:${'8'.repeat(64)}`,
        },
      ]);
    const exactDirectPins = {
      uploadId,
      uploadChecksum: checksum,
      uploadVersion: 1,
      targetSchemaId: schemaId,
      targetSchemaVersion: 1,
      targetSchemaRecordVersion: 2,
      mappingSetId: mappingId,
      mappingVersion: 1,
      mappingRecordVersion: 2,
      transformPolicyVersion: 1,
      validationPolicyVersion: 1,
      validatorVersion: 1,
      limits: lowerValidLimits,
    } as const;
    const forgedPinPreviewId = 'private_preview_forged_approval_pins';
    const mismatchedPinPreviewId = 'private_preview_mismatched_preview_pins';
    await database()
      .db.insert(migrationPreviews)
      .values([
        {
          id: forgedPinPreviewId,
          workspaceId: workspace,
          projectId: project,
          validationRunId: forgedPinRunId,
          sourceChecksum: checksum,
          targetSchemaVersion: 1,
          mappingSetVersion: 1,
          validatorVersion: 1,
          inputRows: 2,
          acceptedRows: 2,
          rejectedRows: 0,
          skippedRows: 0,
          duplicateRows: 0,
          warningRows: 0,
          exceptionRows: 0,
          blockingIssueRows: 0,
          evidenceDigest: `sha256:${'7'.repeat(64)}`,
          exceptions: [],
          createdAt: new Date('2026-08-30T15:08:11.000Z'),
        },
        {
          id: mismatchedPinPreviewId,
          workspaceId: workspace,
          projectId: project,
          validationRunId: mismatchedPreviewRunId,
          sourceChecksum: checksum,
          targetSchemaVersion: 2,
          mappingSetVersion: 1,
          validatorVersion: 1,
          inputRows: 2,
          acceptedRows: 2,
          rejectedRows: 0,
          skippedRows: 0,
          duplicateRows: 0,
          warningRows: 0,
          exceptionRows: 0,
          blockingIssueRows: 0,
          evidenceDigest: `sha256:${'8'.repeat(64)}`,
          exceptions: [],
          createdAt: new Date('2026-08-30T15:08:12.000Z'),
        },
      ]);
    await database()
      .db.insert(migrationPreviewDecisions)
      .values([
        {
          id: 'private_decision_forged_approval_pins',
          workspaceId: workspace,
          projectId: project,
          previewId: forgedPinPreviewId,
          validationRunId: forgedPinRunId,
          outcome: 'approved',
          actorUserId: actor,
          actorRole: 'owner',
          statement: 'Approve intentionally forged pin fixture.',
          decidedAt: new Date('2026-08-30T15:08:13.000Z'),
          evidenceDigest: `sha256:${'7'.repeat(64)}`,
          eligibleForSimulatedImport: true,
          evidence: {
            validationRunId: forgedPinRunId,
            evidenceDigest: `sha256:${'7'.repeat(64)}`,
            pins: {},
          },
        },
        {
          id: 'private_decision_mismatched_preview_pins',
          workspaceId: workspace,
          projectId: project,
          previewId: mismatchedPinPreviewId,
          validationRunId: mismatchedPreviewRunId,
          outcome: 'approved',
          actorUserId: actor,
          actorRole: 'owner',
          statement: 'Approve intentionally mismatched preview fixture.',
          decidedAt: new Date('2026-08-30T15:08:14.000Z'),
          evidenceDigest: `sha256:${'8'.repeat(64)}`,
          eligibleForSimulatedImport: true,
          evidence: {
            validationRunId: mismatchedPreviewRunId,
            evidenceDigest: `sha256:${'8'.repeat(64)}`,
            pins: exactDirectPins,
          },
        },
      ]);
    const makeEvidence = (badAmount: boolean) => {
      const evidence = runPrivateValidation({
        pins: source.pins,
        objectKey: source.mapping.targetObjectKey,
        fields: source.schema.fields,
        mappingRules: source.mapping.rules,
        sourceRows: [
          { source_id: 'DEAL-SYNTH-001', source_amount: '125.50' },
          {
            source_id: 'DEAL-SYNTH-002',
            source_amount: badAmount ? 'not-decimal' : '75.25',
          },
        ],
      });
      if (!evidence.ok) throw new Error(evidence.error.message);
      return evidence.value;
    };
    const persist = async (
      suffix: string,
      evidence: ReturnType<typeof makeEvidence>,
      occurredAt: string,
    ) => {
      const runId = entityId<'validation-run'>(`private_validation_${suffix}`);
      const previewId = entityId<'migration-preview'>(
        `private_preview_${suffix}`,
      );
      const timestamp = isoTimestamp(occurredAt);
      const digest = privateValidationEvidenceDigest({
        evidence,
        actorUserId: actor,
        startedAt: timestamp,
        completedAt: timestamp,
      });
      const result = await repository.persistRun({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          `private_validation_${suffix}_audit`,
        ),
        correlationId: correlationId(`private-validation-${suffix}`),
        occurredAt: timestamp,
        validationRunId: runId,
        migrationPreviewId: previewId,
        evidence,
        evidenceDigest: digest,
        startedAt: timestamp,
        completedAt: timestamp,
        durationMs: 0,
      });
      expect(result).toEqual({ ok: true });
      return { runId, previewId, digest };
    };
    const invalidEvidence = makeEvidence(false);
    const invalidTimestamp = isoTimestamp('2026-08-30T15:09:00.000Z');
    const inconsistentEvidence = {
      ...invalidEvidence,
      issueCounts: { ...invalidEvidence.issueCounts, blocker: 99 },
    };
    await expect(
      repository.persistRun({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_invalid_audit',
        ),
        correlationId: correlationId('private-validation-invalid'),
        occurredAt: invalidTimestamp,
        validationRunId: entityId<'validation-run'>(
          'private_validation_invalid',
        ),
        migrationPreviewId: entityId<'migration-preview'>(
          'private_preview_invalid',
        ),
        evidence: inconsistentEvidence,
        evidenceDigest: privateValidationEvidenceDigest({
          evidence: inconsistentEvidence,
          actorUserId: actor,
          startedAt: invalidTimestamp,
          completedAt: invalidTimestamp,
        }),
        startedAt: invalidTimestamp,
        completedAt: invalidTimestamp,
        durationMs: 0,
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid-evidence' });
    const blocked = await persist(
      'blocked',
      makeEvidence(true),
      '2026-08-30T15:10:00.000Z',
    );
    await expect(
      repository.decidePreview({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_blocked_approval_audit',
        ),
        correlationId: correlationId('private-validation-blocked-approval'),
        occurredAt: isoTimestamp('2026-08-30T15:11:00.000Z'),
        decisionId: entityId<'migration-preview-decision'>(
          'private_validation_blocked_approval',
        ),
        previewId: blocked.previewId,
        outcome: 'approved',
        statement: 'Attempt to approve blocked synthetic evidence.',
        actorRole: 'owner',
      }),
    ).resolves.toEqual({ ok: false, reason: 'blocking-issues' });
    await expectRejectionCause(
      database()
        .db.insert(migrationPreviewDecisions)
        .values({
          id: 'private_validation_blocked_direct_approval',
          workspaceId: workspace,
          projectId: project,
          previewId: blocked.previewId,
          validationRunId: blocked.runId,
          outcome: 'approved',
          actorUserId: actor,
          actorRole: 'owner',
          statement: 'Direct blocking approval must fail closed.',
          decidedAt: new Date('2026-08-30T15:11:30.000Z'),
          evidenceDigest: blocked.digest,
          eligibleForSimulatedImport: true,
          evidence: {},
        }),
      /private preview with blocking evidence cannot be approved/u,
    );
    await expect(
      repository.decidePreview({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_blocked_rejected_audit',
        ),
        correlationId: correlationId('private-validation-blocked-rejected'),
        occurredAt: isoTimestamp('2026-08-30T15:12:00.000Z'),
        decisionId: entityId<'migration-preview-decision'>(
          'private_validation_blocked_rejected',
        ),
        previewId: blocked.previewId,
        outcome: 'rejected',
        statement: 'Reject this exact blocked synthetic preview.',
        actorRole: 'owner',
      }),
    ).resolves.toEqual({ ok: true });
    const clear = await persist(
      'clear',
      makeEvidence(false),
      '2026-08-30T15:13:00.000Z',
    );
    await expect(
      repository.decidePreview({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_clear_approved_audit',
        ),
        correlationId: correlationId('private-validation-clear-approved'),
        occurredAt: isoTimestamp('2026-08-30T15:14:00.000Z'),
        decisionId: entityId<'migration-preview-decision'>(
          'private_validation_clear_approved',
        ),
        previewId: clear.previewId,
        outcome: 'approved',
        statement: 'Approve this exact balanced synthetic preview only.',
        actorRole: 'owner',
      }),
    ).resolves.toEqual({ ok: true });
    const lifecycleRepository = new PostgresPrivateImportExportRepository(
      database().db,
    );
    for (const [suffix, previewId] of [
      ['forged_approval_pins', forgedPinPreviewId],
      ['mismatched_preview_pins', mismatchedPinPreviewId],
    ] as const)
      await expect(
        lifecycleRepository.simulateImport({
          workspaceId: workspace,
          projectId: project,
          actorUserId: actor,
          auditEventId: entityId<'audit-event'>(
            `private_validation_${suffix}_import_audit`,
          ),
          correlationId: correlationId(`private-validation-${suffix}-import`),
          occurredAt: isoTimestamp('2026-08-30T15:14:05.000Z'),
          importId: entityId<'simulated-import-run'>(
            `private_validation_${suffix}_import`,
          ),
          previewId: entityId<'migration-preview'>(previewId),
          startedAt: isoTimestamp('2026-08-30T15:14:05.000Z'),
          completedAt: isoTimestamp('2026-08-30T15:14:05.000Z'),
        }),
      ).resolves.toEqual({ ok: false, reason: 'invalid-evidence' });
    const forgedImportBase = {
      workspaceId: workspace,
      projectId: project,
      dataUploadId: uploadId,
      uploadChecksum: checksum,
      uploadRecordVersion: 1,
      targetObjectId: schemaId,
      targetSchemaVersion: 1,
      targetSchemaRecordVersion: 2,
      mappingSetId: mappingId,
      mappingSetVersion: 1,
      mappingRecordVersion: 2,
      transformPolicyVersion: 1,
      validationPolicyVersion: 1,
      validatorVersion: 1,
      configuredLimits: lowerValidLimits,
      inputRows: 2,
      simulatedRows: 2,
      skippedRows: 0,
      policyVersion: 1,
      resultVersion: 1,
      outcome: 'completed',
      actorUserId: actor,
      startedAt: new Date('2026-08-30T15:14:06.000Z'),
      completedAt: new Date('2026-08-30T15:14:06.000Z'),
      createdAt: new Date('2026-08-30T15:14:06.000Z'),
    } as const;
    for (const invalid of [
      {
        suffix: 'forged_approval_pins',
        previewId: forgedPinPreviewId,
        decisionId: 'private_decision_forged_approval_pins',
        validationRunId: forgedPinRunId,
      },
      {
        suffix: 'mismatched_preview_pins',
        previewId: mismatchedPinPreviewId,
        decisionId: 'private_decision_mismatched_preview_pins',
        validationRunId: mismatchedPreviewRunId,
      },
    ] as const)
      await expectRejectionCause(
        database()
          .db.insert(simulatedImportRuns)
          .values({
            ...forgedImportBase,
            id: `private_direct_${invalid.suffix}_import`,
            previewId: invalid.previewId,
            decisionId: invalid.decisionId,
            validationRunId: invalid.validationRunId,
            evidenceDigest: `sha256:${'9'.repeat(64)}`,
          }),
        /simulated import approval evidence is invalid/u,
      );
    const rejectedForgedImports = await database()
      .db.select({ id: simulatedImportRuns.id })
      .from(simulatedImportRuns)
      .where(
        inArray(simulatedImportRuns.id, [
          'private_direct_forged_approval_pins_import',
          'private_direct_mismatched_preview_pins_import',
        ]),
      );
    expect(rejectedForgedImports).toHaveLength(0);
    const importResult = await lifecycleRepository.simulateImport({
      workspaceId: workspace,
      projectId: project,
      actorUserId: actor,
      auditEventId: entityId<'audit-event'>(
        'private_validation_clear_simulated_import_audit',
      ),
      correlationId: correlationId('private-validation-clear-simulated-import'),
      occurredAt: isoTimestamp('2026-08-30T15:14:10.000Z'),
      importId: entityId<'simulated-import-run'>(
        'private_validation_clear_simulated_import',
      ),
      previewId: clear.previewId,
      startedAt: isoTimestamp('2026-08-30T15:14:10.000Z'),
      completedAt: isoTimestamp('2026-08-30T15:14:10.000Z'),
    });
    expect(importResult).toEqual({ ok: true });
    await expect(
      lifecycleRepository.simulateImport({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_clear_duplicate_import_audit',
        ),
        correlationId: correlationId(
          'private-validation-clear-duplicate-import',
        ),
        occurredAt: isoTimestamp('2026-08-30T15:14:11.000Z'),
        importId: entityId<'simulated-import-run'>(
          'private_validation_clear_duplicate_import',
        ),
        previewId: clear.previewId,
        startedAt: isoTimestamp('2026-08-30T15:14:11.000Z'),
        completedAt: isoTimestamp('2026-08-30T15:14:11.000Z'),
      }),
    ).resolves.toEqual({ ok: false, reason: 'already-imported' });
    await expect(
      lifecycleRepository.simulateImport({
        workspaceId: workspaceId(workspaceAlphaId),
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_cross_workspace_import_audit',
        ),
        correlationId: correlationId(
          'private-validation-cross-workspace-import',
        ),
        occurredAt: isoTimestamp('2026-08-30T15:14:12.000Z'),
        importId: entityId<'simulated-import-run'>(
          'private_validation_cross_workspace_import',
        ),
        previewId: clear.previewId,
        startedAt: isoTimestamp('2026-08-30T15:14:12.000Z'),
        completedAt: isoTimestamp('2026-08-30T15:14:12.000Z'),
      }),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    const [storedImport] = await database()
      .db.select()
      .from(simulatedImportRuns)
      .where(
        eq(simulatedImportRuns.id, 'private_validation_clear_simulated_import'),
      );
    expect(storedImport).toMatchObject({
      previewId: clear.previewId,
      validationRunId: clear.runId,
      inputRows: 2,
      simulatedRows: 2,
      skippedRows: 0,
      policyVersion: 1,
      resultVersion: 1,
      outcome: 'completed',
    });
    await expectRejectionCause(
      database()
        .db.update(simulatedImportRuns)
        .set({ simulatedRows: 1 })
        .where(
          eq(
            simulatedImportRuns.id,
            'private_validation_clear_simulated_import',
          ),
        ),
      /simulated import runs are immutable/u,
    );
    const exportSource = await lifecycleRepository.loadExportSource(
      workspace,
      project,
      'data-evidence',
    );
    expect(exportSource?.rows).toContainEqual(
      expect.objectContaining({
        outcome: 'completed',
        input_rows: 2,
        simulated_rows: 2,
      }),
    );
    expect(JSON.stringify(exportSource)).not.toContain('storageKey');
    expect(JSON.stringify(exportSource)).not.toContain('dataUploadId');
    if (exportSource === null)
      throw new Error('Expected allowlisted simulated import evidence.');
    const uncertainStorage = {
      put: vi.fn().mockRejectedValue(new Error('uncertain synthetic put')),
      delete: vi.fn().mockRejectedValue(new Error('synthetic cleanup outage')),
    } as unknown as ExpiringObjectStorage;
    const failedStorageService = new PrivateImportExportService(
      lifecycleRepository,
      uncertainStorage,
      () => new Date('2026-08-30T15:14:20.000Z'),
    );
    await expect(
      failedStorageService.createExport({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        kind: 'data-evidence',
      }),
    ).resolves.toEqual({ ok: false, reason: 'cleanup-failed' });
    const [trackedFailure] = await database()
      .db.select()
      .from(interimExports)
      .where(
        and(
          eq(interimExports.workspaceId, workspace),
          eq(interimExports.projectId, project),
          eq(interimExports.status, 'cleanup-failed'),
        ),
      );
    expect(trackedFailure).toMatchObject({
      status: 'cleanup-failed',
      cleanupAttempts: 1,
    });
    expect(trackedFailure?.storageKey).toMatch(/^exp_[0-9a-f]{32}$/u);
    const retryStorage = {
      delete: vi.fn().mockResolvedValue(undefined),
    } as unknown as ExpiringObjectStorage;
    const retryService = new PrivateImportExportService(
      lifecycleRepository,
      retryStorage,
      () => new Date('2026-08-30T15:14:21.000Z'),
    );
    await expect(
      retryService.cleanupExpired(new Date('2026-08-30T15:14:21.000Z')),
    ).resolves.toMatchObject({ processed: 1, completed: 1, failed: 0 });
    const [cleanedFailure] = await database()
      .db.select()
      .from(interimExports)
      .where(eq(interimExports.id, trackedFailure!.id));
    expect(cleanedFailure).toMatchObject({ status: 'deleted', version: 3 });
    expect(cleanedFailure?.deletedAt).not.toBeNull();
    const fabricatedManifest = {
      kind: 'data-evidence',
      projectVersion: exportSource.projectVersion,
      evidence: [
        ['private_nonexistent_simulated_import', `sha256:${'a'.repeat(64)}`, 1],
      ],
    } as const;
    const forgedExportInput = {
      workspaceId: workspace,
      projectId: project,
      actorUserId: actor,
      auditEventId: entityId<'audit-event'>(
        'private_validation_fabricated_export_audit',
      ),
      correlationId: correlationId('private-validation-fabricated-data-export'),
      occurredAt: isoTimestamp('2026-08-30T15:14:30.000Z'),
      exportId: entityId<'interim-export'>(
        'private_validation_fabricated_data_export',
      ),
      kind: 'data-evidence' as const,
      expectedProjectVersion: exportSource.projectVersion,
      storageKey: `exp_${'f'.repeat(32)}`,
      safeFilename: safeInterimExportFilename(
        'data-evidence',
        new Date('2026-08-30T15:14:30.000Z'),
      ),
      downloadReference: `dl_${'f'.repeat(43)}`,
      recordCount: 1,
      byteCount: 256,
      artifactChecksum: `sha256:${'f'.repeat(64)}`,
      sourceSnapshot: fabricatedManifest,
      generatedAt: isoTimestamp('2026-08-30T15:14:30.000Z'),
      expiresAt: isoTimestamp('2026-08-30T15:29:30.000Z'),
    };
    const exactDataEvidence = exportSource.sourceSnapshot.evidence;
    if (!Array.isArray(exactDataEvidence) || exactDataEvidence.length !== 1)
      throw new Error('Expected one exact simulated-import source pin.');
    const duplicatedManifest = {
      kind: 'data-evidence',
      projectVersion: exportSource.projectVersion,
      evidence: [exactDataEvidence[0], exactDataEvidence[0]],
    };
    const omittedManifest = {
      kind: 'data-evidence',
      projectVersion: exportSource.projectVersion,
      evidence: [],
    };
    for (const invalid of [
      {
        suffix: 'duplicated',
        manifest: duplicatedManifest,
        recordCount: 2,
        keyCharacter: 'c',
      },
      {
        suffix: 'omitted',
        manifest: omittedManifest,
        recordCount: 0,
        keyCharacter: 'b',
      },
    ] as const)
      await expectRejectionCause(
        lifecycleRepository.reserveExport({
          ...forgedExportInput,
          exportId: entityId<'interim-export'>(
            `private_validation_${invalid.suffix}_data_export`,
          ),
          auditEventId: entityId<'audit-event'>(
            `private_validation_${invalid.suffix}_data_export_audit`,
          ),
          correlationId: correlationId(
            `private-validation-${invalid.suffix}-data-export`,
          ),
          storageKey: `exp_${invalid.keyCharacter.repeat(32)}`,
          downloadReference: `dl_${invalid.keyCharacter.repeat(43)}`,
          recordCount: invalid.recordCount,
          sourceSnapshot: invalid.manifest,
          sourceDigest: postgresJsonbDigest(invalid.manifest),
        }),
        /interim export source manifest is invalid or unsafe/u,
      );
    await expectRejectionCause(
      lifecycleRepository.reserveExport({
        ...forgedExportInput,
        sourceDigest: exportSource.sourceDigest,
      }),
      /interim export source manifest is invalid or unsafe/u,
    );
    await expectRejectionCause(
      lifecycleRepository.reserveExport({
        ...forgedExportInput,
        exportId: entityId<'interim-export'>(
          'private_validation_fabricated_data_export_matching_digest',
        ),
        auditEventId: entityId<'audit-event'>(
          'private_validation_fabricated_export_matching_digest_audit',
        ),
        storageKey: `exp_${'e'.repeat(32)}`,
        downloadReference: `dl_${'e'.repeat(43)}`,
        sourceDigest: postgresJsonbDigest(fabricatedManifest),
      }),
      /interim export source manifest is invalid or unsafe/u,
    );
    const fabricatedExports = await database()
      .db.select({ id: interimExports.id })
      .from(interimExports)
      .where(
        inArray(interimExports.id, [
          'private_validation_duplicated_data_export',
          'private_validation_omitted_data_export',
          'private_validation_fabricated_data_export',
          'private_validation_fabricated_data_export_matching_digest',
        ]),
      );
    expect(fabricatedExports).toHaveLength(0);
    const generatedAt = isoTimestamp('2026-08-30T15:15:00.000Z');
    const exportId = entityId<'interim-export'>(
      'private_validation_clear_data_export',
    );
    const downloadReference = `dl_${'a'.repeat(43)}`;
    await expect(
      lifecycleRepository.reserveExport({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_clear_data_export_audit',
        ),
        correlationId: correlationId('private-validation-clear-data-export'),
        occurredAt: generatedAt,
        exportId,
        kind: 'data-evidence',
        expectedProjectVersion: exportSource.projectVersion,
        storageKey: `exp_${'a'.repeat(32)}`,
        safeFilename: safeInterimExportFilename(
          'data-evidence',
          new Date(generatedAt),
        ),
        downloadReference,
        recordCount: exportSource.rows.length,
        byteCount: 256,
        artifactChecksum: `sha256:${'b'.repeat(64)}`,
        sourceSnapshot: exportSource.sourceSnapshot,
        sourceDigest: exportSource.sourceDigest,
        generatedAt,
        expiresAt: isoTimestamp('2026-08-30T15:30:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      lifecycleRepository.finalizeExport({
        workspaceId: workspace,
        projectId: project,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          'private_validation_clear_data_export_finalize_audit',
        ),
        correlationId: correlationId(
          'private-validation-clear-data-export-finalize',
        ),
        occurredAt: generatedAt,
        exportId,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: true });
    const [storedExport] = await database()
      .db.select()
      .from(interimExports)
      .where(eq(interimExports.id, exportId));
    expect(storedExport).toMatchObject({
      status: 'available',
      recordLimit: 500,
      byteLimit: 524_288,
      formatVersion: 1,
    });
    expect(storedExport?.downloadReferenceDigest).toMatch(
      /^sha256:[0-9a-f]{64}$/u,
    );
    expect(storedExport?.downloadReferenceDigest).not.toContain(
      downloadReference,
    );
    await expect(
      lifecycleRepository.resolveDownload(
        workspace,
        project,
        downloadReference,
        new Date('2026-08-30T15:20:00.000Z'),
      ),
    ).resolves.toMatchObject({
      exportId,
      storageKey: `exp_${'a'.repeat(32)}`,
      safeFilename: 'launchpath-fictional-data-evidence-20260830T151500Z.csv',
    });
    await expect(
      lifecycleRepository.resolveDownload(
        workspaceId(workspaceAlphaId),
        project,
        downloadReference,
        new Date('2026-08-30T15:20:00.000Z'),
      ),
    ).resolves.toBeNull();
    await expect(
      lifecycleRepository.resolveDownload(
        workspace,
        project,
        downloadReference,
        new Date('2026-08-30T15:31:00.000Z'),
      ),
    ).resolves.toBeNull();
    const cleanup = await lifecycleRepository.requestExportCleanup({
      workspaceId: workspace,
      projectId: project,
      actorUserId: actor,
      auditEventId: entityId<'audit-event'>(
        'private_validation_clear_data_export_revoke_audit',
      ),
      correlationId: correlationId(
        'private-validation-clear-data-export-revoke',
      ),
      occurredAt: isoTimestamp('2026-08-30T15:20:00.000Z'),
      exportId,
      expectedVersion: 2,
      outcome: 'revoked',
    });
    expect(cleanup).toEqual({
      ok: true,
      storageKey: `exp_${'a'.repeat(32)}`,
    });
    await lifecycleRepository.completeCleanup({
      exportId,
      workspaceId: workspace,
      projectId: project,
      occurredAt: isoTimestamp('2026-08-30T15:20:01.000Z'),
      auditEventId: entityId<'audit-event'>(
        'private_validation_clear_data_export_cleanup_audit',
      ),
      correlationId: correlationId(
        'private-validation-clear-data-export-cleanup',
      ),
    });
    await expect(
      lifecycleRepository.resolveDownload(
        workspace,
        project,
        downloadReference,
        new Date('2026-08-30T15:20:02.000Z'),
      ),
    ).resolves.toBeNull();
    const [revokedExport] = await database()
      .db.select()
      .from(interimExports)
      .where(eq(interimExports.id, exportId));
    expect(revokedExport).toMatchObject({
      status: 'revoked',
      version: 4,
    });
    expect(revokedExport?.deletedAt).not.toBeNull();
    await expectRejectionCause(
      database()
        .db.update(interimExports)
        .set({ safeFilename: 'forged.csv', version: 5 })
        .where(eq(interimExports.id, exportId)),
      /interim export immutable evidence cannot change/u,
    );
    const rateProject = entityId<'implementation-project'>(
      'private_project_export_rate_peer',
    );
    await database().db.insert(implementationProjects).values({
      id: rateProject,
      workspaceId: workspace,
      customerId: privateProject.customerId,
      slug: 'fictional-export-rate-peer',
      name: 'Fictional Export Rate Peer',
      objective: 'Prove export rate capacity spans private projects.',
      sourceTemplateVersionId: privateProject.sourceTemplateVersionId,
      createdByUserId: actor,
    });
    const firstRateSource = await lifecycleRepository.loadExportSource(
      workspace,
      project,
      'integration-evidence',
    );
    const secondRateSource = await lifecycleRepository.loadExportSource(
      workspace,
      rateProject,
      'integration-evidence',
    );
    if (firstRateSource === null || secondRateSource === null)
      throw new Error('Expected scoped fictional integration export sources.');
    const reserveRateFixture = (
      index: number,
      targetProject: EntityId<'implementation-project'>,
      source: NonNullable<typeof firstRateSource>,
    ) => {
      const generated = new Date(
        `2026-08-30T15:${String(20 + index).padStart(2, '0')}:00.000Z`,
      );
      return lifecycleRepository.reserveExport({
        workspaceId: workspace,
        projectId: targetProject,
        actorUserId: actor,
        auditEventId: entityId<'audit-event'>(
          `private_export_rate_${index}_audit`,
        ),
        correlationId: correlationId(`private-export-rate-${index}`),
        occurredAt: isoTimestamp(generated.toISOString()),
        exportId: entityId<'interim-export'>(`private_export_rate_${index}`),
        kind: 'integration-evidence',
        expectedProjectVersion: source.projectVersion,
        storageKey: `exp_${index.toString(16).padStart(32, '0')}`,
        safeFilename: safeInterimExportFilename(
          'integration-evidence',
          generated,
        ),
        downloadReference: `dl_${String(index).padStart(43, 'a')}`,
        recordCount: source.rows.length,
        byteCount: 128,
        artifactChecksum: `sha256:${index.toString(16).padStart(64, '0')}`,
        sourceSnapshot: source.sourceSnapshot,
        sourceDigest: source.sourceDigest,
        generatedAt: isoTimestamp(generated.toISOString()),
        expiresAt: isoTimestamp(
          new Date(generated.getTime() + 15 * 60_000).toISOString(),
        ),
      });
    };
    for (let index = 1; index <= 7; index += 1)
      await expect(
        reserveRateFixture(index, project, firstRateSource),
      ).resolves.toEqual({ ok: true });
    const concurrentRateResults = await Promise.all([
      reserveRateFixture(8, project, firstRateSource),
      reserveRateFixture(9, rateProject, secondRateSource),
    ]);
    expect(concurrentRateResults.filter(({ ok }) => ok)).toHaveLength(1);
    expect(concurrentRateResults).toContainEqual({
      ok: false,
      reason: 'rate-limit',
    });
    const [rateCount] = await database()
      .db.select({ value: count() })
      .from(interimExports)
      .where(
        and(
          eq(interimExports.workspaceId, workspace),
          eq(interimExports.actorUserId, actor),
          gte(interimExports.generatedAt, new Date('2026-08-30T14:29:00.000Z')),
        ),
      );
    expect(rateCount?.value).toBe(10);
    const loaded = await repository.load(workspace, project);
    expect(loaded?.runs).toHaveLength(4);
    expect(loaded?.runs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: clear.runId,
          decision: expect.objectContaining({
            outcome: 'approved',
            eligibleForSimulatedImport: true,
          }),
        }),
        expect.objectContaining({
          id: blocked.runId,
          decision: expect.objectContaining({ outcome: 'rejected' }),
        }),
      ]),
    );
    expect(JSON.stringify(loaded)).not.toContain('not-decimal');
    await expectRejectionCause(
      database()
        .db.insert(migrationPreviewDecisions)
        .values({
          id: 'private_validation_missing_lineage',
          workspaceId: workspace,
          projectId: project,
          previewId: clear.previewId,
          outcome: 'rejected',
          actorRole: 'owner',
          statement: 'Missing private lineage must fail closed.',
          decidedAt: new Date('2026-08-30T15:15:00.000Z'),
          evidence: {},
        }),
      /private preview decision lineage is required/u,
    );
    await expectRejectionCause(
      database()
        .db.insert(migrationPreviewDecisions)
        .values({
          id: 'private_validation_mismatched_lineage',
          workspaceId: workspace,
          projectId: project,
          previewId: clear.previewId,
          validationRunId: blocked.runId,
          outcome: 'rejected',
          actorUserId: actor,
          actorRole: 'owner',
          statement: 'Mismatched private lineage must fail closed.',
          decidedAt: new Date('2026-08-30T15:16:00.000Z'),
          evidenceDigest: blocked.digest,
          evidence: {},
        }),
      /private preview decision lineage does not match/u,
    );
    await expect(
      repository.load(workspaceId(workspaceAlphaId), project),
    ).resolves.toBeNull();
    await expectRejectionCause(
      database()
        .db.update(validationRuns)
        .set({ durationMs: 999 })
        .where(eq(validationRuns.id, clear.runId)),
      /validation and reconciliation evidence is immutable/u,
    );
    await expectRejectionCause(
      database()
        .db.update(migrationPreviewDecisions)
        .set({ statement: 'Attempted immutable rewrite.' })
        .where(eq(migrationPreviewDecisions.previewId, clear.previewId)),
      /validation and reconciliation evidence is immutable/u,
    );
    const [preview] = await database()
      .db.select()
      .from(migrationPreviews)
      .where(eq(migrationPreviews.id, clear.previewId));
    expect(preview).toMatchObject({
      inputRows: 2,
      acceptedRows: 2,
      rejectedRows: 0,
      skippedRows: 0,
      blockingIssueRows: 0,
    });
    const storedIssues = await database()
      .db.select()
      .from(validationIssues)
      .where(eq(validationIssues.validationRunId, blocked.runId));
    expect(storedIssues).not.toHaveLength(0);
    expect(
      storedIssues.every((issue) => issue.safePreview === '[redacted]'),
    ).toBe(true);
    expect(JSON.stringify(storedIssues)).not.toContain('not-decimal');
    const storedIssue = storedIssues[0];
    if (storedIssue === undefined)
      throw new Error('Expected one redacted validation issue.');
    await expectRejectionCause(
      database().db.insert(validationIssues).values({
        id: 'private_validation_late_issue',
        workspaceId: workspace,
        projectId: project,
        validationRunId: blocked.runId,
        validationRuleId: storedIssue.validationRuleId,
        rowNumber: storedIssue.rowNumber,
        fieldKey: storedIssue.fieldKey,
        severity: storedIssue.severity,
        disposition: 'open',
        safePreview: '[redacted]',
        message: storedIssue.message,
      }),
      /private validation evidence is already finalized/u,
    );
    const validationAudits = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.entityType, 'validation-run'));
    expect(JSON.stringify(validationAudits)).not.toContain('not-decimal');
    for (let index = 0; index < 25; index += 1)
      await persist(
        `history_${String(index).padStart(2, '0')}`,
        makeEvidence(false),
        `2026-08-30T16:00:${String(index).padStart(2, '0')}.000Z`,
      );
    const newestHistoryPage = await repository.load(workspace, project);
    expect(newestHistoryPage?.runs).toHaveLength(25);
    expect(newestHistoryPage?.nextHistoryCursor).not.toBeNull();
    const secondPageCursor = decodePrivateValidationHistoryCursor(
      newestHistoryPage?.nextHistoryCursor ?? undefined,
    );
    expect(secondPageCursor).not.toBeNull();
    const olderHistoryPage = await repository.load(
      workspace,
      project,
      secondPageCursor,
    );
    expect(olderHistoryPage?.historyCursor).not.toBeNull();
    expect(olderHistoryPage?.runs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: clear.runId }),
        expect.objectContaining({ id: blocked.runId }),
      ]),
    );
  });

  it('isolates private integration plans and preserves exact immutable mock evidence', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [ownedWorkspace] = await database()
      .db.select()
      .from(workspaces)
      .where(eq(workspaces.slug, 'fictional-owner-room'));
    const [privateProject] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, 'private_project_atlas'));
    if (!owner || !ownedWorkspace || !privateProject)
      throw new Error('Missing fictional integration context.');

    const workspace = workspaceId(ownedWorkspace.id);
    const project = entityId<'implementation-project'>(privateProject.id);
    const actorUserId = entityId<'user'>(owner.id);
    const integrationId = entityId<'private-integration-plan'>(
      'private_integration_relaycrm',
    );
    const plan: PrivateIntegrationPlanFields = {
      name: 'Fictional RelayCRM webhook',
      integrationType: 'outbound-webhook',
      critical: true,
      businessPurpose: 'Synchronise fictional lifecycle events for review.',
      owner: 'Synthetic integration lead',
      dependency: 'Fictional account schema v1',
      environment: 'synthetic-staging',
      authenticationMethod: 'oauth-2-client-credentials',
      requiredScopes: ['records:read', 'events:write'],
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
      monitoringOwner: 'Synthetic platform lead',
      rollbackPlan: 'Disable the fictional route and replay the fixture.',
      fixtureVersion: 1,
      checkPolicyVersion: 1,
      runnerVersion: 1,
    };
    const repository = new PostgresPrivateIntegrationReadinessRepository(
      database().db,
    );
    for (const [metadata, safe] of [
      [plan.businessPurpose, true],
      ['clientSecret=must-never-persist', false],
      ['https://relaycrm.invalid/v1/events', true],
      ['status=synthetic mode=fictional', true],
      ['status=synthetic clientSecret=must-never-persist', false],
      ['%ZZnested%252Ecredential%255Fvalue%253Dmust-never-persist', false],
      [`${'x'.repeat(300)}.clientSecret=must-never-persist`, false],
      [`${'x'.repeat(600)}=synthetic classification`, true],
    ] as const) {
      const result = await database().db.execute<{
        safe: boolean;
      }>(sql`SELECT private_integration_metadata_is_safe(${metadata}) AS safe`);
      expect(result[0]?.safe, `migration smoke: ${metadata.slice(0, 80)}`).toBe(
        safe,
      );
      expect(
        result[0]?.safe,
        `TypeScript parity: ${metadata.slice(0, 80)}`,
      ).toBe(!containsCredentialLikeValue(metadata));
    }
    const directBoundaryBypassId = 'private_integration_direct_secret_bypass';
    await expectRejectionCause(
      database()
        .db.insert(privateIntegrationPlans)
        .values({
          id: directBoundaryBypassId,
          workspaceId: workspace,
          projectId: project,
          ...plan,
          rollbackPlan: 'clientSecret=must-never-persist',
          createdByUserId: actorUserId,
        }),
      /private integration metadata is unsafe/u,
    );
    await expect(
      database()
        .db.select({ id: privateIntegrationPlans.id })
        .from(privateIntegrationPlans)
        .where(eq(privateIntegrationPlans.id, directBoundaryBypassId)),
    ).resolves.toEqual([]);
    await expect(
      repository.createPlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_created_audit',
        ),
        correlationId: correlationId('private-integration-created'),
        occurredAt: isoTimestamp('2026-08-30T17:00:00.000Z'),
        integrationId,
        expectedProjectVersion: privateProject.version,
        plan,
      }),
    ).resolves.toEqual({ ok: true });
    const authenticationEvidenceCode =
      'fixture-v1:authentication-contract:matched';
    const authenticationEvidenceDigest = privateIntegrationEvidenceDigest({
      integrationId,
      checkType: 'authentication-contract',
      outcome: 'passed',
      attempts: 1,
      evidenceCode: authenticationEvidenceCode,
      planSnapshotDigest: privateIntegrationPlanDigest(plan),
      pins: {
        integrationPlanVersion: 1,
        fixtureVersion: 1,
        checkPolicyVersion: 1,
        runnerVersion: 1,
      },
    });
    await expect(
      database().db.transaction(async (transaction) => {
        await transaction.insert(privateIntegrationTestRuns).values({
          id: 'integration_valid_authentication_contract_evidence',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          checkType: 'authentication-contract',
          outcome: 'passed',
          attempts: 1,
          evidenceCode: authenticationEvidenceCode,
          evidenceDigest: authenticationEvidenceDigest,
          integrationPlanVersion: 1,
          fixtureVersion: 1,
          checkPolicyVersion: 1,
          runnerVersion: 1,
          actorUserId,
          executedAt: new Date('2026-08-30T17:00:30.000Z'),
          completedAt: new Date('2026-08-30T17:00:30.000Z'),
        });
        const [stored] = await transaction
          .select({ evidenceCode: privateIntegrationTestRuns.evidenceCode })
          .from(privateIntegrationTestRuns)
          .where(
            eq(
              privateIntegrationTestRuns.id,
              'integration_valid_authentication_contract_evidence',
            ),
          );
        expect(stored?.evidenceCode).toBe(authenticationEvidenceCode);
        throw new Error('rollback-valid-authentication-contract-evidence');
      }),
    ).rejects.toThrow('rollback-valid-authentication-contract-evidence');

    const rejectedEvidenceCodes = [
      {
        id: 'integration_secret_shaped_evidence',
        evidenceCode:
          'fixture-v1:authentication-contract:matched:clientSecret=never-store',
      },
      {
        id: 'integration_malformed_evidence',
        evidenceCode: 'fixture-v1:authentication-contract',
      },
      {
        id: 'integration_unsupported_fixture_evidence',
        evidenceCode: 'fixture-v3:authentication-contract:matched',
      },
    ] as const;
    for (const rejected of rejectedEvidenceCodes) {
      await expectRejectionCause(
        database()
          .db.insert(privateIntegrationTestRuns)
          .values({
            id: rejected.id,
            workspaceId: workspace,
            projectId: project,
            integrationId,
            checkType: 'authentication-contract',
            outcome: 'passed',
            attempts: 1,
            evidenceCode: rejected.evidenceCode,
            evidenceDigest: `sha256:${'a'.repeat(64)}`,
            integrationPlanVersion: 1,
            fixtureVersion: 1,
            checkPolicyVersion: 1,
            runnerVersion: 1,
            actorUserId,
            executedAt: new Date('2026-08-30T17:00:31.000Z'),
            completedAt: new Date('2026-08-30T17:00:31.000Z'),
          }),
        /private integration run evidence is unsafe/u,
      );
    }
    await expect(
      database()
        .db.select({ id: privateIntegrationTestRuns.id })
        .from(privateIntegrationTestRuns)
        .where(
          inArray(
            privateIntegrationTestRuns.id,
            rejectedEvidenceCodes.map(({ id }) => id),
          ),
        ),
    ).resolves.toEqual([]);
    await expect(
      repository.load(workspaceId(workspaceBetaId), project),
    ).resolves.toBeNull();
    for (const [endpoint, safe] of [
      ['https://relaycrm.invalid/v1/events', true],
      ['https://sub.relay.example/v1/events', true],
      ['https://example.com:443/v1/events', true],
      ['https://relaycrm.invalid/v1/events?mode=synthetic', false],
      ['https://member:value@relaycrm.invalid/v1/events', false],
      ['https://relaycrm.invalid/v1/events#result', false],
      ['http://relaycrm.invalid/v1/events', false],
      ['https://customer.example.net/v1/events', false],
      ['https://relaycrm.invalid:8443/v1/events', false],
      ['https://relaycrm.invalid/v1/%65vents', false],
      ['https://relaycrm.invalid:/v1/events', false],
      ['https://relaycrm.invalid/v1/évents', false],
    ] as const) {
      const result = await database().db.execute(
        sql<{
          safe: boolean;
        }>`SELECT private_integration_endpoint_is_safe(${endpoint}) AS safe`,
      );
      expect(result[0]?.safe, endpoint).toBe(safe);
    }
    const boundedDecodeCases = ['secret', 'credential', 'clientsecret'].flatMap(
      (key) =>
        [4, 5, 6, 8].map(
          (rounds) =>
            [encodeNested(`${key}=must-never-persist`, rounds), false] as const,
        ),
    );
    for (const [metadata, safe] of [
      ['OAuth 2.0 client credentials', true],
      ['credential = must-never-persist', false],
      ['Credentials: must-never-persist', false],
      ['SECRET = must-never-persist', false],
      ['auth: must-never-persist', false],
      ['Authentication = must-never-persist', false],
      ['Authorization: must-never-persist', false],
      ['API key = must-never-persist', false],
      ['token: must-never-persist', false],
      ['private key = must-never-persist', false],
      ['webhook%20secret%3Dmust-never-persist', false],
      ['credential%253Dmust-never-persist', false],
      ['credential%2B%3Dmust-never-persist', false],
      ['signature = must-never-persist', false],
      ['SIG: must-never-persist', false],
      ['%ZZsignature%253Dmust-never-persist', false],
      ['sig%25253Dmust-never-persist', false],
      ['connection.auth[token_value] = must-never-persist', false],
      ['delivery.webhook-secret-key: must-never-persist', false],
      ['client.privateKeyValue = must-never-persist', false],
      ['clientSecret=must-never-persist', false],
      ['client[secret]: must-never-persist', false],
      ['client.secret = must-never-persist', false],
      ['client-secret: must-never-persist', false],
      ['client secret = must-never-persist', false],
      ['clientsecret=must-never-persist', false],
      ['clientsecrets: must-never-persist', false],
      ['clientSecretsValue=must-never-persist', false],
      ['clientsecretskey: must-never-persist', false],
      ['accessToken=must-never-persist', false],
      ['access[token]: must-never-persist', false],
      ['access.token = must-never-persist', false],
      ['access-token: must-never-persist', false],
      ['access token = must-never-persist', false],
      ['accesstoken=must-never-persist', false],
      ['accesstokens: must-never-persist', false],
      ['accessTokensValue=must-never-persist', false],
      ['accesstokenskey: must-never-persist', false],
      ['refreshToken=must-never-persist', false],
      ['refresh[token]: must-never-persist', false],
      ['refresh.token = must-never-persist', false],
      ['refresh-token: must-never-persist', false],
      ['refresh token = must-never-persist', false],
      ['refreshtoken=must-never-persist', false],
      ['refreshtokens: must-never-persist', false],
      ['refreshTokensValue=must-never-persist', false],
      ['refreshtokenskey: must-never-persist', false],
      ['clientsecret%3Dencoded-value', false],
      ['accesstokens%253Ddouble-encoded-value', false],
      ['refreshtokenvalue%253Ddouble-encoded-value', false],
      ['%ZZclientsecretskey%253Dmalformed-neighbor-value', false],
      ['headers.api%255Fkey%255Fvalue=must-never-persist', false],
      ['request.authorizationValue : must-never-persist', false],
      ['jwtKey=must-never-persist', false],
      ['payload.signature_value=must-never-persist', false],
      ['tokenvalue=must-never-persist', false],
      [`${'x'.repeat(300)}.clientSecret=must-never-persist`, false],
      ['%ZZnested%252Ecredential%255Fvalue%253Dmust-never-persist', false],
      ['https://relaycrm.invalid/hook?signature=must-never-persist', false],
      ['https://relaycrm.invalid/hook?SIG%3Dmust-never-persist', false],
      ['%ZZ', true],
      ['tokenized_record = synthetic classification', true],
      ['secretary.contact = fictional owner', true],
      ['signatured_payload = deterministic fixture', true],
      ['private label key = synthetic field', true],
      ['webhook delivery = synthetic fixture', true],
      ['api version = v1', true],
      ['credentialedMode = descriptive only', true],
      ['clientele = synthetic audience', true],
      ['accessibilityTokenized = synthetic classification', true],
      ['refreshment = synthetic schedule', true],
      ['clientSecretary = fictional owner', true],
      ['accessTokenizedRecord = synthetic classification', true],
      ['refreshTokenization = synthetic classification', true],
      [`${'x'.repeat(600)}=synthetic classification`, true],
      ...boundedDecodeCases,
      [encodeNested('status=synthetic', 5), false],
      ['%0', true],
      ['%G1', true],
      ['%00', true],
      ['%00%ZZ%G1', true],
    ] as const) {
      const result = await database().db.execute(
        sql<{
          safe: boolean;
        }>`SELECT private_integration_metadata_is_safe(${metadata}) AS safe`,
      );
      expect(result[0]?.safe, metadata).toBe(safe);
      expect(result[0]?.safe, `${metadata} parity`).toBe(
        !containsCredentialLikeValue(metadata),
      );
    }
    const integrationIndexes = await database().db.execute<{
      indexname: string;
      indexdef: string;
    }>(sql`SELECT indexname, indexdef FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN (
          'private_integration_runs_history_keyset_idx',
          'private_integration_runs_latest_check_idx'
        )`);
    expect(integrationIndexes).toHaveLength(2);
    expect(
      integrationIndexes.find(
        ({ indexname }) =>
          indexname === 'private_integration_runs_history_keyset_idx',
      )?.indexdef,
    ).toContain('(workspace_id, project_id, executed_at DESC, id DESC)');
    expect(
      integrationIndexes.find(
        ({ indexname }) =>
          indexname === 'private_integration_runs_latest_check_idx',
      )?.indexdef,
    ).toContain(
      '(workspace_id, project_id, integration_id, check_type, executed_at DESC, id DESC)',
    );

    const service = new PrivateIntegrationReadinessService(repository);
    await expect(
      service.runAllChecks({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_suite_v1_audit',
        ),
        correlationId: correlationId('private-integration-suite-v1'),
        occurredAt: isoTimestamp('2026-08-30T17:01:00.000Z'),
        completedAt: isoTimestamp('2026-08-30T17:01:00.000Z'),
        integrationId,
        expectedVersion: 1,
        runIdFor: (checkType) =>
          entityId<'private-integration-run'>(`integration_v1_${checkType}`),
      }),
    ).resolves.toEqual({ ok: true });
    const readyWorkspace = await repository.load(workspace, project);
    expect(readyWorkspace?.integrations[0]?.readiness).toMatchObject({
      status: 'ready',
      missing: [],
      failing: [],
      stale: [],
    });
    expect(readyWorkspace?.integrations[0]?.runs).toHaveLength(10);

    const planV2 = {
      ...plan,
      monitoringOwner: 'Synthetic reliability lead',
    } as const;
    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_plan_changed_audit',
        ),
        correlationId: correlationId('private-integration-plan-changed'),
        occurredAt: isoTimestamp('2026-08-30T17:02:00.000Z'),
        integrationId,
        expectedVersion: 1,
        plan: planV2,
      }),
    ).resolves.toEqual({ ok: true });
    const staleWorkspace = await repository.load(workspace, project);
    expect(staleWorkspace?.integrations[0]?.readiness).toMatchObject({
      status: 'blocked',
    });
    expect(staleWorkspace?.integrations[0]?.readiness.stale).toHaveLength(10);
    expect(
      staleWorkspace?.integrations[0]?.readiness.stale.every(
        ({ runId }) => runId?.startsWith('integration_v1_') === true,
      ),
    ).toBe(true);

    await expect(
      service.runAllChecks({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_suite_v2_audit',
        ),
        correlationId: correlationId('private-integration-suite-v2'),
        occurredAt: isoTimestamp('2026-08-30T17:03:00.000Z'),
        completedAt: isoTimestamp('2026-08-30T17:03:00.000Z'),
        integrationId,
        expectedVersion: 2,
        runIdFor: (checkType) =>
          entityId<'private-integration-run'>(`integration_v2_${checkType}`),
      }),
    ).resolves.toEqual({ ok: true });
    const readyV2Workspace = await repository.load(workspace, project);
    expect(readyV2Workspace?.integrations[0]?.readiness.status).toBe('ready');
    const storedVersions = await database()
      .db.select()
      .from(privateIntegrationPlanVersions)
      .where(eq(privateIntegrationPlanVersions.integrationId, integrationId));
    expect(storedVersions).toHaveLength(2);
    expect(
      storedVersions.find(({ versionNumber }) => versionNumber === 1)?.snapshot
        .monitoringOwner,
    ).toBe(plan.monitoringOwner);
    await expect(
      database().db.transaction(async (transaction) => {
        const reorderedSnapshot = Object.fromEntries(
          Object.entries({
            ...planV2,
            payloadSchema: Object.fromEntries(
              Object.entries(planV2.payloadSchema).reverse(),
            ),
          }).reverse(),
        ) as unknown as PrivateIntegrationPlanFields;
        await transaction.insert(privateIntegrationPlanVersions).values({
          id: 'integration_reordered_plan_version',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          versionNumber: 3,
          snapshot: reorderedSnapshot,
          snapshotDigest: privateIntegrationPlanDigest(reorderedSnapshot),
          createdByUserId: actorUserId,
          createdAt: new Date('2026-08-30T17:02:30.000Z'),
        });
        await transaction
          .update(privateIntegrationPlans)
          .set({ version: 3 })
          .where(eq(privateIntegrationPlans.id, integrationId));
        const transactionalRepository =
          new PostgresPrivateIntegrationReadinessRepository(
            transaction as unknown as DatabaseClient['db'],
          );
        await expect(
          transactionalRepository.load(workspace, project),
        ).resolves.not.toBeNull();
        throw new Error('rollback-reordered-jsonb-round-trip');
      }),
    ).rejects.toThrow('rollback-reordered-jsonb-round-trip');

    for (const integrationType of privateIntegrationTypes) {
      await expect(
        database().db.transaction(async (transaction) => {
          const snapshot = { ...planV2, integrationType };
          await transaction.insert(privateIntegrationPlanVersions).values({
            id: `integration_valid_type_${integrationType}`,
            workspaceId: workspace,
            projectId: project,
            integrationId,
            versionNumber: 3,
            snapshot,
            snapshotDigest: privateIntegrationPlanDigest(snapshot),
            createdByUserId: actorUserId,
            createdAt: new Date('2026-08-30T17:02:31.000Z'),
          });
          throw new Error(`rollback-valid-type-${integrationType}`);
        }),
      ).rejects.toThrow(`rollback-valid-type-${integrationType}`);
    }
    const malformedTypeVersionIds: string[] = [];
    for (const [suffix, integrationType] of [
      ['unsupported', 'soap'],
      ['null', null],
      ['object', { value: 'outbound-webhook' }],
    ] as const) {
      const versionId = `integration_invalid_type_${suffix}`;
      malformedTypeVersionIds.push(versionId);
      const snapshot = {
        ...planV2,
        integrationType,
      } as unknown as PrivateIntegrationPlanFields;
      await expectRejectionCause(
        database()
          .db.insert(privateIntegrationPlanVersions)
          .values({
            id: versionId,
            workspaceId: workspace,
            projectId: project,
            integrationId,
            versionNumber: 3,
            snapshot,
            snapshotDigest: privateIntegrationPlanDigest(snapshot),
            createdByUserId: actorUserId,
            createdAt: new Date('2026-08-30T17:02:32.000Z'),
          }),
        /private integration plan version snapshot is malformed/u,
      );
    }
    const credentialSnapshotVersionId =
      'integration_invalid_snapshot_credential';
    malformedTypeVersionIds.push(credentialSnapshotVersionId);
    const credentialSnapshot = {
      ...planV2,
      rollbackPlan: 'clientsecretsvalue=must-never-persist',
    };
    await expectRejectionCause(
      database()
        .db.insert(privateIntegrationPlanVersions)
        .values({
          id: credentialSnapshotVersionId,
          workspaceId: workspace,
          projectId: project,
          integrationId,
          versionNumber: 3,
          snapshot: credentialSnapshot,
          snapshotDigest: privateIntegrationPlanDigest(credentialSnapshot),
          createdByUserId: actorUserId,
          createdAt: new Date('2026-08-30T17:02:33.000Z'),
        }),
      /private integration plan version snapshot is unsafe/u,
    );
    await expect(
      database()
        .db.select({ id: privateIntegrationPlanVersions.id })
        .from(privateIntegrationPlanVersions)
        .where(
          sql`${privateIntegrationPlanVersions.id} IN (${sql.join(
            malformedTypeVersionIds.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        ),
    ).resolves.toEqual([]);
    await expect(
      service.runAllChecks({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_suite_v2_repeat_audit',
        ),
        correlationId: correlationId('private-integration-suite-v2-repeat'),
        occurredAt: isoTimestamp('2026-08-30T17:03:30.000Z'),
        completedAt: isoTimestamp('2026-08-30T17:03:30.000Z'),
        integrationId,
        expectedVersion: 2,
        runIdFor: (checkType) =>
          entityId<'private-integration-run'>(`integration_v2b_${checkType}`),
      }),
    ).resolves.toEqual({ ok: true });
    const firstHistoryPage = await repository.load(workspace, project);
    expect(firstHistoryPage?.integrations[0]?.runs).toHaveLength(25);
    expect(firstHistoryPage?.nextHistoryCursor).not.toBeNull();
    const olderCursor = decodePrivateIntegrationHistoryCursor(
      firstHistoryPage?.nextHistoryCursor ?? undefined,
    );
    expect(olderCursor).not.toBeNull();
    const olderHistoryPage = await repository.load(
      workspace,
      project,
      olderCursor,
    );
    expect(olderHistoryPage?.integrations[0]?.runs).toHaveLength(5);
    expect(
      olderHistoryPage?.integrations[0]?.runs[0]?.integrationPlanVersion,
    ).toBe(1);

    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_secret_rejected_audit',
        ),
        correlationId: correlationId('private-integration-secret-rejected'),
        occurredAt: isoTimestamp('2026-08-30T17:04:00.000Z'),
        integrationId,
        expectedVersion: 2,
        plan: {
          ...plan,
          rollbackPlan: 'client_secret=must-never-persist',
        },
      }),
    ).resolves.toEqual({ ok: false, reason: 'credential-like-value' });
    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_residual_encoding_rejected_audit',
        ),
        correlationId: correlationId(
          'private-integration-residual-encoding-rejected',
        ),
        occurredAt: isoTimestamp('2026-08-30T17:04:00.000Z'),
        integrationId,
        expectedVersion: 2,
        plan: {
          ...plan,
          rollbackPlan: encodeNested('status=synthetic', 5),
        },
      }),
    ).resolves.toEqual({ ok: false, reason: 'credential-like-value' });
    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_collapsed_secret_rejected_audit',
        ),
        correlationId: correlationId(
          'private-integration-collapsed-secret-rejected',
        ),
        occurredAt: isoTimestamp('2026-08-30T17:04:00.000Z'),
        integrationId,
        expectedVersion: 2,
        plan: {
          ...plan,
          rollbackPlan: '%ZZaccesstokenskey%253Dmust-never-persist-collapsed',
        },
      }),
    ).resolves.toEqual({ ok: false, reason: 'credential-like-value' });
    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_nested_secret_rejected_audit',
        ),
        correlationId: correlationId(
          'private-integration-nested-secret-rejected',
        ),
        occurredAt: isoTimestamp('2026-08-30T17:04:00.000Z'),
        integrationId,
        expectedVersion: 2,
        plan: {
          ...plan,
          rollbackPlan:
            '%ZZnested%252Ecredential%255Fvalue%253Dmust-never-persist',
        },
      }),
    ).resolves.toEqual({ ok: false, reason: 'credential-like-value' });
    await expect(
      repository.updatePlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_signature_rejected_audit',
        ),
        correlationId: correlationId('private-integration-signature-rejected'),
        occurredAt: isoTimestamp('2026-08-30T17:04:00.000Z'),
        integrationId,
        expectedVersion: 2,
        plan: {
          ...plan,
          rollbackPlan: '%ZZsignature%253Dmust-never-persist',
        },
      }),
    ).resolves.toEqual({ ok: false, reason: 'credential-like-value' });
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.id, 'private_integration_secret_rejected_audit')),
    ).resolves.toEqual([]);
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(
          eq(
            auditEvents.id,
            'private_integration_residual_encoding_rejected_audit',
          ),
        ),
    ).resolves.toEqual([]);
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(
          eq(
            auditEvents.id,
            'private_integration_nested_secret_rejected_audit',
          ),
        ),
    ).resolves.toEqual([]);
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(
          eq(auditEvents.id, 'private_integration_signature_rejected_audit'),
        ),
    ).resolves.toEqual([]);
    await expect(
      database()
        .db.select()
        .from(auditEvents)
        .where(
          eq(
            auditEvents.id,
            'private_integration_collapsed_secret_rejected_audit',
          ),
        ),
    ).resolves.toEqual([]);
    for (const unsafeEndpoint of [
      'https://relaycrm.invalid/hook?mode=synthetic',
      'https://member:value@relaycrm.invalid/hook',
      'https://relaycrm.invalid/hook#fragment',
      'http://relaycrm.invalid/hook',
      'https://customer.example.net/hook',
      'https://relaycrm.invalid:8443/hook',
      'https://relaycrm.invalid/%68ook',
    ]) {
      await expectRejectionCause(
        database()
          .db.update(privateIntegrationPlans)
          .set({ endpoint: unsafeEndpoint })
          .where(eq(privateIntegrationPlans.id, integrationId)),
        /synthetic URL policy|private integration metadata is unsafe/u,
      );
    }
    for (const unsafeMetadata of [
      'password=must-never-persist',
      'Bearer abcdefghijklmnopqrstuvwxyz',
      'eyJabcdefghijk.abcdefghijklmnop.signature',
      `whsec_${'synthetic'.repeat(3)}`,
      ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
      'client_secret%3Dencoded-value',
      'Credentials = must-never-persist',
      'auth: must-never-persist',
      'API key = must-never-persist',
      'private key: must-never-persist',
      'webhook%20secret%3Dmust-never-persist',
      'credential%253Dmust-never-persist',
      'credential%2B%3Dmust-never-persist',
      'signature = must-never-persist',
      'SIG: must-never-persist',
      '%ZZsignature%253Dmust-never-persist',
      'sig%25253Dmust-never-persist',
      'connection.auth[token_value] = must-never-persist',
      'delivery.webhook-secret-key: must-never-persist',
      'client.privateKeyValue = must-never-persist',
      'clientsecret=must-never-persist',
      'clientSecretsValue=must-never-persist',
      'access[token]: must-never-persist',
      'accesstokens%253Dmust-never-persist',
      'refresh-token-key=must-never-persist',
      '%ZZrefreshtokenvalue%253Dmust-never-persist',
      'headers.api%255Fkey%255Fvalue=must-never-persist',
      'request.authorizationValue : must-never-persist',
      'jwtKey=must-never-persist',
      'payload.signature_value=must-never-persist',
      'tokenvalue=must-never-persist',
      '%ZZnested%252Ecredential%255Fvalue%253Dmust-never-persist',
      'https://relaycrm.invalid/hook?signature=must-never-persist',
      'https://relaycrm.invalid/hook?SIG%3Dmust-never-persist',
      '%2D%2D%2D%2D%2DBEGIN%20PRIVATE%20KEY%2D%2D%2D%2D%2D',
      encodeNested('secret=must-never-persist', 5),
      encodeNested('credential=must-never-persist', 6),
      encodeNested('clientsecret=must-never-persist', 8),
      encodeNested('status=synthetic', 5),
    ]) {
      await expectRejectionCause(
        database()
          .db.update(privateIntegrationPlans)
          .set({ rollbackPlan: unsafeMetadata })
          .where(eq(privateIntegrationPlans.id, integrationId)),
        /private integration metadata is unsafe/u,
      );
    }
    await expect(
      database()
        .db.select({
          rollbackPlan: privateIntegrationPlans.rollbackPlan,
          version: privateIntegrationPlans.version,
        })
        .from(privateIntegrationPlans)
        .where(eq(privateIntegrationPlans.id, integrationId)),
    ).resolves.toEqual([{ rollbackPlan: planV2.rollbackPlan, version: 2 }]);
    await expectRejectionCause(
      database()
        .db.update(privateIntegrationPlans)
        .set({
          payloadSchema: {
            type: 'object',
            required: ['token'],
            properties: { token: { type: 'string' } },
          },
        })
        .where(eq(privateIntegrationPlans.id, integrationId)),
      /private integration metadata is unsafe/u,
    );
    await expectRejectionCause(
      database()
        .db.insert(privateIntegrationTestRuns)
        .values({
          id: 'integration_wrong_pin',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          checkType: 'connectivity',
          outcome: 'passed',
          attempts: 1,
          evidenceCode: 'fixture-v1:connectivity:matched',
          evidenceDigest: `sha256:${'a'.repeat(64)}`,
          integrationPlanVersion: 99,
          fixtureVersion: 1,
          checkPolicyVersion: 1,
          runnerVersion: 1,
          actorUserId,
          executedAt: new Date('2026-08-30T17:05:00.000Z'),
          completedAt: new Date('2026-08-30T17:05:00.000Z'),
        }),
      /run pins do not match an immutable scoped plan version/u,
    );
    await expectRejectionCause(
      database()
        .db.insert(privateIntegrationTestRuns)
        .values({
          id: 'integration_invalid_attempts',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          checkType: 'retry',
          outcome: 'passed',
          attempts: 1,
          evidenceCode: 'fixture-v1:retry:matched',
          evidenceDigest: `sha256:${'a'.repeat(64)}`,
          integrationPlanVersion: 2,
          fixtureVersion: 1,
          checkPolicyVersion: 1,
          runnerVersion: 1,
          actorUserId,
          executedAt: new Date('2026-08-30T17:05:00.000Z'),
          completedAt: new Date('2026-08-30T17:05:00.000Z'),
        }),
      /private_integration_runs_attempts_exact/u,
    );

    const currentPins = {
      integrationPlanVersion: 2,
      fixtureVersion: 1,
      checkPolicyVersion: 1,
      runnerVersion: 1,
    } as const;
    const planSnapshotDigest = privateIntegrationPlanDigest(planV2);
    await expect(
      database().db.transaction(async (transaction) => {
        const forgedEvidenceCode = 'fixture-v1:connectivity:mismatch';
        await transaction.insert(privateIntegrationTestRuns).values({
          id: 'integration_forged_evidence',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          checkType: 'connectivity',
          outcome: 'failed',
          attempts: 1,
          evidenceCode: forgedEvidenceCode,
          evidenceDigest: privateIntegrationEvidenceDigest({
            integrationId,
            checkType: 'connectivity',
            outcome: 'failed',
            attempts: 1,
            evidenceCode: forgedEvidenceCode,
            planSnapshotDigest,
            pins: currentPins,
          }),
          ...currentPins,
          actorUserId,
          executedAt: new Date('2026-08-30T17:06:00.000Z'),
          completedAt: new Date('2026-08-30T17:06:00.000Z'),
        });
        const transactionalRepository =
          new PostgresPrivateIntegrationReadinessRepository(
            transaction as unknown as DatabaseClient['db'],
          );
        await expect(
          transactionalRepository.load(workspace, project),
        ).rejects.toMatchObject({ code: 'corrupt-run' });
        throw new Error('rollback-forged-evidence');
      }),
    ).rejects.toThrow('rollback-forged-evidence');
    await expect(
      database().db.transaction(async (transaction) => {
        await transaction.insert(privateIntegrationTestRuns).values({
          id: 'integration_forged_digest',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          checkType: 'connectivity',
          outcome: 'passed',
          attempts: 1,
          evidenceCode: 'fixture-v1:connectivity:matched',
          evidenceDigest: `sha256:${'b'.repeat(64)}`,
          ...currentPins,
          actorUserId,
          executedAt: new Date('2026-08-30T17:06:00.000Z'),
          completedAt: new Date('2026-08-30T17:06:00.000Z'),
        });
        const transactionalRepository =
          new PostgresPrivateIntegrationReadinessRepository(
            transaction as unknown as DatabaseClient['db'],
          );
        await expect(
          transactionalRepository.load(workspace, project),
        ).rejects.toMatchObject({ code: 'corrupt-run' });
        throw new Error('rollback-forged-digest');
      }),
    ).rejects.toThrow('rollback-forged-digest');
    await expect(
      database().db.transaction(async (transaction) => {
        await transaction.insert(privateIntegrationPlanVersions).values({
          id: 'integration_forged_plan_version',
          workspaceId: workspace,
          projectId: project,
          integrationId,
          versionNumber: 3,
          snapshot: planV2,
          snapshotDigest: `sha256:${'c'.repeat(64)}`,
          createdByUserId: actorUserId,
          createdAt: new Date('2026-08-30T17:07:00.000Z'),
        });
        await transaction
          .update(privateIntegrationPlans)
          .set({ version: 3 })
          .where(eq(privateIntegrationPlans.id, integrationId));
        const transactionalRepository =
          new PostgresPrivateIntegrationReadinessRepository(
            transaction as unknown as DatabaseClient['db'],
          );
        await expect(
          transactionalRepository.load(workspace, project),
        ).rejects.toMatchObject({ code: 'corrupt-plan-version' });
        throw new Error('rollback-forged-plan-digest');
      }),
    ).rejects.toThrow('rollback-forged-plan-digest');
    await expectRejectionCause(
      database()
        .db.update(privateIntegrationTestRuns)
        .set({ outcome: 'failed' })
        .where(
          eq(privateIntegrationTestRuns.id, 'integration_v1_connectivity'),
        ),
      /private integration runs are immutable/u,
    );
    await expectRejectionCause(
      database()
        .db.update(privateIntegrationPlanVersions)
        .set({ snapshotDigest: `sha256:${'d'.repeat(64)}` })
        .where(
          and(
            eq(privateIntegrationPlanVersions.integrationId, integrationId),
            eq(privateIntegrationPlanVersions.versionNumber, 1),
          ),
        ),
      /private integration plan versions are immutable/u,
    );
    const audits = await database()
      .db.select()
      .from(auditEvents)
      .where(eq(auditEvents.entityId, integrationId));
    expect(audits).toHaveLength(5);
    expect(JSON.stringify(audits)).not.toMatch(
      /client_secret|relaycrm\.invalid/u,
    );
    for (let index = 0; index < 49; index += 1) {
      const suffix = String(index).padStart(2, '0');
      await expect(
        repository.createPlan({
          workspaceId: workspace,
          projectId: project,
          actorUserId,
          auditEventId: entityId<'audit-event'>(
            `private_integration_capacity_${suffix}_audit`,
          ),
          correlationId: correlationId(
            `private-integration-capacity-${suffix}`,
          ),
          occurredAt: isoTimestamp(`2026-08-30T18:00:${suffix}.000Z`),
          integrationId: entityId<'private-integration-plan'>(
            `private_integration_capacity_${suffix}`,
          ),
          expectedProjectVersion: privateProject.version,
          plan: { ...plan, name: `Synthetic capacity contract ${suffix}` },
        }),
      ).resolves.toEqual({ ok: true });
    }
    const capacityWorkspace = await repository.load(workspace, project);
    expect(capacityWorkspace?.integrations).toHaveLength(50);
    expect(capacityWorkspace?.integrations).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: integrationId })]),
    );
    const integrationExportRepository =
      new PostgresPrivateImportExportRepository(database().db);
    const integrationExportSource =
      await integrationExportRepository.loadExportSource(
        workspace,
        project,
        'integration-evidence',
      );
    expect(integrationExportSource?.rows).toHaveLength(500);
    expect(integrationExportSource?.columns).not.toContain('name');
    expect(JSON.stringify(integrationExportSource?.rows)).not.toMatch(
      /Fictional RelayCRM|Synthetic capacity contract/u,
    );
    if (integrationExportSource === null)
      throw new Error('Expected exact integration export evidence.');
    const integrationExportAt = isoTimestamp('2026-08-30T19:00:00.000Z');
    const integrationExportId = entityId<'interim-export'>(
      'private_integration_allowlisted_export',
    );
    await expect(
      integrationExportRepository.reserveExport({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_allowlisted_export_reserve_audit',
        ),
        correlationId: correlationId(
          'private-integration-allowlisted-export-reserve',
        ),
        occurredAt: integrationExportAt,
        exportId: integrationExportId,
        kind: 'integration-evidence',
        expectedProjectVersion: integrationExportSource.projectVersion,
        storageKey: `exp_${'d'.repeat(32)}`,
        safeFilename: safeInterimExportFilename(
          'integration-evidence',
          new Date(integrationExportAt),
        ),
        downloadReference: `dl_${'d'.repeat(43)}`,
        recordCount: integrationExportSource.rows.length,
        byteCount: 512,
        artifactChecksum: `sha256:${'d'.repeat(64)}`,
        sourceSnapshot: integrationExportSource.sourceSnapshot,
        sourceDigest: integrationExportSource.sourceDigest,
        generatedAt: integrationExportAt,
        expiresAt: isoTimestamp('2026-08-30T19:15:00.000Z'),
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      integrationExportRepository.finalizeExport({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_allowlisted_export_finalize_audit',
        ),
        correlationId: correlationId(
          'private-integration-allowlisted-export-finalize',
        ),
        occurredAt: integrationExportAt,
        exportId: integrationExportId,
        expectedVersion: 1,
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      repository.createPlan({
        workspaceId: workspace,
        projectId: project,
        actorUserId,
        auditEventId: entityId<'audit-event'>(
          'private_integration_capacity_rejected_audit',
        ),
        correlationId: correlationId('private-integration-capacity-rejected'),
        occurredAt: isoTimestamp('2026-08-30T18:01:00.000Z'),
        integrationId: entityId<'private-integration-plan'>(
          'private_integration_capacity_rejected',
        ),
        expectedProjectVersion: privateProject.version,
        plan: { ...plan, name: 'Synthetic rejected capacity contract' },
      }),
    ).resolves.toEqual({ ok: false, reason: 'plan-limit' });
    await expectRejectionCause(
      database()
        .db.insert(privateIntegrationPlans)
        .values({
          id: 'private_integration_capacity_direct_bypass',
          workspaceId: workspace,
          projectId: project,
          ...plan,
          name: 'Synthetic direct capacity bypass',
          createdByUserId: actorUserId,
        }),
      /private integration project plan limit exceeded/u,
    );
  });

  it('drives the authenticated integration server actions through PostgreSQL and role policy', async () => {
    const actionWorkspace = workspaceId('workspace_integration_action_journey');
    const actionCustomer = entityId<'customer'>(
      'customer_integration_action_journey',
    );
    const actionProject = entityId<'implementation-project'>(
      'project_integration_action_journey',
    );
    const accessRepository = new PostgresWorkspaceAccessRepository(
      database().db,
    );
    const actionUser = await accessRepository.ensureApplicationUser({
      authSubject: 'fictional-integration-action-owner',
      displayName: 'Fictional Integration Action Owner',
      occurredAt: isoTimestamp('2026-08-30T19:00:00.000Z'),
      principalId: principalId('principal-integration-action-owner'),
    });
    await database().db.insert(workspaces).values({
      id: actionWorkspace,
      slug: 'fictional-integration-actions',
      name: 'Fictional Integration Action Workspace',
    });
    await database().db.insert(customers).values({
      id: actionCustomer,
      workspaceId: actionWorkspace,
      name: 'Fictional Integration Action Company',
      isFictional: true,
    });
    await database().db.insert(workspaceMemberships).values({
      id: 'membership_integration_action_owner',
      workspaceId: actionWorkspace,
      userId: actionUser.id,
      role: 'owner',
    });
    const actionTemplateContent = {
      workstreams: ['Integration readiness'],
      discoveryQuestions: ['Which fictional contract is under review?'],
      initialScope: {
        inScope: ['Deterministic mock evidence'],
        outOfScope: ['Live customer calls'],
        assumptions: ['Synthetic fixtures only'],
      },
    } as const;
    await database().db.insert(projectTemplates).values({
      id: 'template_integration_action_journey',
      workspaceId: actionWorkspace,
      slug: 'integration-action-journey',
      name: 'Fictional Integration Action Template',
      description: 'Supports the real integration action regression.',
      status: 'published',
      draftContent: actionTemplateContent,
      latestPublishedVersion: 1,
      createdByUserId: actionUser.id,
    });
    await database()
      .db.insert(projectTemplateVersions)
      .values({
        id: 'template_version_integration_action_journey',
        workspaceId: actionWorkspace,
        templateId: 'template_integration_action_journey',
        versionNumber: 1,
        name: 'Fictional Integration Action Template',
        description: 'Supports the real integration action regression.',
        content: actionTemplateContent,
        publishedAt: new Date('2026-08-30T19:00:00.000Z'),
        publishedByUserId: actionUser.id,
      });
    await database().db.insert(implementationProjects).values({
      id: actionProject,
      workspaceId: actionWorkspace,
      customerId: actionCustomer,
      slug: 'fictional-action-project',
      name: 'Fictional Action Project',
      objective: 'Exercise the actual server-action persistence journey.',
      sourceTemplateVersionId: 'template_version_integration_action_journey',
      createdByUserId: actionUser.id,
    });

    vi.doMock('next/cache', () => ({ revalidatePath: vi.fn() }));
    vi.doMock('@/adapters/workspaces/authorized-runtime', () => ({
      openAuthorizedWorkspace: async (
        slug: string,
        action: Parameters<typeof evaluateWorkspacePermission>[0]['action'],
      ) => {
        const membership = await accessRepository.findForUserBySlug(
          actionUser.id,
          slug,
        );
        const decision = evaluateWorkspacePermission({
          action,
          requestedWorkspaceId: actionWorkspace,
          membership:
            membership === null
              ? null
              : {
                  workspaceId: membership.id,
                  role: membership.role,
                  status: membership.status,
                },
        });
        if (!decision.allowed || membership === null)
          return { state: 'forbidden' as const };
        return {
          state: 'authenticated' as const,
          user: actionUser,
          workspace: membership,
          database: database().db,
          close: async () => undefined,
        };
      },
    }));
    const { runIntegrationChecksAction, saveIntegrationPlanAction } =
      await import('../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/integrations/actions');

    const planForm = (overrides: Readonly<Record<string, string>> = {}) => {
      const form = new FormData();
      for (const [key, value] of Object.entries({
        workspaceSlug: 'fictional-integration-actions',
        projectSlug: 'fictional-action-project',
        expectedProjectVersion: '1',
        name: 'Fictional action webhook',
        integrationType: 'outbound-webhook',
        critical: 'on',
        businessPurpose: 'Exercise deterministic fictional delivery evidence.',
        owner: 'Synthetic integration lead',
        dependency: 'Fictional event schema',
        environment: 'synthetic-staging',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: 'events:write',
        endpoint: 'https://relaycrm.invalid/v1/events',
        payloadSchema: JSON.stringify({
          type: 'object',
          required: ['syntheticId'],
          properties: { syntheticId: { type: 'string' } },
        }),
        retryCount: '1',
        timeoutMs: '5000',
        idempotencyMode: 'event-identifier',
        rateLimitPerMinute: '60',
        signatureContract: 'hmac-sha256',
        monitoringOwner: 'Synthetic reliability lead',
        rollbackPlan: 'Disable the fictional route and replay the fixture.',
        fixtureVersion: '1',
        ...overrides,
      }))
        form.set(key, value);
      return form;
    };

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-08-30T19:01:00.000Z'));
      await expect(
        saveIntegrationPlanAction({ status: 'idle' }, planForm()),
      ).resolves.toMatchObject({ status: 'success' });
      const [created] = await database()
        .db.select()
        .from(privateIntegrationPlans)
        .where(eq(privateIntegrationPlans.projectId, actionProject));
      if (created === undefined)
        throw new Error('Integration action did not create a plan.');
      const runForm = (version: number) => {
        const form = new FormData();
        form.set('workspaceSlug', 'fictional-integration-actions');
        form.set('projectSlug', 'fictional-action-project');
        form.set('integrationId', created.id);
        form.set('expectedVersion', String(version));
        return form;
      };

      vi.setSystemTime(new Date('2026-08-30T19:02:00.000Z'));
      await expect(
        runIntegrationChecksAction({ status: 'idle' }, runForm(1)),
      ).resolves.toMatchObject({ status: 'success' });
      const repository = new PostgresPrivateIntegrationReadinessRepository(
        database().db,
      );
      const readyV1 = await repository.load(actionWorkspace, actionProject);
      expect(readyV1?.integrations[0]?.readiness.status).toBe('ready');

      vi.setSystemTime(new Date('2026-08-30T19:03:00.000Z'));
      await expect(
        saveIntegrationPlanAction(
          { status: 'idle' },
          planForm({
            integrationId: created.id,
            expectedVersion: '1',
            monitoringOwner: 'Synthetic readiness owner',
          }),
        ),
      ).resolves.toMatchObject({ status: 'success' });
      const staleV2 = await repository.load(actionWorkspace, actionProject);
      expect(staleV2?.integrations[0]?.readiness).toMatchObject({
        status: 'blocked',
      });
      expect(staleV2?.integrations[0]?.readiness.stale).toHaveLength(10);
      expect(staleV2?.integrations[0]?.runs).toHaveLength(10);

      vi.setSystemTime(new Date('2026-08-30T19:04:00.000Z'));
      await expect(
        runIntegrationChecksAction({ status: 'idle' }, runForm(2)),
      ).resolves.toMatchObject({ status: 'success' });
      const readyV2 = await repository.load(actionWorkspace, actionProject);
      expect(readyV2?.integrations[0]?.readiness.status).toBe('ready');
      expect(readyV2?.integrations[0]?.runs).toHaveLength(20);

      const actionAudits = await database()
        .db.select()
        .from(auditEvents)
        .where(eq(auditEvents.entityId, created.id));
      expect(actionAudits).toHaveLength(4);
      expect(JSON.stringify(actionAudits)).not.toMatch(
        /relaycrm\.invalid|events:write/u,
      );

      await database()
        .db.update(workspaceMemberships)
        .set({ role: 'viewer' satisfies WorkspaceRole })
        .where(
          eq(workspaceMemberships.id, 'membership_integration_action_owner'),
        );
      vi.setSystemTime(new Date('2026-08-30T19:05:00.000Z'));
      await expect(
        runIntegrationChecksAction({ status: 'idle' }, runForm(2)),
      ).resolves.toEqual({
        status: 'error',
        message: 'Mock execution is unavailable.',
      });
      await expect(
        database()
          .db.select()
          .from(auditEvents)
          .where(eq(auditEvents.entityId, created.id)),
      ).resolves.toHaveLength(4);
    } finally {
      vi.useRealTimers();
      vi.doUnmock('@/adapters/workspaces/authorized-runtime');
      vi.doUnmock('next/cache');
    }
  }, 60_000);

  it('fails every schema and mapping mutation closed for canonical public projects', async () => {
    const [owner] = await database()
      .db.select()
      .from(users)
      .where(eq(users.authSubject, 'fictional-auth-subject-owner'));
    const [canonicalProject] = await database()
      .db.select()
      .from(implementationProjects)
      .where(eq(implementationProjects.id, JUNIPER_PROJECT_ID));
    const canonicalSchema = juniperDataMigrationSeed.targetObjects[0];
    const canonicalMapping = juniperMappingSeed.mappingSets[0];
    const canonicalUpload = juniperDataMigrationSeed.files[0];
    if (
      !owner ||
      !canonicalProject ||
      !canonicalSchema ||
      !canonicalMapping ||
      !canonicalUpload
    )
      throw new Error('Missing canonical mapping guard fixtures.');
    const repository = new PostgresPrivateMappingRepository(database().db);
    const base = {
      workspaceId: workspaceId(JUNIPER_WORKSPACE_ID),
      projectId: entityId<'implementation-project'>(JUNIPER_PROJECT_ID),
      actorUserId: entityId<'user'>(owner.id),
      occurredAt: isoTimestamp('2026-08-25T16:00:00.000Z'),
    } as const;
    const results = await Promise.all([
      repository.createSchemaDraft({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_schema_create_guard'),
        correlationId: correlationId('canonical-schema-create-guard'),
        schemaId: entityId<'target-object'>('canonical_schema_create_attempt'),
        key: 'organisation',
        name: 'Blocked canonical schema',
        expectedProjectVersion: canonicalProject.version,
      }),
      repository.saveSchemaDraft({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_schema_save_guard'),
        correlationId: correlationId('canonical-schema-save-guard'),
        schemaId: entityId<'target-object'>(canonicalSchema.id),
        expectedVersion: 1,
        name: canonicalSchema.name,
        fields: [],
      }),
      repository.publishSchema({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_schema_publish_guard'),
        correlationId: correlationId('canonical-schema-publish-guard'),
        schemaId: entityId<'target-object'>(canonicalSchema.id),
        expectedVersion: 1,
      }),
      repository.cloneSchema({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_schema_clone_guard'),
        correlationId: correlationId('canonical-schema-clone-guard'),
        sourceSchemaId: entityId<'target-object'>(canonicalSchema.id),
        schemaId: entityId<'target-object'>('canonical_schema_clone_attempt'),
      }),
      repository.createMappingDraft({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_mapping_create_guard'),
        correlationId: correlationId('canonical-mapping-create-guard'),
        mappingSetId: entityId<'mapping-set'>(
          'canonical_mapping_create_attempt',
        ),
        name: 'Blocked canonical mapping',
        targetObjectId: entityId<'target-object'>(canonicalSchema.id),
        dataUploadId: entityId<'data-upload'>(canonicalUpload.uploadId),
      }),
      repository.saveMappingRule({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_mapping_save_guard'),
        correlationId: correlationId('canonical-mapping-save-guard'),
        mappingSetId: entityId<'mapping-set'>(canonicalMapping.id),
        mappingRuleId: entityId<'mapping-rule'>('canonical_rule_attempt'),
        expectedVersion: 1,
        targetFieldKey: 'name',
        kind: 'trim',
        configuration: { source: 'company_name' },
      }),
      repository.removeMappingRule({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_mapping_remove_guard'),
        correlationId: correlationId('canonical-mapping-remove-guard'),
        mappingSetId: entityId<'mapping-set'>(canonicalMapping.id),
        expectedVersion: 1,
        targetFieldKey: 'name',
      }),
      repository.publishMapping({
        ...base,
        auditEventId: entityId<'audit-event'>(
          'canonical_mapping_publish_guard',
        ),
        correlationId: correlationId('canonical-mapping-publish-guard'),
        mappingSetId: entityId<'mapping-set'>(canonicalMapping.id),
        expectedVersion: 1,
        sourceFields: ['company_name'],
      }),
      repository.cloneMapping({
        ...base,
        auditEventId: entityId<'audit-event'>('canonical_mapping_clone_guard'),
        correlationId: correlationId('canonical-mapping-clone-guard'),
        sourceMappingSetId: entityId<'mapping-set'>(canonicalMapping.id),
        mappingSetId: entityId<'mapping-set'>(
          'canonical_mapping_clone_attempt',
        ),
      }),
    ]);
    expect(results).toEqual(
      Array.from({ length: 9 }, () => ({
        ok: false,
        reason: 'canonical-project',
      })),
    );
  });
});
