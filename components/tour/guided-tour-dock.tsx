'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import {
  GUIDED_TOUR_STORAGE_KEY,
  guidedTourStepAt,
  guidedTourSteps,
  moveGuidedTour,
  parseGuidedTourProgress,
  type GuidedTourProgress,
} from '../../domain/guided-tour';

function store(progress: GuidedTourProgress) {
  localStorage.setItem(GUIDED_TOUR_STORAGE_KEY, JSON.stringify(progress));
}

export function GuidedTourDock() {
  const pathname = usePathname();
  const router = useRouter();
  const [progress, setProgress] = useState<GuidedTourProgress | null>(null);

  useEffect(() => {
    const sync = () =>
      setProgress(
        parseGuidedTourProgress(localStorage.getItem(GUIDED_TOUR_STORAGE_KEY)),
      );
    sync();
    window.addEventListener('launchpath:tour', sync);
    return () => window.removeEventListener('launchpath:tour', sync);
  }, []);

  useEffect(() => {
    if (progress?.status !== 'active') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const paused = { ...progress, status: 'paused' as const };
        store(paused);
        setProgress(paused);
      }
      if (event.altKey && event.key === 'ArrowRight') {
        event.preventDefault();
        navigate('next');
      }
      if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault();
        navigate('previous');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function navigate(direction: 'previous' | 'next') {
    if (progress === null) return;
    const moved = moveGuidedTour(progress, direction);
    store(moved);
    setProgress(moved);
    if (moved.status === 'active')
      router.push(guidedTourStepAt(moved.stepIndex).href);
  }

  if (progress === null || progress.status === 'completed') return null;
  if (progress.status === 'paused')
    return (
      <button
        className="tour-resume"
        onClick={() => {
          const active = { ...progress, status: 'active' as const };
          store(active);
          setProgress(active);
          router.push(guidedTourStepAt(active.stepIndex).href);
        }}
        type="button"
      >
        Resume guided tour
      </button>
    );

  const step = guidedTourStepAt(progress.stepIndex);
  const onExpectedPage = pathname === step.href;
  return (
    <aside className="tour-dock" aria-label="Guided implementation tour">
      <div className="tour-dock__progress">
        <span>Guided route · 5 minutes</span>
        <strong>
          {progress.stepIndex + 1} / {guidedTourSteps.length}
        </strong>
      </div>
      <div className="tour-dock__body">
        <p className="eyebrow">{step.title}</p>
        <p>{step.explanation}</p>
      </div>
      <div className="tour-dock__actions">
        <button
          disabled={progress.stepIndex === 0}
          onClick={() => navigate('previous')}
          type="button"
        >
          Previous
        </button>
        <button
          onClick={() => {
            const paused = { ...progress, status: 'paused' as const };
            store(paused);
            setProgress(paused);
          }}
          type="button"
        >
          Skip for now
        </button>
        {onExpectedPage ? (
          <button
            className="tour-next"
            onClick={() => navigate('next')}
            type="button"
          >
            {progress.stepIndex === guidedTourSteps.length - 1
              ? 'Finish tour'
              : 'Next evidence'}
          </button>
        ) : (
          <button
            className="tour-next"
            onClick={() => router.push(step.href)}
            type="button"
          >
            Open this step
          </button>
        )}
      </div>
      <small>
        Keyboard: Alt + ←/→ · Esc pauses. Focus remains in the page.
      </small>
    </aside>
  );
}
