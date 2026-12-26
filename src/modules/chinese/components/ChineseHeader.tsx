import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader } from '../../../shared/ui';
import { SectionTabs } from '../../../shared/SectionTabs';
import { usePrefetchStrokes } from '../hooks/usePrefetchStrokes';

/** Sections of Chino; they appear as each one is built. */
const sections = [
  { to: '/chino', label: 'Estudiar' },
  { to: '/chino/escribir', label: 'Escribir' },
  { to: '/chino/mazos', label: 'Mazos' },
  { to: '/chino/estadisticas', label: 'Estadísticas' },
];

export function ChineseHeader({ action }: { action?: ReactNode }) {
  usePrefetchStrokes();
  return (
    <>
      <PageHeader title="Chino" back="pocket" action={action} />
      <SectionTabs label="Secciones de Chino">
        {sections.map((s) => (
          <NavLink key={s.to} to={s.to} end replace className="subnav-item">{s.label}</NavLink>
        ))}
      </SectionTabs>
    </>
  );
}
