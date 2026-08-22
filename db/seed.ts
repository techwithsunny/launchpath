import { createDatabaseClient, readDatabaseUrl } from './client';
import { seedJuniperMetrics } from './seeds/juniper-metrics';

const client = createDatabaseClient(readDatabaseUrl());

try {
  const result = await seedJuniperMetrics(client.db);
  console.log(
    `Juniper Metrics seed ${result.status} at version ${result.version}.`,
  );
} finally {
  await client.close();
}
