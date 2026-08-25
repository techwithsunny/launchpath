'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Icon } from '@/components/ui/icon';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';

const cues = [
  {
    id: '100',
    label: 'Confirm the need',
    shortLabel: 'Discovery',
    claim: 'The requirement keeps its source, owner, and acceptance evidence.',
    evidence: 'Confirmed questionnaire responses and requirement backlinks',
    state: 'Source trail confirmed',
    tone: 'ready' as StatusTone,
    href: '/projects/juniper-metrics/discovery',
    action: 'Inspect discovery',
  },
  {
    id: '200',
    label: 'Record the decision',
    shortLabel: 'Scope',
    claim: 'The chosen path stays beside the options, rationale, and approval.',
    evidence: 'Published baseline, configuration decisions, and change history',
    state: 'Decision history visible',
    tone: 'decision' as StatusTone,
    href: '/projects/juniper-metrics/scope-decisions/decisions',
    action: 'Inspect decisions',
  },
  {
    id: '300',
    label: 'Prove delivery',
    shortLabel: 'Validation',
    claim:
      'Completed work only counts when its deterministic checks remain visible.',
    evidence: 'Mapping previews, issue evidence, and reconciliation records',
    state: 'One active migration blocker',
    tone: 'blocked' as StatusTone,
    href: '/projects/juniper-metrics/data-migration/validation',
    action: 'Inspect validation',
  },
  {
    id: '400',
    label: 'Retest the change',
    shortLabel: 'UAT',
    claim:
      'A failed case cannot become a pass without corrected evidence and retest history.',
    evidence:
      'Requirement coverage, defect trail, retest, and sign-off records',
    state: 'Retest evidence retained',
    tone: 'progress' as StatusTone,
    href: '/projects/juniper-metrics/uat/defects',
    action: 'Inspect UAT evidence',
  },
  {
    id: '500',
    label: 'Clear go-live',
    shortLabel: 'Readiness',
    claim:
      'Versioned policy explains every point and keeps critical gates visible.',
    evidence: 'Weighted dimensions, gate evaluation, approval, and handover',
    state: '91 · Ready',
    tone: 'ready' as StatusTone,
    href: '/projects/juniper-metrics/go-live',
    action: 'Inspect readiness',
  },
] as const;

export function PromptBookPreview() {
  const [activeId, setActiveId] = useState<(typeof cues)[number]['id']>('100');
  const active = cues.find((cue) => cue.id === activeId) ?? cues[0];

  return (
    <div
      className="prompt-preview"
      aria-label="LaunchPath reviewer prompt book"
    >
      <div className="prompt-preview__binding" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <nav className="cue-index" aria-label="Implementation cue index">
        <strong>Juniper Metrics</strong>
        <span>Fictional rollout</span>
        <div className="cue-index__list">
          {cues.map((cue) => (
            <button
              aria-pressed={cue.id === active.id}
              className="cue-index__button"
              key={cue.id}
              onClick={() => setActiveId(cue.id)}
              type="button"
            >
              <span>{cue.id}</span>
              {cue.shortLabel}
            </button>
          ))}
        </div>
      </nav>

      <section className="cue-sheet" aria-live="polite">
        <header className="cue-sheet__header">
          <span>Cue {active.id}</span>
          <StatusBadge tone={active.tone}>{active.state}</StatusBadge>
        </header>
        <div className="cue-sheet__body">
          <p className="cue-sheet__instruction">Stand by</p>
          <h2>{active.label}</h2>
          <p className="cue-sheet__claim">{active.claim}</p>
          <dl>
            <div>
              <dt>Evidence on cue</dt>
              <dd>{active.evidence}</dd>
            </div>
            <div>
              <dt>Rule</dt>
              <dd>Policy decides; narrative never overrides state.</dd>
            </div>
          </dl>
          <Link className="cue-sheet__action" href={active.href}>
            {active.action}
            <Icon className="link-mark" name="arrow-right" />
          </Link>
        </div>
        <footer className="cue-sheet__footer">
          <span>Public review copy</span>
          <span>Canonical records · read-only</span>
        </footer>
      </section>
    </div>
  );
}
