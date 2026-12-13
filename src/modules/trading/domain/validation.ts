import { isIsoDay } from '../../../shared/dates';
import { ACCOUNTS, type TradeAccount } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isCents = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isSide = (v: unknown) => v === 'buy' || v === 'sell';

export const isAccount = (v: unknown): v is TradeAccount => ACCOUNTS.includes(v as TradeAccount);

export function isFill(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isAccount(v.account) && isIsoDay(v.day) && isStr(v.at) && !Number.isNaN(Date.parse(v.at))
    && isStr(v.symbol) && v.symbol !== '' && isSide(v.side) && isPos(v.qty) && isCents(v.priceCents) && v.priceCents > 0 && isStr(v.importedAt);
}

function isOdds(v: unknown): boolean {
  return v === null || (isObj(v) && isFiniteNum(v.replays) && isFiniteNum(v.pTarget) && isFiniteNum(v.pStop) && isFiniteNum(v.pGreen) && isFiniteNum(v.avgR));
}

export function isTradePlan(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isIsoDay(v.day) && isStr(v.symbol) && v.symbol !== '' && isSide(v.side) && isStr(v.setup) && isStr(v.entryTime)
    && isCents(v.entryCents) && isCents(v.stopCents) && isCents(v.targetCents) && isCents(v.riskPerShareCents) && v.riskPerShareCents > 0
    && isFiniteNum(v.targetR) && isOdds(v.odds) && isStr(v.importedAt);
}
