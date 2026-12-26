import type { ReactNode } from 'react';
import { SectionHeader } from '../../../shared/SectionHeader';
import { tradingSections } from './tradingSections';
import { Segmented } from '../../../shared/ui';
import { setShownAccount } from '../data/settings';
import { ACCOUNT_LABELS } from '../domain/labels';
import { ACCOUNTS, type TradeAccount } from '../domain/types';

/** Title, sections and, on Diario and Estadísticas, the Paper | Real switch (the two are never mixed). */
export function TradingHeader({ account, action }: { account?: TradeAccount; action?: ReactNode }) {
  return (
    <>
      <SectionHeader title="Inversiones" back="pocket" action={action} label="Secciones de Inversiones" sections={tradingSections} />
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
