'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';

import { Icon } from '@/components/ui/icon';

const projectItems = [
  ['overview', 'Overview'],
  ['discovery', 'Discovery'],
  ['scope-decisions', 'Scope & decisions'],
  ['data-migration', 'Data migration'],
  ['integrations', 'Integrations'],
  ['uat', 'UAT'],
  ['go-live', 'Go-live'],
  ['training-adoption', 'Training & adoption'],
  ['plan', 'Plan'],
  ['activity', 'Activity'],
] as const;

export function ProjectNavigation({
  basePath,
  current = 'overview',
  planned = false,
}: Readonly<{
  basePath: string;
  current?: (typeof projectItems)[number][0];
  planned?: boolean;
}>) {
  const [open, setOpen] = useState(false);
  const navigationId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  function openNavigation() {
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function closeNavigation() {
    setOpen(false);
    dialogRef.current?.close();
  }

  const links = (
    <>
      {projectItems.map(([slug, label]) => {
        const unavailable = planned && slug !== 'overview';
        return unavailable ? (
          <span
            aria-disabled="true"
            className="project-nav__planned"
            key={slug}
          >
            <span>{label}</span>
            <small>Planned</small>
          </span>
        ) : (
          <Link
            aria-current={current === slug ? 'page' : undefined}
            href={slug === 'overview' ? basePath : `${basePath}/${slug}`}
            key={slug}
            onClick={closeNavigation}
          >
            {label}
          </Link>
        );
      })}
    </>
  );

  return (
    <>
      <button
        aria-controls={navigationId}
        aria-expanded={open}
        className="project-nav-trigger"
        onClick={openNavigation}
        type="button"
      >
        <span>
          <small>Project menu</small>
          Overview
        </span>
        <Icon className="project-nav-trigger__icon" name="menu" />
      </button>

      <aside className="project-nav" aria-label="Project navigation">
        <div className="project-nav__label">Project workspace</div>
        <nav>{links}</nav>
      </aside>

      <dialog
        aria-label="Project navigation"
        className="project-nav-drawer"
        id={navigationId}
        onClose={() => setOpen(false)}
        ref={dialogRef}
      >
        <div className="project-nav-drawer__panel">
          <div className="project-nav-drawer__header">
            <strong>Project workspace</strong>
            <button
              aria-label="Close project navigation"
              className="icon-button"
              onClick={closeNavigation}
              type="button"
            >
              <Icon className="icon-button__icon" name="close" />
            </button>
          </div>
          <nav>{links}</nav>
        </div>
      </dialog>
    </>
  );
}
