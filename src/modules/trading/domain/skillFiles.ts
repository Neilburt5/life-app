import { isIsoDay } from '../../../shared/dates';
import { toUsdCents } from './money';
import type { Fill, PlanOdds, Side, TradeAccount, TradePlan } from './types';

/**
 * Reading day-trader-skill files. Only three are useful here:
 * - trader/state/broker.json: { orders: [...] }; records with status "filled" are executions.
 * - trader/plan.json (created_by "trader-exit"): the plan of one trade.
 * - trader/timemachine.json (created_by "trader-timemachine"): the plan plus its simulated odds.
 * Nothing here talks to a broker (D11).
 */

export type FillDraft = Omit<Fill, 'id' | 'account' | 'importedAt' | 'source' | 'eurPerUsd'>;
export type PlanDraft = Omit<TradePlan, 'id' | 'importedAt'>;

export type SkillFile =
  | {
      kind: 'broker';
      fills: FillDraft[];
      /** From the approved records' "paper" flag; null when the file does not say. */
      suggested: TradeAccount | null;
      /** The file has approvals on both paper and real. */
      mixed: boolean;
      /** "filled" records that could not be read. */
      skipped: number;
    }
  | { kind: 'plan'; plan: PlanDraft };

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

function parseBroker(raw: Record<string, unknown>): ParseResult {
  const orders = raw.orders;
  if (!Array.isArray(orders)) return { ok: false, error: 'Este archivo no es de trader-broker.' };
  const fills: FillDraft[] = [];
  let skipped = 0;
  const flags = new Set<boolean>();
  for (const r of orders) {
    if (!isObj(r)) continue;
    if (r.status === 'approved' && typeof r.paper === 'boolean') flags.add(r.paper);
    if (r.status !== 'filled') continue;
    const fill = readFill(r);
    if (fill) fills.push(fill);
    else skipped++;
  }
  const suggested = flags.size === 1 ? (flags.has(true) ? 'paper' : 'real') : null;
  return { ok: true, file: { kind: 'broker', fills, suggested, mixed: flags.size === 2, skipped } };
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
  if (typeof raw.created_by === 'string' || 'cash' in raw) {
    return { ok: false, error: 'Este archivo no tiene operaciones hechas. Importa trader/state/broker.json, plan.json o timemachine.json.' };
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

export const planId = (p: Pick<TradePlan, 'day' | 'symbol' | 'side' | 'entryTime'>): string => `${p.day}|${p.symbol}|${p.side}|${p.entryTime}`;
