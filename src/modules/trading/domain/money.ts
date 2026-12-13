import { parseMoney } from '../../finance/domain/money';
import type { UsdCents } from './types';

/** Dollars from the skill's files -> integer cents. Sub-penny prices are rounded (decision T52). */
export const toUsdCents = (dollars: number): UsdCents => Math.round(dollars * 100);

const usd = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatUsd(cents: UsdCents): string {
  return usd.format(cents / 100);
}

/** "+12,30 US$" / "−4,00 US$" for P&L. */
export function formatUsdSigned(cents: UsdCents): string {
  if (cents === 0) return formatUsd(0);
  return (cents > 0 ? '+' : '−') + formatUsd(Math.abs(cents));
}

/** Shares: integers as is, fractions up to 6 decimals. */
export function formatQty(qty: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 6 }).format(qty);
}

export function formatR(r: number): string {
  const rounded = Math.round(r * 100) / 100;
  const v = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(rounded));
  return `${rounded < 0 ? '−' : rounded > 0 ? '+' : ''}${v} R`;
}

export function formatPct(ratio: number): string {
  return `${Math.round(ratio * 100)} %`;
}

/** CSS class for a P&L amount: green/red only for money, nothing for zero. */
export const pnlTone = (cents: number | null): string => (cents === null || cents === 0 ? '' : cents > 0 ? 'tone-income' : 'tone-expense');

/** "364,20" / "364.20" / "$364.20" → cents; null unless a positive amount. */
export function parseUsd(input: string): UsdCents | null {
  const cents = parseMoney(input.replace(/US\$|\$/g, ''));
  return cents !== null && cents > 0 ? cents : null;
}

/** USD cents at a EUR-per-USD rate → EUR cents. */
export const toEurCents = (usdCents: UsdCents, eurPerUsd: number): number => Math.round(usdCents * eurPerUsd);

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "+11,40 €" / "−3,80 €". */
export function formatEurSigned(cents: number): string {
  if (cents === 0) return eur.format(0);
  return (cents > 0 ? '+' : '−') + eur.format(Math.abs(cents) / 100);
}
