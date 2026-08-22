import { createDatabaseClient, readDatabaseUrl } from './client';
import { seedJuniperDiscovery } from './seeds/juniper-discovery';
import { seedJuniperMetrics } from './seeds/juniper-metrics';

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
} finally {
  await client.close();
}
