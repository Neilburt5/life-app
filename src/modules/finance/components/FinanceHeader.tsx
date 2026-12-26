import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { SectionBackdrop } from '../../../shared/SectionBackdrop';
import { SectionTabs } from '../../../shared/SectionTabs';
import { PageHeader } from '../../../shared/ui';
import { AddMenu } from './AddMenu';

const sections = [
  { to: '/finanzas', label: 'Resumen', end: true },
  { to: '/finanzas/movimientos', label: 'Movimientos', end: false },
  { to: '/finanzas/suscripciones', label: 'Suscripciones', end: false },
  { to: '/finanzas/patrimonio', label: 'Patrimonio', end: false },
];

/** Title, section switcher, the "+" menu and the ledger backdrop shared by the four main finance screens. */
export function FinanceHeader({ action, canAdd = true }: { action?: ReactNode; canAdd?: boolean }) {
  return (
    <>
      <PageHeader title="Finanzas" action={action} />
      <SectionTabs label="Secciones de Finanzas">
        {sections.map((s) => (
          <NavLink key={s.to} to={s.to} end={s.end} replace className="subnav-item">
            {s.label}
          </NavLink>
        ))}
      </SectionTabs>
      {canAdd && <AddMenu />}
      <SectionBackdrop motif="ledger" />
    </>
  );
}
