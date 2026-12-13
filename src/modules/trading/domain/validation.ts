import { isIsoDay } from '../../../shared/dates';
import { ACCOUNTS, DECISION_STATUSES, type DecisionStatus, type Fill, type TradeAccount } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isCents = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isSide = (v: unknown) => v === 'buy' || v === 'sell';

export const isAccount = (v: unknown): v is TradeAccount => ACCOUNTS.includes(v as TradeAccount);

const isRate = (v: unknown): v is number => isPos(v) && (v as number) < 100;
const isClock = (v: unknown): v is string => isStr(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isNullable = (v: unknown, check: (x: unknown) => boolean) => v === null || check(v);

/** `source` and `eurPerUsd` may be missing (backups before v10): see fillFromBackup. */
export function isFill(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isAccount(v.account) && isIsoDay(v.day) && isStr(v.at) && !Number.isNaN(Date.parse(v.at))
    && isStr(v.symbol) && v.symbol !== '' && isSide(v.side) && isPos(v.qty) && isCents(v.priceCents) && v.priceCents > 0 && isStr(v.importedAt)
    && (v.source === undefined || v.source === 'skill' || v.source === 'manual')
    && (v.eurPerUsd === undefined || isNullable(v.eurPerUsd, isRate));
}

export function fillFromBackup(row: unknown): Fill {
  const f = row as Fill;
  return { ...f, source: f.source ?? 'skill', eurPerUsd: f.eurPerUsd ?? null };
}

export function isTradeDecision(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isAccount(v.account) && isIsoDay(v.day) && isStr(v.at) && !Number.isNaN(Date.parse(v.at))
    && DECISION_STATUSES.includes(v.status as DecisionStatus) && isStr(v.symbol) && (v.side === null || isSide(v.side))
    && isNullable(v.qty, isPos) && isNullable(v.maxLossCents, isCents) && isNullable(v.stopCents, isCents) && isStr(v.text) && isStr(v.importedAt);
}

export function isTradeNote(v: unknown): boolean {
  return isObj(v) && isStr(v.tradeId) && isStr(v.note) && v.note.length <= 2000 && isStr(v.setup) && v.setup.length <= 40
    && isNullable(v.eurPerUsd, isRate) && isNullable(v.maxLossCents, (x) => isCents(x) && (x as number) > 0) && isStr(v.updatedAt);
}

export function isTradePortfolio(v: unknown): boolean {
  return isObj(v) && isAccount(v.account) && Number.isInteger(v.cashCents) && Array.isArray(v.positions)
    && v.positions.every((p) => isObj(p) && isStr(p.symbol) && p.symbol !== '' && isPos(p.shares) && isCents(p.costCents))
    && isRate(v.eurPerUsd) && isStr(v.importedAt);
}

export function isTradeLimits(v: unknown): boolean {
  return isObj(v) && v.id === 'limits' && isCents(v.maxLossPerTradeCents) && isCents(v.maxDailyLossCents)
    && Number.isInteger(v.maxTradesPerDay) && (v.maxTradesPerDay as number) >= 1 && (v.maxTradesPerDay as number) <= 50
    && isClock(v.noEntriesBefore) && isClock(v.noEntriesAfter) && v.noEntriesBefore < v.noEntriesAfter && isStr(v.updatedAt);
}

function isOdds(v: unknown): boolean {
  return v === null || (isObj(v) && isFiniteNum(v.replays) && isFiniteNum(v.pTarget) && isFiniteNum(v.pStop) && isFiniteNum(v.pGreen) && isFiniteNum(v.avgR));
}

export function isTradePlan(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isIsoDay(v.day) && isStr(v.symbol) && v.symbol !== '' && isSide(v.side) && isStr(v.setup) && isStr(v.entryTime)
    && isCents(v.entryCents) && isCents(v.stopCents) && isCents(v.targetCents) && isCents(v.riskPerShareCents) && v.riskPerShareCents > 0
    && isFiniteNum(v.targetR) && isOdds(v.odds) && isStr(v.importedAt);
}
