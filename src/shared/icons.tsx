import type { ReactNode } from 'react';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const paths = {
  today: <><circle cx="12" cy="12" r="4" {...stroke} /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" {...stroke} /></>,
  habits: <><circle cx="12" cy="12" r="8.5" {...stroke} /><path d="m8.5 12.2 2.4 2.4 4.8-5.2" {...stroke} /></>,
  training: <><path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11" {...stroke} /></>,
  finance: <><rect x="3.5" y="6" width="17" height="13" rx="2.5" {...stroke} /><path d="M3.5 10h17M15.5 14.5h2" {...stroke} /></>,
  more: <><circle cx="6" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18" cy="12" r="1.3" fill="currentColor" /></>,
  chinese: <><path d="M5 9h14M12 4v16M7 9v6h10V9" {...stroke} /></>,
  trading: <><path d="M4 19h16" {...stroke} /><path d="m5 15 4-4 3 3 6-7" {...stroke} /><path d="M15 7h3v3" {...stroke} /></>,
  settings: <><path d="M5 7h9M18 7h1M5 17h1M10 17h9" {...stroke} /><circle cx="16" cy="7" r="2" {...stroke} /><circle cx="8" cy="17" r="2" {...stroke} /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
