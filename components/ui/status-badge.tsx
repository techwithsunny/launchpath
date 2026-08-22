import type { ReactNode } from 'react';

export type StatusTone =
  | 'ready'
  | 'risk'
  | 'blocked'
  | 'decision'
  | 'progress'
  | 'planned'
  | 'neutral';

const symbols: Record<StatusTone, string> = {
  ready: '✓',
  risk: '!',
  blocked: '×',
  decision: '?',
  progress: '→',
  planned: '○',
  neutral: '·',
};

type StatusBadgeProps = Readonly<{
  children: ReactNode;
  tone?: StatusTone;
}>;

export function StatusBadge({ children, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span className="status-badge" data-tone={tone}>
      <span aria-hidden="true">{symbols[tone]}</span>
      {children}
    </span>
  );
}
