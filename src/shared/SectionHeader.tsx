import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useWide } from './layout';
import { SectionTabs } from './SectionTabs';
import { PageHeader } from './ui';

/**
 * A module's sections. `more` (a one-line description) marks an analysis or import screen: on the
 * iPad it is one more tab; in the pocket layout (T91) it leaves the tabs, is reached from a row in
 * the section (MoreItems / MoreList) and opens as its own screen with a back button.
 */
export interface Section {
  to: string;
  label: string;
  end?: boolean;
  more?: string;
}

export function SectionHeader({ title, back, action, label, sections, compact }: {
  title: string;
  back?: boolean | 'pocket';
  action?: ReactNode;
  label: string;
  sections: Section[];
  compact?: boolean;
}) {
  const wide = useWide();
  const { pathname } = useLocation();
  const secondary = wide ? undefined : sections.find((s) => s.more && s.to === pathname);
  if (secondary) return <PageHeader title={secondary.label} back action={action} />;
  const shown = wide ? sections : sections.filter((s) => !s.more);
  return (
    <>
      <PageHeader title={title} back={back} action={action} />
      {shown.length > 1 && (
        <SectionTabs label={label} compact={compact}>
          {shown.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.end ?? true} replace className="subnav-item">{s.label}</NavLink>
          ))}
        </SectionTabs>
      )}
    </>
  );
}

/** The pocket layout's rows for a section's `more` screens, as list items (to join another nav list). */
export function MoreItems({ sections }: { sections: Section[] }) {
  const wide = useWide();
  if (wide) return null;
  return (
    <>
      {sections.filter((s) => s.more).map((s) => (
        <li key={s.to}>
          <Link to={s.to} className="nav-row">
            <span className="tx-text">
              <span className="tx-title">{s.label}</span>
              <span className="tx-sub">{s.more}</span>
            </span>
            <span className="nav-chevron" aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
    </>
  );
}

/** The same rows in their own list; nothing on the iPad, where they are tabs. */
export function MoreList({ sections }: { sections: Section[] }) {
  const wide = useWide();
  if (wide || !sections.some((s) => s.more)) return null;
  return <ul className="nav-list"><MoreItems sections={sections} /></ul>;
}
