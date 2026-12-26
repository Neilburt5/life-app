import type { ReactNode } from 'react';
import { useSlidingIndicator } from './useSlidingIndicator';

/** A module's section tabs; the ink underline slides to the open section (T81). */
export function SectionTabs({ label, compact, children }: { label: string; compact?: boolean; children: ReactNode }) {
  const { container, indicator } = useSlidingIndicator<HTMLElement>(`subnav:${label}`, 'scale');
  return (
    <nav ref={container} className={compact ? 'subnav compact' : 'subnav'} aria-label={label}>
      {children}
      <span ref={indicator} className="subnav-indicator" aria-hidden="true" />
    </nav>
  );
}
