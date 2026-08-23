import { createDatabaseClient, readDatabaseUrl } from './client';
import { seedJuniperDiscovery } from './seeds/juniper-discovery';
import { seedJuniperDefects } from './seeds/juniper-defects';
import { seedJuniperConfigurationDecisions } from './seeds/juniper-configuration-decisions';
import { seedJuniperDataMigration } from './seeds/juniper-data-migration';
import { seedJuniperMetrics } from './seeds/juniper-metrics';
import { seedJuniperIntegrations } from './seeds/juniper-integrations';
import { seedJuniperGoLiveHandover } from './seeds/juniper-go-live-handover';
import { seedJuniperMappings } from './seeds/juniper-mappings';
import { seedJuniperPlan } from './seeds/juniper-plan';
import { seedJuniperProcessMap } from './seeds/juniper-process-map';
import { seedJuniperReconciliation } from './seeds/juniper-reconciliation';
import { seedJuniperReadiness } from './seeds/juniper-readiness';
import { seedJuniperScope } from './seeds/juniper-scope';
import { seedJuniperSignOff } from './seeds/juniper-sign-off';
import { seedJuniperTrainingAdoption } from './seeds/juniper-training-adoption';
import { seedJuniperValidation } from './seeds/juniper-validation';
import { seedJuniperUat } from './seeds/juniper-uat';
import { seedNorthstarFreight } from './seeds/northstar-freight';
import { seedEvidenceCorpus } from './seeds/evidence-corpus';

const client = createDatabaseClient(readDatabaseUrl());

try {
  const result = await seedJuniperMetrics(client.db);
  console.log(
    `Juniper Metrics seed ${result.status} at version ${result.version}.`,
  );
  const discoveryResult = await seedJuniperDiscovery(client.db);
  console.log(
    `Juniper discovery seed ${discoveryResult.status} at version ${discoveryResult.version}.`,
  );
  const processResult = await seedJuniperProcessMap(client.db);
  console.log(
    `Juniper process seed ${processResult.status} at version ${processResult.version}.`,
  );
  const scopeResult = await seedJuniperScope(client.db);
  console.log(
    `Juniper scope seed ${scopeResult.status} at version ${scopeResult.version}.`,
  );
  const decisionsResult = await seedJuniperConfigurationDecisions(client.db);
  console.log(
    `Juniper decision seed ${decisionsResult.status} at version ${decisionsResult.version}.`,
  );
  const dataResult = await seedJuniperDataMigration(client.db);
  console.log(
    `Juniper data seed ${dataResult.status} at version ${dataResult.version}.`,
  );
  const mappingResult = await seedJuniperMappings(client.db);
  console.log(
    `Juniper mapping seed ${mappingResult.status} at version ${mappingResult.version}.`,
  );
  const validationResult = await seedJuniperValidation(client.db);
  console.log(
    `Juniper validation seed ${validationResult.status} at version ${validationResult.version}.`,
  );
  const reconciliationResult = await seedJuniperReconciliation(client.db);
  console.log(
    `Juniper reconciliation seed ${reconciliationResult.status} at version ${reconciliationResult.version}.`,
  );
  const integrationResult = await seedJuniperIntegrations(client.db);
  console.log(
    `Juniper integration seed ${integrationResult.status} at version ${integrationResult.version}.`,
  );
  const uatResult = await seedJuniperUat(client.db);
  console.log(
    `Juniper UAT seed ${uatResult.status} at version ${uatResult.version}.`,
  );
  const defectResult = await seedJuniperDefects(client.db);
  console.log(
    `Juniper defect seed ${defectResult.status} at version ${defectResult.version}.`,
  );
  const signOffResult = await seedJuniperSignOff(client.db);
  console.log(
    `Juniper sign-off seed ${signOffResult.status} at version ${signOffResult.version}.`,
  );
  const readinessResult = await seedJuniperReadiness(client.db);
  console.log(
    `Juniper readiness seed ${readinessResult.status} at version ${readinessResult.version}.`,
  );
  const planResult = await seedJuniperPlan(client.db);
  console.log(
    `Juniper plan seed ${planResult.status} at version ${planResult.version}.`,
  );
  const trainingAdoptionResult = await seedJuniperTrainingAdoption(client.db);
  console.log(
    `Juniper training/adoption seed ${trainingAdoptionResult.status} at version ${trainingAdoptionResult.version}.`,
  );
  const goLiveResult = await seedJuniperGoLiveHandover(client.db);
  console.log(
    `Juniper go-live seed ${goLiveResult.status} at version ${goLiveResult.version}.`,
  );
  const northstarResult = await seedNorthstarFreight(client.db);
  console.log(
    `Northstar Freight seed ${northstarResult.status} at version ${northstarResult.version}.`,
  );
  const corpusResult = await seedEvidenceCorpus(client.db);
  console.log(
    `Evidence corpus seed ${corpusResult.status} at version ${corpusResult.version}.`,
  );
} finally {
  await client.close();
}
