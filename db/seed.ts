import { createDatabaseClient, readDatabaseUrl } from './client';
import { seedJuniperDiscovery } from './seeds/juniper-discovery';
import { seedJuniperMetrics } from './seeds/juniper-metrics';
import { seedJuniperProcessMap } from './seeds/juniper-process-map';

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
} finally {
  await client.close();
}
