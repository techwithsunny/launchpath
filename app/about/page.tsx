import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { StatusBadge } from '@/components/ui/status-badge';

export const metadata: Metadata = {
  title: 'About this build',
  description:
    'LaunchPath architecture, trade-offs, verification, privacy, limitations, roadmap, repository, and deployment record.',
};

const repositoryUrl = 'https://github.com/techwithsunny/launchpath';
const deploymentCommit =
  process.env.NEXT_PUBLIC_DEPLOYMENT_COMMIT ??
  process.env.VERCEL_GIT_COMMIT_SHA ??
  process.env.GITHUB_SHA;

const architecture = [
  {
    layer: 'app + components',
    purpose: 'Validate runtime input, compose routes, and render the evidence.',
  },
  {
    layer: 'modules',
    purpose: 'Own use cases and repository or storage ports.',
  },
  {
    layer: 'domain',
    purpose:
      'Calculate deterministic policy without framework or provider types.',
  },
  {
    layer: 'db + adapters',
    purpose: 'Enforce scoped persistence and isolate runtime providers.',
  },
] as const;

const tradeoffs = [
  {
    decision: 'Determinism before AI',
    consequence:
      'Readiness and transitions are explainable and testable; a future copilot must remain read-only and evidence-citing.',
  },
  {
    decision: 'Bounded summaries before giant fixtures',
    consequence:
      'Northstar proves a 47,000-row scenario without committing personal data or an unreviewable synthetic dump.',
  },
  {
    decision: 'Disposable copy before public editing',
    consequence:
      'Reviewers can change selected outcomes, while canonical seeds remain database-protected and the copy expires.',
  },
] as const;

const verification = [
  'Formatting and zero-warning lint',
  'Pinned dependency licence policy',
  'Type generation and TypeScript',
  'Deterministic unit and PostgreSQL isolation tests',
  'Production Next.js build',
  'Desktop, mobile, keyboard, and reduced-motion browser QA',
] as const;

