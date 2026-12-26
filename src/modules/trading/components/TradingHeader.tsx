import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader, Segmented } from '../../../shared/ui';
import { setShownAccount } from '../data/settings';
import { ACCOUNT_LABELS } from '../domain/labels';
import { SectionTabs } from '../../../shared/SectionTabs';
import { ACCOUNTS, type TradeAccount } from '../domain/types';

const sections = [
  { to: '/inversiones', label: 'Diario' },
  { to: '/inversiones/estadisticas', label: 'Estadísticas' },
  { to: '/inversiones/importar', label: 'Importar' },
];

/** Title, sections and, on Diario and Estadísticas, the Paper | Real switch (the two are never mixed). */
export function TradingHeader({ account, action }: { account?: TradeAccount; action?: ReactNode }) {
  return (
    <>
      <PageHeader title="Inversiones" back="pocket" action={action} />
      <SectionTabs label="Secciones de Inversiones">
        {sections.map((s) => (
          <NavLink key={s.to} to={s.to} end replace className="subnav-item">{s.label}</NavLink>
        ))}
      </SectionTabs>
      {account && (
        <Segmented
          label="Cuenta"
          value={account}
          onChange={(a) => void setShownAccount(a)}
          choices={ACCOUNTS.map((a) => ({ value: a, label: ACCOUNT_LABELS[a] }))}
        />
      )}
    </>
  );
}
