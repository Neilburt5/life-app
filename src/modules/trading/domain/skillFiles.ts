import { isIsoDay } from '../../../shared/dates';
import { toUsdCents } from './money';
import { DECISION_STATUSES, type DecisionStatus, type Fill, type PlanOdds, type Side, type TradeAccount, type TradeDecision, type TradePlan, type TradePortfolio } from './types';

/**
 * Reading day-trader-skill files. Four are useful here:
 * - trader/state/broker.json: { orders: [...] }; records with status "filled" are executions; "approved",
 *   "declined", "placed", "denied" and "failed" are decisions (approved ones carry max_loss and stop).
 * - trader/portfolio.json: { cash, positions: [{ ticker, shares, lots: [{ shares, cost }] }] }.
 * - trader/plan.json (created_by "trader-exit"): the plan of one trade.
 * - trader/timemachine.json (created_by "trader-timemachine"): the plan plus its simulated odds.
 * Nothing here talks to a broker (D11).
 */

export type FillDraft = Omit<Fill, 'id' | 'account' | 'importedAt' | 'source' | 'eurPerUsd'>;
export type PlanDraft = Omit<TradePlan, 'id' | 'importedAt'>;
export type DecisionDraft = Omit<TradeDecision, 'id' | 'account' | 'importedAt'>;
export type PortfolioDraft = Omit<TradePortfolio, 'account' | 'eurPerUsd' | 'importedAt'>;

export type SkillFile =
  | {
      kind: 'broker';
      fills: FillDraft[];
      decisions: DecisionDraft[];
      /** From the approved records' "paper" flag; null when the file does not say. */
      suggested: TradeAccount | null;
      /** The file has approvals on both paper and real. */
      mixed: boolean;
      /** Records that could not be read. */
      skipped: number;
    }
  | { kind: 'plan'; plan: PlanDraft }
  | { kind: 'portfolio'; portfolio: PortfolioDraft };

export type ParseResult = { ok: true; file: SkillFile } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};
const SYMBOL = /^[A-Z0-9.\-^]{1,12}$/;
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)?$/;

function readFill(r: Record<string, unknown>): FillDraft | null {
  const symbol = typeof r.symbol === 'string' ? r.symbol.trim().toUpperCase() : '';
  const side = r.side === 'buy' || r.side === 'sell' ? (r.side as Side) : null;
  const qty = num(r.qty);
  const price = num(r.price);
  const at = typeof r.at === 'string' && AT.test(r.at) ? r.at : null;
  const day = isIsoDay(r.date) ? r.date : at ? at.slice(0, 10) : null;
  if (!SYMBOL.test(symbol) || !side || qty === null || qty <= 0 || price === null || price <= 0 || !at || !day || !isIsoDay(day)) return null;
  return { day, at, symbol, side, qty: Math.round(qty * 1e6) / 1e6, priceCents: toUsdCents(price) };
}

const cents = (v: unknown): number | null => {
  const n = num(v);
  return n === null || n < 0 ? null : toUsdCents(n);
};

function readDecision(r: Record<string, unknown>): DecisionDraft | null {
  const at = typeof r.at === 'string' && AT.test(r.at) ? r.at : null;
  const day = isIsoDay(r.date) ? r.date : at ? at.slice(0, 10) : null;
  if (!at || !day || !isIsoDay(day)) return null;
  const symbol = typeof r.symbol === 'string' ? r.symbol.trim().toUpperCase() : '';
  const qty = num(r.qty);
  const plain = typeof r.plain === 'string' ? r.plain : '';
  const note = typeof r.note === 'string' && r.note.trim() !== '' ? r.note.trim() : '';
  return {
    day, at, status: r.status as DecisionStatus,
    symbol: SYMBOL.test(symbol) ? symbol : '',
    side: r.side === 'buy' || r.side === 'sell' ? (r.side as Side) : null,
    qty: qty !== null && qty > 0 ? qty : null,
    maxLossCents: cents(r.max_loss),
    stopCents: cents(r.stop),
    text: [plain, note].filter(Boolean).join(' — ').slice(0, 300),
  };
}

function parseBroker(raw: Record<string, unknown>): ParseResult {
  const orders = raw.orders;
  if (!Array.isArray(orders)) return { ok: false, error: 'Este archivo no es de trader-broker.' };
  const fills: FillDraft[] = [];
  const decisions: DecisionDraft[] = [];
  let skipped = 0;
  const flags = new Set<boolean>();
  for (const r of orders) {
    if (!isObj(r)) continue;
    if (r.status === 'approved' && typeof r.paper === 'boolean') flags.add(r.paper);
    if (r.status === 'filled') {
      const fill = readFill(r);
      if (fill) fills.push(fill);
      else skipped++;
    } else if (DECISION_STATUSES.includes(r.status as DecisionStatus)) {
      const d = readDecision(r);
      if (d) decisions.push(d);
      else skipped++;
    }
  }
  const suggested = flags.size === 1 ? (flags.has(true) ? 'paper' : 'real') : null;
  return { ok: true, file: { kind: 'broker', fills, decisions, suggested, mixed: flags.size === 2, skipped } };
}

