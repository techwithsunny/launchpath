import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'alert'
  | 'arrow-right'
  | 'arrow-up-right'
  | 'check'
  | 'close'
  | 'decision'
  | 'menu'
  | 'planned';

const paths: Record<IconName, ReactNode> = {
  alert: (
    <>
      <path d="M12 4 3.8 19h16.4L12 4Z" />
      <path d="M12 9v4.5M12 16.5h.01" />
    </>
  ),
  'arrow-right': <path d="M5 12h14m-5-5 5 5-5 5" />,
  'arrow-up-right': <path d="M7 17 17 7M8 7h9v9" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  decision: (
    <>
      <path d="M9.4 9a2.8 2.8 0 1 1 4.8 2c-1.4 1.1-2.2 1.7-2.2 3" />
      <path d="M12 18h.01" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  planned: <circle cx="12" cy="12" r="7" />,
};

export function Icon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      viewBox="0 0 24 24"
      {...props}
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      >
        {paths[name]}
      </g>
    </svg>
  );
}
