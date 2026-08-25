import Link from 'next/link';

import { PromptBookPreview } from '@/components/home/prompt-book-preview';
import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { Icon } from '@/components/ui/icon';

const reviewerCues = [
  {
    cue: '100',
    title: 'Start with the source',
    body: 'Read the fictional customer answer, then follow it into a confirmed requirement with an owner and acceptance evidence.',
    href: '/projects/juniper-metrics/discovery',
    link: 'Open discovery',
  },
  {
    cue: '200',
    title: 'Watch the choice become scope',
    body: 'Compare the available options, the selected path, the published baseline, and the append-only approval history.',
    href: '/projects/juniper-metrics/scope-decisions',
    link: 'Open scope and decisions',
  },
  {
    cue: '300–400',
    title: 'Demand delivery evidence',
    body: 'Inspect validation issues, integration checks, requirement coverage, defects, and the retest that changes an outcome.',
    href: '/projects/juniper-metrics/data-migration/validation',
    link: 'Open delivery evidence',
  },
  {
    cue: '500',
    title: 'Read the decision, not a dashboard',
    body: 'See the versioned readiness policy, every weighted dimension, the active gates, and the final handover record.',
    href: '/projects/juniper-metrics/go-live',
    link: 'Open go-live readiness',
  },
] as const;

export default function Home() {
  return (
    <div className="site-frame site-frame--prompt-book">
      <GlobalHeader current="product" />
      <main id="main-content">
        <section className="prompt-hero" aria-labelledby="page-title">
          <div className="prompt-hero__copy">
            <h1 id="page-title">Go-live should never be improvised.</h1>
            <p>
              LaunchPath connects requirements, decisions, delivery evidence,
              retests, approvals, and deterministic readiness in one reviewable
              implementation story.
            </p>
            <div className="prompt-hero__actions">
              <Link className="button button--primary" href="/tour">
                Run the five-minute review
                <Icon className="link-mark" name="arrow-right" />
              </Link>
              <Link
                className="button button--secondary"
                href="/projects/juniper-metrics"
              >
                Open the Juniper rollout
              </Link>
            </div>
            <p className="prompt-hero__safety">
              Two complete fictional projects. No account, customer data, live
              integration, or model decision required.
            </p>
          </div>
          <PromptBookPreview />
        </section>

        <section
          className="reviewer-route"
          aria-labelledby="reviewer-route-title"
        >
          <header>
            <h2 id="reviewer-route-title">
              Five cues. One defensible decision.
            </h2>
            <p>
              The fastest portfolio route follows one requirement from its
              source to go-live clearance. Each stop opens the working product,
              not a concept render.
            </p>
          </header>
          <ol>
            {reviewerCues.map((cue) => (
              <li key={cue.cue}>
                <span className="reviewer-route__cue">Cue {cue.cue}</span>
                <div>
                  <h3>{cue.title}</h3>
                  <p>{cue.body}</p>
                  <Link className="link-with-mark" href={cue.href}>
                    {cue.link}
                    <Icon className="link-mark" name="arrow-right" />
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="prompt-safety"
          id="data-safety"
          aria-labelledby="safety-title"
        >
          <div>
            <h2 id="safety-title">The public copy has hard stops.</h2>
            <p>
              LaunchPath uses visibly fictional, synthetic records. Canonical
              seeds cannot be edited, provider calls are simulated, and
              rules—not AI—own every readiness transition.
            </p>
          </div>
          <dl>
            <div>
              <dt>Canonical seeds</dt>
              <dd>Read-only</dd>
            </div>
            <div>
              <dt>External systems</dt>
              <dd>Never called</dd>
            </div>
            <div>
              <dt>Readiness</dt>
              <dd>Versioned policy</dd>
            </div>
          </dl>
        </section>

        <section className="build-call" aria-labelledby="build-title">
          <div>
            <h2 id="build-title">
              The implementation is part of the case study.
            </h2>
            <p>
              The live build includes strict domain policies, workspace-scoped
              PostgreSQL repositories, audited transactions, disposable
              sandboxes, release operations, and an approved evidence corpus for
              the planned read-only copilot.
            </p>
          </div>
          <div className="build-call__actions">
            <Link className="button button--primary" href="/about">
              Inspect the build notes
              <Icon className="link-mark" name="arrow-right" />
            </Link>
            <a
              className="text-link"
              href="https://github.com/techwithsunny/launchpath"
            >
              Read the source on GitHub
              <Icon className="link-mark" name="arrow-up-right" />
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
