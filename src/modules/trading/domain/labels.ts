import type { Side, TradeAccount } from './types';

export const ACCOUNT_LABELS: Record<TradeAccount, string> = { paper: 'Paper', real: 'Real' };
export const SIDE_LABELS: Record<Side, string> = { buy: 'Compra', sell: 'Venta' };

const SETUPS: Record<string, string> = {
  orb: 'Ruptura del rango de apertura',
  level: 'Ruptura de nivel',
};

/** Spanish name of a trader-scanner setup; unknown ones are shown as written. */
export const setupLabel = (setup: string): string => SETUPS[setup] ?? (setup || 'Sin setup');
