import { notFound } from 'next/navigation';

import { loadHandover } from '@/db/assurance/handover';

import { readProject } from '../../assurance/open-records';

export const handoverLimits =
  'All data is fictional. Integration results come from mock checks, so this is not proof that a live system works.';

export async function readHandover(
  address: Readonly<{
    workspaceSlug: string;
    projectSlug: string;
    version: string;
  }>,
) {
  if (!/^[1-9]\d{0,3}$/.test(address.version)) notFound();
  const number = Number(address.version);
  return readProject(address, `handover/${number}`, (database, scope) =>
    loadHandover(database, scope, number),
  );
}