export default function AboutPage() {
  const commitLabel = deploymentCommit?.slice(0, 12) ?? 'Local workspace build';
  return (
    <div className="site-frame">
      <GlobalHeader current="about" />
      <main className="case-study" id="main-content">
        <header className="case-study-hero">
          <div>
            <StatusBadge tone="ready">M1–M7 release candidate</StatusBadge>
            <h1>A control tower that refuses to guess.</h1>
          </div>
          <div className="case-study-hero__summary">
            <p>
              LaunchPath connects implementation evidence from discovery to
              go-live, then applies versioned deterministic policy. This is a
              working portfolio build with two fictional seeds, a disposable
              sandbox, and a guided reviewer route.
            </p>
            <div className="case-study-actions">
              <Link className="button button--primary" href="/projects">
                Open the live demo
              </Link>
              <Link className="button" href="/tour">
                Take the guided route
              </Link>
              <a
                className="button"
                href={repositoryUrl}
                rel="noreferrer"
                target="_blank"
              >
                Inspect GitHub
              </a>
            </div>
          </div>
        </header>

        <section className="case-study-facts" aria-label="Build facts">
          <div>
            <strong>2</strong>
            <span>canonical fictional projects</span>
          </div>
          <div>
            <strong>24h</strong>
            <span>isolated sandbox lifetime</span>
          </div>
          <div>
            <strong>5</strong>
            <span>guided evidence steps</span>
          </div>
          <div>
            <strong>0</strong>
            <span>model calls in core policy</span>
          </div>
        </section>

        <section
          className="case-study-section case-study-architecture"
          aria-labelledby="architecture-title"
        >
          <header>
            <p className="eyebrow">Architecture</p>
            <h2 id="architecture-title">
              Policy stays pure. Boundaries stay explicit.
            </h2>
            <p>
              The dependency direction points inward. Workspace scope is
              required for future private data access, while public portfolio
              fixtures enter through replaceable adapters.
            </p>
          </header>
          <ol>
            {architecture.map((item, index) => (
              <li key={item.layer}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{item.layer}</strong>
                  <p>{item.purpose}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="case-study-links">
            <a
              href={`${repositoryUrl}/tree/main/adr`}
              rel="noreferrer"
              target="_blank"
            >
              Architecture decision records ↗
            </a>
            <a
              href={`${repositoryUrl}/tree/main/tests`}
              rel="noreferrer"
              target="_blank"
            >
              Verification source ↗
            </a>
          </div>
        </section>

        <section
          className="case-study-section"
          aria-labelledby="tradeoffs-title"
        >
          <header>
            <p className="eyebrow">Trade-offs</p>
            <h2 id="tradeoffs-title">Constraints are product decisions.</h2>
          </header>
          <div className="case-study-tradeoffs">
            {tradeoffs.map((item) => (
              <article key={item.decision}>
                <h3>{item.decision}</h3>
                <p>{item.consequence}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="case-study-captures"
          aria-labelledby="captures-title"
        >
          <div>
            <p className="eyebrow">Real application captures</p>
            <h2 id="captures-title">
              The reviewer route, not a concept render.
            </h2>
            <p>
              These checked-in captures come from the shipped application at
              desktop and mobile widths. They are updated through the same
              browser QA used for each interface packet.
            </p>
          </div>
          <figure className="case-study-capture case-study-capture--desktop">
            <Image
              alt="LaunchPath discovery page with the compact guided evidence dock"
              height={1100}
              priority
              src="/case-study/guided-tour-desktop.png"
              width={1440}
            />
            <figcaption>Desktop · real WP-6.3 route</figcaption>
          </figure>
          <figure className="case-study-capture case-study-capture--mobile">
            <Image
              alt="LaunchPath discovery page with the mobile guided evidence sheet"
              height={1500}
              src="/case-study/guided-tour-mobile.png"
              width={390}
            />
            <figcaption>Mobile · real WP-6.3 route</figcaption>
          </figure>
        </section>

        <section
          className="case-study-section case-study-verification"
          aria-labelledby="verification-title"
        >
          <header>
            <p className="eyebrow">Testing</p>
            <h2 id="verification-title">
              Every packet must clear the same gate.
            </h2>
          </header>
          <ul>
            {verification.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
          <a href={`${repositoryUrl}/actions`} rel="noreferrer" target="_blank">
            Open GitHub Actions ↗
          </a>
        </section>

        <section className="case-study-columns">
          <article>
            <p className="eyebrow">Privacy</p>
            <h2>Synthetic by construction.</h2>
            <p>
              Every public organisation, person, date, record, file, and outcome
              is fictional. Canonical seeds are read-only. Sandbox tokens are
              opaque, stored as digests, rate-limited, and automatically expire.
            </p>
            <Link href="/#data-safety">Read the data-safety boundary →</Link>
          </article>
          <article>
            <p className="eyebrow">Honest limitations</p>
            <h2>What is still planned.</h2>
            <p>
              Authenticated workspaces, live provider integrations, public
              sandbox uploads, and durable hosted telemetry export are not
              claimed here. The Vercel and Neon release topology is selected;
              promotion still requires a reviewed green main commit and hosted
              environment setup. M8.1 now provides an approved, permission-aware
              evidence corpus; retrieval, citations, evaluation, and every model
              call remain unbuilt.
            </p>
            <a
              href={`${repositoryUrl}/blob/main/roadmap.md`}
              rel="noreferrer"
              target="_blank"
            >
              Inspect the roadmap ↗
            </a>
          </article>
        </section>

        <section
          className="deployment-record"
          aria-labelledby="deployment-title"
        >
          <div>
            <p className="eyebrow">Deployment record</p>
            <h2 id="deployment-title">The running build names its source.</h2>
          </div>
          <dl>
            <div>
              <dt>Repository</dt>
              <dd>
                <a href={repositoryUrl}>techwithsunny/launchpath</a>
              </dd>
            </div>
            <div>
              <dt>Commit</dt>
              <dd>
                {deploymentCommit ? (
                  <a href={`${repositoryUrl}/commit/${deploymentCommit}`}>
                    {commitLabel}
                  </a>
                ) : (
                  commitLabel
                )}
              </dd>
            </div>
            <div>
              <dt>Release status</dt>
              <dd>
                v0.7.0-beta.1 · M1–M7 implemented; public promotion requires a
                reviewed green main commit.
              </dd>
            </div>
          </dl>
        </section>

        <section className="about-actions" aria-labelledby="inspect-title">
          <div>
            <h2 id="inspect-title">Inspect the interface contract.</h2>
            <p>
              The component room keeps shared states visible and reviewable.
            </p>
          </div>
          <Link className="button button--primary" href="/about/interface">
            Open the component room <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
