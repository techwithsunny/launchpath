import { createDatabaseClient, readDatabaseUrl } from '../../db/client';
import { deleteOldNotices } from '../../db/workspaces/notices';
import { deleteOldEvents, withDeadline } from './telemetry';

const DELETE_TIMEOUT_MS = 20_000;

/** Removes notices after 90 days and error reports after 30. */
export async function deleteExpiredRecords(now: Date): Promise<void> {
  const client = createDatabaseClient(readDatabaseUrl());
  try {
    await withDeadline(client.db, DELETE_TIMEOUT_MS, async (transaction) => {
      await deleteOldNotices(transaction, now);
      await deleteOldEvents(transaction, now);
    });
  } finally {
    await client.close();
  }
}
