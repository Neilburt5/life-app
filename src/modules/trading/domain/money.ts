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
  const v = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(r));
  return `${r < 0 ? '−' : r > 0 ? '+' : ''}${v} R`;
}

export function formatPct(ratio: number): string {
  return `${Math.round(ratio * 100)} %`;
}
