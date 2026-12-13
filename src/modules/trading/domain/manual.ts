import { isIsoDay, type IsoDay } from '../../../shared/dates';
import { madridToNy, nyDay } from './time';
import type { Fill, TradeAccount, UsdCents } from './types';

/** A trade typed by hand (outside the skill): Madrid days and times, as the owner lives them. */
export interface ManualTradeDraft {
  account: TradeAccount;
  symbol: string;
  qty: number;
  entryDay: IsoDay;
  entryTime: string;
  entryCents: UsdCents;
  /** null: still open. */
  exit: { day: IsoDay; time: string; priceCents: UsdCents } | null;
  eurPerUsd: number | null;
}

const SYMBOL = /^[A-Z0-9.\-^]{1,12}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Spanish messages for the form; empty when valid. */
export function validateManualTrade(d: ManualTradeDraft): string[] {
  const errors: string[] = [];
  if (!SYMBOL.test(d.symbol)) errors.push('Escribe el símbolo, por ejemplo TSLA.');
  if (!(Number.isFinite(d.qty) && d.qty > 0 && d.qty <= 1_000_000)) errors.push('Las acciones tienen que ser un número mayor que 0.');
  if (!isIsoDay(d.entryDay) || !CLOCK.test(d.entryTime)) errors.push('Pon el día y la hora de entrada.');
  if (!(Number.isInteger(d.entryCents) && d.entryCents > 0)) errors.push('Pon el precio de entrada.');
  if (d.exit) {
    if (!isIsoDay(d.exit.day) || !CLOCK.test(d.exit.time)) errors.push('Pon el día y la hora de salida.');
    else if (`${d.exit.day}T${d.exit.time}` <= `${d.entryDay}T${d.entryTime}`) errors.push('La salida tiene que ser después de la entrada.');
    if (!(Number.isInteger(d.exit.priceCents) && d.exit.priceCents > 0)) errors.push('Pon el precio de salida.');
  }
  if (d.eurPerUsd !== null && !(d.eurPerUsd > 0 && d.eurPerUsd <= 10)) errors.push('Escribe el cambio como 0,92.');
  return errors;
}

/** The buy (and sell) fills of a manual trade; ids `manual|<key>|in` and `…|out`. The trade id is the buy's id. */
export function manualFills(d: ManualTradeDraft, key: string, importedAt: string): Fill[] {
  const at = madridToNy(d.entryDay, d.entryTime);
  const base = { account: d.account, symbol: d.symbol, qty: Math.round(d.qty * 1e6) / 1e6, source: 'manual' as const, eurPerUsd: d.eurPerUsd, importedAt };
  const fills: Fill[] = [{ ...base, id: `manual|${key}|in`, day: nyDay(at), at, side: 'buy', priceCents: d.entryCents }];
  if (d.exit) {
    const out = madridToNy(d.exit.day, d.exit.time);
    fills.push({ ...base, id: `manual|${key}|out`, day: nyDay(out), at: out, side: 'sell', priceCents: d.exit.priceCents });
  }
  return fills;
}

/** The setups already used (notes and plans), most used first, for the setup chips. "ORB" and "orb" are one. */
export function knownSetups(setups: string[]): string[] {
  const counts = new Map<string, { name: string; n: number }>();
  for (const raw of setups) {
    const s = raw.trim();
    if (!s) continue;
    const key = s.toLowerCase();
    const c = counts.get(key);
    if (c) c.n += 1;
    else counts.set(key, { name: s, n: 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((c) => c.name);
}
