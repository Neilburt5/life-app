import type { IsoDay } from '../../../shared/dates';
import type { Investment } from '../../finance/domain/types';
import type { TradePortfolio, UsdCents } from './types';

/** The investment in Finanzas → Patrimonio that mirrors the real account (fixed id, so a restore never duplicates it). */
export const FINANCE_INVESTMENT_ID = 'trading-real';
export const FINANCE_INVESTMENT_NAME = 'Trading (real)';

/** "0,92" / "0.92" → 0.92 euros per dollar; null unless 0 < rate ≤ 10. */
export function parseRate(input: string): number | null {
  const text = input.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const rate = Number(text);
  return rate > 0 && rate <= 10 ? rate : null;
}

export const formatRate = (rate: number): string =>
  new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(rate);

/** Cash plus shares at cost (the app has no quotes), in USD cents. */
export const portfolioUsdCents = (p: Pick<TradePortfolio, 'cashCents' | 'positions'>): UsdCents =>
  p.cashCents + p.positions.reduce((s, x) => s + x.costCents, 0);

/** The portfolio in EUR cents at the rate typed when it was imported. */
export const portfolioEurCents = (p: Pick<TradePortfolio, 'cashCents' | 'positions' | 'eurPerUsd'>): number =>
  Math.round(portfolioUsdCents(p) * p.eurPerUsd);

const PORTFOLIO_NOTE = 'Se actualiza desde Inversiones (último portfolio.json real: efectivo + acciones a precio de compra).';

/**
 * The Finanzas investment after an update from Inversiones. With a real portfolio.json (owner's choice,
 * phase 10): its value in EUR. Without one (T56): what was put in (EUR, kept from Finanzas once set)
 * plus the realised P&L at the given rate. Paper never reaches here.
 */
export function tradingInvestment(existing: Investment | undefined, input: {
  investedCents: number | null;
  pnlUsdCents: UsdCents;
  eurPerUsd: number;
  portfolio?: TradePortfolio | null;
  today: IsoDay;
  nowIso: string;
}): Investment {
  const invested = input.investedCents ?? existing?.invested ?? 0;
  const fromPortfolio = input.portfolio ? portfolioEurCents(input.portfolio) : null;
  return {
    id: FINANCE_INVESTMENT_ID,
    name: existing?.name ?? FINANCE_INVESTMENT_NAME,
    kind: existing?.kind ?? 'stock',
    invested,
    value: fromPortfolio ?? invested + Math.round(input.pnlUsdCents * input.eurPerUsd),
    note: fromPortfolio !== null ? PORTFOLIO_NOTE : existing?.note ?? 'Se actualiza desde Inversiones (resultado cerrado de la cuenta real).',
    valuedOn: input.today,
    createdAt: existing?.createdAt ?? input.nowIso,
    updatedAt: input.nowIso,
  };
}
