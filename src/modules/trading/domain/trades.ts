import type { IsoDay } from '../../../shared/dates';
import { instantOf } from './time';
import type { Fill, FillSource, TradeAccount, TradeDecision, TradeNote, TradePlan, UsdCents } from './types';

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
  /** The owner's yes in broker.json that matches (same day, symbol, buy), if imported. */
  approval: TradeDecision | null;
  /** The owner's note, setup, rate and (manual trades) max loss. */
  note: TradeNote | null;
  /** The note's setup, else the plan's; '' = none. */
  setup: string;
  /** Planned max loss: typed in the note, else the approval's, else the plan's risk per share × shares. */
  maxLossCents: UsdCents | null;
  riskFrom: 'note' | 'approval' | 'plan' | null;
  /** Entered with a stop: an approval with a stop, a plan, or a typed max loss. */
  hasStop: boolean;
  source: FillSource;
  /** EUR per USD: the note's, else the opening fill's; null when unknown. */
  eurPerUsd: number | null;
  /** P&L ÷ planned max loss; null without one or while open. */
  r: number | null;
}

/** What gives trades their R, setup and the owner's additions. */
export interface TradeExtras {
  decisions?: TradeDecision[];
  notes?: TradeNote[];
}

export interface TradeBook {
  trades: Trade[];
  /** Sells with nothing held before them (bought before the first imported fill). */
  orphanSells: number;
}

const EPS = 1e-6;

const byTime = (a: Fill, b: Fill) => instantOf(a.at) - instantOf(b.at) || a.id.localeCompare(b.id);

interface Building {
  trade: Trade;
  costExact: number;
  proceedsExact: number;
  soldQty: number;
}

/**
 * Fills of one account -> trades, oldest first. Plans, the owner's approvals (with max loss) and notes
 * give each trade its setup and R. Each approval is used by one trade at most: the latest one at or
 * before the trade opened, else the first one left that day.
 */
export function buildTrades(fills: Fill[], plans: TradePlan[] = [], extras: TradeExtras = {}): TradeBook {
  const notes = new Map((extras.notes ?? []).map((n) => [n.tradeId, n]));
  const approvals = (extras.decisions ?? [])
    .filter((d) => d.status === 'approved' && d.side !== 'sell')
    .sort((a, b) => instantOf(a.at) - instantOf(b.at));
  const used = new Set<string>();
  const ctx: Ctx = { plans, notes, approvals, used };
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
            fillIds: [], plan: null, approval: null, note: null, setup: '', maxLossCents: null, riskFrom: null, hasStop: false,
            source: f.source ?? 'skill', eurPerUsd: f.eurPerUsd ?? null, r: null,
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
      done.push(finish(b, ctx));
      open.delete(f.symbol);
    }
  }
  for (const b of open.values()) done.push(finish(b, ctx));
  done.sort((a, b) => instantOf(a.openedAt) - instantOf(b.openedAt) || a.id.localeCompare(b.id));
  linkApprovals(done, ctx);
  return { trades: done, orphanSells };
}

interface Ctx {
  plans: TradePlan[];
  notes: Map<string, TradeNote>;
  approvals: TradeDecision[];
  used: Set<string>;
}

/** Oldest trade first, so each takes its own approval. Then max loss, stop and R. */
function linkApprovals(trades: Trade[], ctx: Ctx) {
  for (const t of trades) {
    const sameDay = ctx.approvals.filter((a) => !ctx.used.has(a.id) && a.day === t.entryDay && a.symbol === t.symbol && a.account === t.account);
    const opened = instantOf(t.openedAt);
    const before = sameDay.filter((a) => instantOf(a.at) <= opened);
    const approval = before[before.length - 1] ?? sameDay[0] ?? null;
    if (approval) ctx.used.add(approval.id);
    t.approval = approval;
    const typed = t.note?.maxLossCents ?? null;
    const approved = approval?.maxLossCents ? approval.maxLossCents : null;
    const planned = t.plan ? Math.round(t.plan.riskPerShareCents * t.qty) : null;
    t.maxLossCents = typed ?? approved ?? planned;
    t.riskFrom = typed !== null ? 'note' : approved !== null ? 'approval' : planned !== null ? 'plan' : null;
    t.hasStop = typed !== null || approval?.stopCents != null || t.plan !== null;
    t.r = t.pnlCents !== null && t.maxLossCents ? t.pnlCents / t.maxLossCents : null;
  }
}

function finish(b: Building, ctx: Ctx): Trade {
  const { plans } = ctx;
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
  t.note = ctx.notes.get(t.id) ?? null;
  t.setup = t.note?.setup || t.plan?.setup || '';
  if (t.note?.eurPerUsd) t.eurPerUsd = t.note.eurPerUsd;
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
      trades: list.sort((a, b) => instantOf(b.closedAt ?? '') - instantOf(a.closedAt ?? '')),
      pnlCents: list.reduce((s, t) => s + (t.pnlCents ?? 0), 0),
    }));
}
