import type { ReactNode } from 'react';

import { Icon, type IconName } from './icon';

export type StatusTone =
  | 'ready'
  | 'risk'
  | 'blocked'
  | 'decision'
  | 'progress'
  | 'planned'
  | 'neutral';

const icons: Record<StatusTone, IconName> = {
  ready: 'check',
  risk: 'alert',
  blocked: 'close',
  decision: 'decision',
  progress: 'arrow-right',
  planned: 'planned',
  neutral: 'planned',
};

type StatusBadgeProps = Readonly<{
  children: ReactNode;
  tone?: StatusTone;
}>;

export function StatusBadge({ children, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span className="status-badge" data-tone={tone}>
      <span className="status-badge__mark">
        <Icon className="status-badge__icon" name={icons[tone]} />
      </span>
      {children}
    </span>
  );
}
