import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { RoomStatus } from '@/components/assurance/action-form';
import { isRoom, rooms } from '@/components/assurance/rooms';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';

import { readRecords } from '../open-records';

export const dynamic = 'force-dynamic';

type Props = Readonly<{
  params: Promise<{ workspaceSlug: string; projectSlug: string; room: string }>;
}>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { room } = await params;
  return {
    title: isRoom(room) ? rooms[room].title : 'Not found',
    robots: { index: false, follow: false },
  };
}

export default async function AssuranceRoomPage({ params }: Props) {
  const { room, ...place } = await params;
  if (!isRoom(room)) notFound();
  const { value: records, ...access } = await readRecords(
    place,
    `assurance/${room}`,
  );
  const { heading, intro, Room } = rooms[room];
  const base = `/workspaces/${place.workspaceSlug}/projects/${place.projectSlug}`;

  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope private-assurance" id="main-content">
        <header className="private-workflow-header">
          <Link href={base}>← {records.project.name}</Link>
          <h1>{heading}</h1>
          <p>{intro}</p>
        </header>
        <nav aria-label="Project rooms" className="assurance-rooms">
          {Object.entries(rooms).map(([id, item]) => (
            <Link
              aria-current={id === room ? 'page' : undefined}
              href={`${base}/assurance/${id}`}
              key={id}
            >
              {item.title}
            </Link>
          ))}
        </nav>
        <RoomStatus>
          <Room
            canApprove={access.canApprove}
            canEdit={access.canEdit}
            now={new Date()}
            place={place}
            records={records}
            userId={access.userId}
          />
        </RoomStatus>
      </main>
      <SiteFooter />
    </div>
  );
}