/** trader/portfolio.json: cash and shares; each position's cost is the sum of its lots (cost basis). */
function parsePortfolio(raw: Record<string, unknown>): ParseResult {
  const cash = num(raw.cash);
  if (cash === null || !Array.isArray(raw.positions)) return { ok: false, error: 'La cartera no tiene efectivo y posiciones válidos.' };
  const positions: PortfolioDraft['positions'] = [];
  for (const p of raw.positions) {
    if (!isObj(p)) return { ok: false, error: 'La cartera tiene una posición dañada.' };
    const symbol = typeof p.ticker === 'string' ? p.ticker.trim().toUpperCase() : '';
    const shares = num(p.shares);
    if (SYMBOL.test(symbol) && shares === 0) continue; // sold out: the skill removes these, but older files may keep them
    const lots = Array.isArray(p.lots) ? p.lots.filter(isObj) : [];
    const cost = lots.length > 0 ? lots.reduce((s, l) => s + (num(l.cost) ?? 0), 0) : num(p.cost);
    if (!SYMBOL.test(symbol) || shares === null || shares < 0 || cost === null || cost < 0) return { ok: false, error: 'La cartera tiene una posición dañada.' };
    positions.push({ symbol, shares: Math.round(shares * 1e6) / 1e6, costCents: toUsdCents(cost) });
  }
  return { ok: true, file: { kind: 'portfolio', portfolio: { cashCents: toUsdCents(cash), positions } } };
}

function readPlan(p: Record<string, unknown>): PlanDraft | null {
  const symbol = typeof p.symbol === 'string' ? p.symbol.trim().toUpperCase() : '';
  const side = p.side === 'buy' || p.side === 'sell' ? (p.side as Side) : null;
  const entry = num(p.entry);
  const stop = num(p.stop);
  const target = num(p.target);
  const risk = num(p.risk_per_share) ?? (entry !== null && stop !== null ? Math.abs(entry - stop) : null);
  if (!SYMBOL.test(symbol) || !side || !isIsoDay(p.date) || entry === null || stop === null || target === null || risk === null || risk <= 0) return null;
  return {
    day: p.date,
    symbol,
    side,
    setup: typeof p.setup === 'string' ? p.setup : '',
    entryTime: typeof p.entry_time === 'string' ? p.entry_time : '',
    entryCents: toUsdCents(entry),
    stopCents: toUsdCents(stop),
    targetCents: toUsdCents(target),
    riskPerShareCents: toUsdCents(risk),
    targetR: num(p.target_r) ?? num(p.reward_risk) ?? 0,
    odds: null,
  };
}

function readOdds(mc: unknown): PlanOdds | null {
  if (!isObj(mc)) return null;
  const replays = num(mc.replays);
  const pTarget = num(mc.p_target);
  const pStop = num(mc.p_stop);
  const pGreen = num(mc.p_green);
  const avgR = num(mc.avg_R);
  if (replays === null || pTarget === null || pStop === null || pGreen === null || avgR === null) return null;
  return { replays, pTarget, pStop, pGreen, avgR };
}

/** Recognises the file by its content, whatever its name. Messages are in Spanish for the import screen. */
export function parseSkillFile(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  if (!isObj(raw)) return { ok: false, error: 'El archivo no es del day-trader-skill.' };
  if (raw.created_by === 'trader-exit') {
    const plan = readPlan(raw);
    return plan ? { ok: true, file: { kind: 'plan', plan } } : { ok: false, error: 'El plan no tiene entrada, stop y objetivo válidos.' };
  }
  if (raw.created_by === 'trader-timemachine') {
    const plan = isObj(raw.plan) ? readPlan(raw.plan) : null;
    if (!plan) return { ok: false, error: 'La simulación no incluye un plan válido.' };
    return { ok: true, file: { kind: 'plan', plan: { ...plan, odds: readOdds(raw.mc) } } };
  }
  if (Array.isArray(raw.orders) && raw.created_by === undefined) return parseBroker(raw);
  if ('cash' in raw && 'positions' in raw && raw.created_by === undefined) return parsePortfolio(raw);
  if (typeof raw.created_by === 'string') {
    return { ok: false, error: 'Este archivo no sirve aquí. Importa trader/state/broker.json, trader/portfolio.json, plan.json o timemachine.json.' };
  }
  return { ok: false, error: 'El archivo no es del day-trader-skill.' };
}

/** Stable ids: the same file imported twice gives the same ids; identical fills in one file are numbered. */
export function fillIds(drafts: FillDraft[], account: TradeAccount): string[] {
  const seen = new Map<string, number>();
  return drafts.map((f) => {
    const base = `${account}|${f.at}|${f.symbol}|${f.side}|${f.qty}|${f.priceCents}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}|${n}`;
  });
}

/** Same idea for decisions: `${account}|${at}|${status}|${symbol}|${side}|n`. */
export function decisionIds(drafts: DecisionDraft[], account: TradeAccount): string[] {
  const seen = new Map<string, number>();
  return drafts.map((d) => {
    const base = `${account}|${d.at}|${d.status}|${d.symbol}|${d.side ?? ''}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}|${n}`;
  });
}

export const planId = (p: Pick<TradePlan, 'day' | 'symbol' | 'side' | 'entryTime'>): string => `${p.day}|${p.symbol}|${p.side}|${p.entryTime}`;
