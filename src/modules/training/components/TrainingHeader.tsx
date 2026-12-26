import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { SectionTabs } from '../../../shared/SectionTabs';
import { PageHeader } from '../../../shared/ui';

/** Sections of the Entreno tab; they appear as each one is built. */
const sections = [
  { to: '/entreno', label: 'Entrenar', end: true },
  { to: '/entreno/historial', label: 'Historial', end: true },
  { to: '/entreno/progreso', label: 'Progreso', end: true },
  { to: '/entreno/comidas', label: 'Comidas', end: true },
  { to: '/entreno/salud', label: 'Salud', end: true },
];

export function TrainingHeader({ action }: { action?: ReactNode }) {
  return (
    <>
      <PageHeader title="Entreno" action={action} />
      {sections.length > 1 && (
        <SectionTabs label="Secciones de Entreno" compact>
          {sections.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.end} replace className="subnav-item">{s.label}</NavLink>
          ))}
        </SectionTabs>
      )}
    </>
  );
}
