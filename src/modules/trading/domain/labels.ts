import type { DecisionStatus, Side, TradeAccount } from './types';

export const ACCOUNT_LABELS: Record<TradeAccount, string> = { paper: 'Paper', real: 'Real' };
export const SIDE_LABELS: Record<Side, string> = { buy: 'Compra', sell: 'Venta' };
export const DECISION_LABELS: Record<DecisionStatus, string> = {
  approved: 'Aprobada', declined: 'Rechazada por ti', placed: 'Enviada', denied: 'Denegada en la confirmación', failed: 'Fallida',
};

const SETUPS: Record<string, string> = {
  orb: 'Rango de apertura',
  level: 'Ruptura de nivel',
};

/** Spanish name of a trader-scanner setup; unknown ones are shown as written. */
export const setupLabel = (setup: string): string => SETUPS[setup.trim().toLowerCase()] ?? (setup || 'Sin setup');
