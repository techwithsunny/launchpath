import type { Metadata } from 'next';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { guidedTourSteps } from '@/domain/guided-tour';

import { TourStart } from './tour-start';

export const metadata: Metadata = {
  title: 'Guided implementation tour',
  description: 'A five-minute route through LaunchPath evidence and blockers.',
};

export default function TourPage() {
  return (
    <div className="site-frame">
      <GlobalHeader />
      <main className="tour-page" id="main-content">
        <header>
          <p className="eyebrow">Optional guided route</p>
          <h1>Five minutes. One chain of evidence.</h1>
          <p>
            This route explains why LaunchPath separates summary, proof, and
            deterministic release policy. It never changes project data, traps
            focus, or blocks normal navigation.
          </p>
          <TourStart />
        </header>
        <ol className="tour-itinerary">
          {guidedTourSteps.map((step, index) => (
            <li key={step.id}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <div>
                <h2>{step.title}</h2>
                <p>{step.explanation}</p>
              </div>
              <small>{step.durationMinutes} minute</small>
            </li>
          ))}
        </ol>
        <p className="fictional-notice">
          Every organisation, person, date, record, and outcome in the route is
          fictional and synthetic.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
