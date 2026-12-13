import type { IsoDay } from '../../../shared/dates';
import type { Fill, TradeAccount, TradePlan, UsdCents } from './types';

/**
 * A trade: from flat to flat in one symbol. Built on the fly from the fills (never stored).
 * Long only, as the skill trades (allow_short is off): a buy from flat opens, sells close.
 */
export interface Trade {
  /** Id of the opening fill. */
  id: string;
  account: TradeAccount;
  symbol: string;
  entryDay: IsoDay;
  openedAt: string;
  /** Null while open. */
  exitDay: IsoDay | null;
  closedAt: string | null;
  /** Shares bought in this trade. */
  qty: number;
  /** Shares still held (0 when closed). */
  openQty: number;
  costCents: UsdCents;
  /** Money from the sells so far. */
  proceedsCents: UsdCents;
  /** Realised P&L; null while open. */
  pnlCents: UsdCents | null;
  avgEntryCents: UsdCents;
  avgExitCents: UsdCents | null;
  fillIds: string[];
  /** The plan that matches (same day, symbol and side), if imported. */
  plan: TradePlan | null;
  /** P&L in units of the planned risk; null without a plan or while open. */
  r: number | null;
}

export interface TradeBook {
  trades: Trade[];
  /** Sells with nothing held before them (bought before the first imported fill). */
  orphanSells: number;
}

const EPS = 1e-6;

const byTime = (a: Fill, b: Fill) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id);

interface Building {
  trade: Trade;
  costExact: number;
  proceedsExact: number;
  soldQty: number;
}

/** Fills of one account -> trades, oldest first. Plans give each trade its setup and R. */
export function buildTrades(fills: Fill[], plans: TradePlan[] = []): TradeBook {
  const open = new Map<string, Building>();
  const done: Trade[] = [];
  let orphanSells = 0;

  for (const f of fills.slice().sort(byTime)) {
    let b = open.get(f.symbol);
    if (f.side === 'buy') {
      if (!b) {
        b = {
          trade: {
            id: f.id, account: f.account, symbol: f.symbol, entryDay: f.day, openedAt: f.at, exitDay: null, closedAt: null,
            qty: 0, openQty: 0, costCents: 0, proceedsCents: 0, pnlCents: null, avgEntryCents: 0, avgExitCents: null,
            fillIds: [], plan: null, r: null,
          },
          costExact: 0, proceedsExact: 0, soldQty: 0,
        };
        open.set(f.symbol, b);
      }
      b.trade.fillIds.push(f.id);
      b.trade.qty += f.qty;
      b.trade.openQty += f.qty;
      b.costExact += f.qty * f.priceCents;
      continue;
    }
    if (!b) {
      orphanSells++;
      continue;
    }
    const sold = Math.min(f.qty, b.trade.openQty);
    if (f.qty - sold > EPS) orphanSells++;
    b.trade.fillIds.push(f.id);
    b.trade.openQty -= sold;
    b.soldQty += sold;
    b.proceedsExact += sold * f.priceCents;
    b.trade.exitDay = f.day;
    b.trade.closedAt = f.at;
    if (b.trade.openQty <= EPS) {
      b.trade.openQty = 0;
      done.push(finish(b, plans));
      open.delete(f.symbol);
    }
  }
  for (const b of open.values()) done.push(finish(b, plans));
  done.sort((a, b) => Date.parse(a.openedAt) - Date.parse(b.openedAt) || a.id.localeCompare(b.id));
  return { trades: done, orphanSells };
}

function finish(b: Building, plans: TradePlan[]): Trade {
  const t = b.trade;
  const closed = t.openQty === 0;
  t.qty = Math.round(t.qty * 1e6) / 1e6;
  t.openQty = Math.round(t.openQty * 1e6) / 1e6;
  t.costCents = Math.round(b.costExact);
  t.proceedsCents = Math.round(b.proceedsExact);
  t.avgEntryCents = Math.round(b.costExact / t.qty);
  t.avgExitCents = b.soldQty > EPS ? Math.round(b.proceedsExact / b.soldQty) : null;
  if (!closed) {
    t.exitDay = null;
    t.closedAt = null;
  }
  t.pnlCents = closed ? t.proceedsCents - t.costCents : null;
  t.plan = plans.find((p) => p.day === t.entryDay && p.symbol === t.symbol && p.side === 'buy') ?? null;
  t.r = closed && t.plan && t.pnlCents !== null ? t.pnlCents / (t.plan.riskPerShareCents * t.qty) : null;
  return t;
}

export const closedTrades = (trades: Trade[]): Trade[] => trades.filter((t) => t.pnlCents !== null);
export const openTrades = (trades: Trade[]): Trade[] => trades.filter((t) => t.pnlCents === null);

/** Realised P&L of trades closed on `day`. */
export function dayPnl(trades: Trade[], day: IsoDay): { pnlCents: UsdCents; count: number } {
  const closed = closedTrades(trades).filter((t) => t.exitDay === day);
  return { pnlCents: closed.reduce((s, t) => s + (t.pnlCents ?? 0), 0), count: closed.length };
}

/** Closed trades grouped by exit day, newest day first. */
export function tradesByDay(trades: Trade[]): { day: IsoDay; trades: Trade[]; pnlCents: UsdCents }[] {
  const map = new Map<IsoDay, Trade[]>();
  for (const t of closedTrades(trades)) {
    const day = t.exitDay as IsoDay;
    map.set(day, [...(map.get(day) ?? []), t]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => ({
      day,
      trades: list.sort((a, b) => Date.parse(b.closedAt ?? '') - Date.parse(a.closedAt ?? '')),
      pnlCents: list.reduce((s, t) => s + (t.pnlCents ?? 0), 0),
    }));
}
