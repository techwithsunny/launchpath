import { notFound } from 'next/navigation';

import { RoomStatus } from '@/components/assurance/action-form';
import { isRoom, rooms } from '@/components/assurance/rooms';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import type { AssuranceRecords } from '@/db/assurance/records';
import saved from '@/fixtures/assurance-records.json';

export const dynamic = 'force-dynamic';

const records = JSON.parse(JSON.stringify(saved), (key, value: unknown) =>
  key.endsWith('At') && typeof value === 'string' ? new Date(value) : value,
) as AssuranceRecords;

/** Renders the real rooms from one saved fictional project, without a database. */
export default async function AssuranceRoomTestSupportPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ room: string }>;
  searchParams: Promise<{ role?: string; knownIssue?: string }>;
}>) {
  if (process.env.LAUNCHPATH_E2E_FIXTURES !== 'enabled') notFound();
  const { room } = await params;
  if (!isRoom(room)) notFound();
  const { role, knownIssue } = await searchParams;
  const editor = role !== 'viewer';
  const { heading, intro, Room } = rooms[room];
  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope private-assurance" id="main-content">
        <header className="private-workflow-header">
          <h1>{heading}</h1>
          <p>{intro}</p>
        </header>
        <RoomStatus>
          <Room
            canApprove={editor}
            canEdit={editor}
            now={new Date('2026-12-26T09:00:00.000Z')}
            place={{ workspaceSlug: 'fictional', projectSlug: 'fictional' }}
            records={
              knownIssue
                ? {
                    ...records,
                    defects: records.defects.map((defect) => ({
                      ...defect,
                      state: 'accepted-known-issue' as const,
                    })),
                  }
                : records
            }
            userId={editor ? records.members[0]!.userId : 'someone-else'}
          />
        </RoomStatus>
      </main>
      <SiteFooter />
    </div>
  );
}
