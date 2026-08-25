'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';

import { Icon } from '@/components/ui/icon';

const projectItems = [
  ['overview', 'Overview', '000'],
  ['discovery', 'Discovery', '100'],
  ['scope-decisions', 'Scope & decisions', '200'],
  ['data-migration', 'Data migration', '300'],
  ['integrations', 'Integrations', '340'],
  ['uat', 'UAT', '400'],
  ['go-live', 'Go-live', '500'],
  ['training-adoption', 'Training & adoption', '520'],
  ['plan', 'Plan', '600'],
  ['activity', 'Activity', '900'],
] as const;

export type ProjectNavigationItem = (typeof projectItems)[number][0];

export function ProjectNavigation({
  basePath,
  current = 'overview',
  availableItems = ['overview'],
}: Readonly<{
  basePath: string;
  current?: ProjectNavigationItem;
  availableItems?: readonly ProjectNavigationItem[];
}>) {
  const [open, setOpen] = useState(false);
  const navigationId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const available = new Set(availableItems);
  const currentLabel =
    projectItems.find(([slug]) => slug === current)?.[1] ?? 'Project';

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
      {projectItems.map(([slug, label, cue]) => {
        const unavailable = !available.has(slug);
        return unavailable ? (
          <span
            aria-disabled="true"
            className="project-nav__planned"
            key={slug}
          >
            <span>
              <small>Cue {cue}</small>
              {label}
            </span>
            <small>Planned</small>
          </span>
        ) : (
          <Link
            aria-current={current === slug ? 'page' : undefined}
            href={slug === 'overview' ? basePath : `${basePath}/${slug}`}
            key={slug}
            onClick={closeNavigation}
          >
            <span>
              <small>Cue {cue}</small>
              {label}
            </span>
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
          {currentLabel}
        </span>
        <Icon className="project-nav-trigger__icon" name="menu" />
      </button>

      <aside className="project-nav" aria-label="Project navigation">
        <div className="project-nav__label">Implementation cues</div>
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
            <strong>Implementation cues</strong>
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
