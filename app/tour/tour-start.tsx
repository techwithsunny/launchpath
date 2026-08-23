'use client';

import { useRouter } from 'next/navigation';

import {
  GUIDED_TOUR_STORAGE_KEY,
  guidedTourStepAt,
  startGuidedTour,
} from '../../domain/guided-tour';

export function TourStart() {
  const router = useRouter();
  return (
    <button
      className="button button--primary"
      onClick={() => {
        localStorage.setItem(
          GUIDED_TOUR_STORAGE_KEY,
          JSON.stringify(startGuidedTour()),
        );
        window.dispatchEvent(new Event('launchpath:tour'));
        router.push(guidedTourStepAt(0).href);
      }}
      type="button"
    >
      Start the five-minute route
    </button>
  );
}
