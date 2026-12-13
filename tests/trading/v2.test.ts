import { describe, expect, it } from 'vitest';
import { discipline, maxDrawdown, periodRange, tradesIn } from '../../src/modules/trading/domain/discipline';
import { bySetup } from '../../src/modules/trading/domain/stats';
import { madridOffset, madridToNy, nyClock, nyDay, nyOffset, toMadrid } from '../../src/modules/trading/domain/time';
import { buildTrades, type Trade } from '../../src/modules/trading/domain/trades';
import { DEFAULT_LIMITS, type TradeDecision, type TradeNote } from '../../src/modules/trading/domain/types';
import { fill, plan } from './fixtures';

const approval = (over: Partial<TradeDecision>): TradeDecision => ({
  id: `a-${Math.random()}`, account: 'paper', day: '2026-10-19', at: '2026-10-19T10:10:00-04:00', status: 'approved', symbol: 'TSLA', side: 'buy', qty: 8,
  maxLossCents: 4000, stopCents: 35832, text: '', importedAt: 'x', ...over,
});
const note = (over: Partial<TradeNote>): TradeNote => ({ tradeId: '', note: '', setup: '', eurPerUsd: null, maxLossCents: null, updatedAt: 'x', ...over });

/** A closed round trip: buy at `at`, sell an hour later, P&L = pnl cents (1 share). */
function trip(id: string, at: string, pnl: number, over: Partial<Parameters<typeof fill>[0]> = {}) {
  const day = at.slice(0, 10);
  const later = `${day}T${String(Number(at.slice(11, 13)) + 1).padStart(2, '0')}${at.slice(13)}`;
  return [fill({ id, day, at, priceCents: 10000, ...over }), fill({ id: `${id}-s`, day, at: later, side: 'sell', priceCents: 10000 + pnl, ...over })];
}

describe('New York and Madrid times', () => {
  it('knows when each side changes the clock', () => {
    expect(nyOffset(Date.UTC(2026, 2, 8, 6, 59))).toBe(-300); // US: Sunday 8 March 2026, 02:00 EST
    expect(nyOffset(Date.UTC(2026, 2, 8, 7, 0))).toBe(-240);
    expect(nyOffset(Date.UTC(2026, 10, 1, 5, 59))).toBe(-240); // US: Sunday 1 November 2026
    expect(nyOffset(Date.UTC(2026, 10, 1, 6, 0))).toBe(-300);
    expect(madridOffset(Date.UTC(2026, 2, 29, 0, 59))).toBe(60); // EU: Sunday 29 March 2026, 01:00 UTC
    expect(madridOffset(Date.UTC(2026, 2, 29, 1, 0))).toBe(120);
    expect(madridOffset(Date.UTC(2026, 9, 25, 1, 0))).toBe(60); // EU: Sunday 25 October 2026
  });

  it('shows New York times in Madrid, 6 h apart, or 5 h in the weeks between the changes', () => {
    expect(toMadrid('2026-10-19T10:15:00-04:00')).toEqual({ day: '2026-10-19', time: '16:15' });
    expect(toMadrid('2026-03-16T10:00:00-04:00')).toEqual({ day: '2026-03-16', time: '15:00' }); // US already in summer time, Spain not
    expect(toMadrid('2026-10-27T10:00:00-04:00')).toEqual({ day: '2026-10-27', time: '15:00' }); // Spain back to winter, US not yet
    expect(toMadrid('2026-12-11T15:55:00-05:00')).toEqual({ day: '2026-12-11', time: '21:55' });
    expect(toMadrid('2026-10-19T10:15')).toEqual({ day: '2026-10-19', time: '16:15' }); // no offset = New York
    expect(nyClock('2026-10-19T16:15:00+02:00')).toBe('10:15');
    expect(nyDay('2026-10-20T01:00:00+02:00')).toBe('2026-10-19');
  });

  it('turns a Madrid time typed by hand into New York time', () => {
    expect(madridToNy('2026-10-19', '16:15')).toBe('2026-10-19T10:15:00-04:00');
    expect(madridToNy('2026-03-16', '15:00')).toBe('2026-03-16T10:00:00-04:00');
    expect(madridToNy('2026-12-11', '21:55')).toBe('2026-12-11T15:55:00-05:00');
  });
});

describe('R, setup and stop from approvals, plans and notes', () => {
  const fills = trip('t1', '2026-10-19T10:15:00-04:00', 2000);

  it('R = result ÷ the approved max loss; the plan only as fallback', () => {
    const p = plan({ riskPerShareCents: 500 });
    const withApproval = buildTrades(fills, [p], { decisions: [approval({})] }).trades[0];
    expect(withApproval).toMatchObject({ maxLossCents: 4000, riskFrom: 'approval', hasStop: true, setup: 'orb', r: 0.5 });
    const planOnly = buildTrades(fills, [p]).trades[0];
    expect(planOnly).toMatchObject({ maxLossCents: 500, riskFrom: 'plan', r: 4 });
    const none = buildTrades(fills).trades[0];
    expect(none).toMatchObject({ maxLossCents: null, riskFrom: null, hasStop: false, r: null });
  });

  it('ignores approvals of another day, symbol or account, and gives each approval to one trade', () => {
    const other = [approval({ day: '2026-10-20' }), approval({ symbol: 'AAPL' }), approval({ account: 'real' }), approval({ status: 'declined' })];
    expect(buildTrades(fills, [], { decisions: other }).trades[0].approval).toBeNull();
    const two = [...fills, ...trip('t2', '2026-10-19T12:15:00-04:00', -1000)];
    const a1 = approval({ id: 'a1', at: '2026-10-19T10:10:00-04:00', maxLossCents: 4000 });
    const a2 = approval({ id: 'a2', at: '2026-10-19T12:10:00-04:00', maxLossCents: 2000 });
    const [first, second] = buildTrades(two, [], { decisions: [a2, a1] }).trades;
    expect([first.approval?.id, second.approval?.id, second.r]).toEqual(['a1', 'a2', -0.5]);
  });

  it('the note wins: setup, typed max loss and rate', () => {
    const fillsWithRate = trip('t1', '2026-10-19T10:15:00-04:00', 2000, { eurPerUsd: 0.9 });
    const t = buildTrades(fillsWithRate, [plan({})], { decisions: [approval({})], notes: [note({ tradeId: 't1', setup: 'bandera', maxLossCents: 1000, eurPerUsd: 0.95 })] }).trades[0];
    expect(t).toMatchObject({ setup: 'bandera', maxLossCents: 1000, riskFrom: 'note', r: 2, eurPerUsd: 0.95 });
    expect(buildTrades(fillsWithRate).trades[0].eurPerUsd).toBe(0.9);
    expect(bySetup([t]).map((r) => r.setup)).toEqual(['bandera']);
  });
});

describe('periods, drawdown and discipline', () => {
  const book = (): Trade[] => buildTrades([
    ...trip('a', '2026-12-07T10:00:00-05:00', 1000),
    ...trip('b', '2026-12-08T10:00:00-05:00', -600),
    ...trip('c', '2026-12-08T11:00:00-05:00', -700),
    ...trip('d', '2026-12-08T12:00:00-05:00', 300),
    ...trip('e', '2026-12-08T13:00:00-05:00', -900),
    ...trip('f', '2026-12-10T09:30:00-05:00', 2000),
    ...trip('g', '2026-11-30T15:45:00-05:00', -200),
  ], [], { decisions: [approval({ day: '2026-12-07', at: '2026-12-07T09:59:00-05:00', symbol: 'TSLA' })] }).trades;

  it('weeks run Monday to Sunday, months by calendar; offsets move back', () => {
    expect(periodRange('week', '2026-12-13')).toMatchObject({ from: '2026-12-07', to: '2026-12-13' });
    expect(periodRange('week', '2026-12-13', -1)).toMatchObject({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodRange('month', '2026-12-13')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange('month', '2026-03-05', -1)).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('all', '2026-12-13')).toMatchObject({ from: null, to: null });
    expect(tradesIn(book(), periodRange('week', '2026-12-13')).map((t) => t.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(tradesIn(book(), periodRange('week', '2026-12-13', -1)).map((t) => t.id)).toEqual(['g']);
  });

  it('max drawdown from the highest point, in the order trades closed', () => {
    expect(maxDrawdown(book())).toEqual({ cents: 1900, fromDay: '2026-12-07', toDay: '2026-12-08' });
    // -200, +1000 (high 800), -600, -700, +300, -900 (low -1100) -> 1900
    expect(maxDrawdown([])).toEqual({ cents: 0, fromDay: null, toDay: null });
    expect(maxDrawdown(buildTrades(trip('x', '2026-12-07T10:00:00-05:00', -500)).trades)).toEqual({ cents: 500, fromDay: null, toDay: '2026-12-07' });
  });

  it('discipline against the limits 5 $ / 15 $ / 3 trades, 09:45–15:30', () => {
    const d = discipline(book(), DEFAULT_LIMITS);
    expect(d.trades).toBe(7);
    expect(d.withStop).toBe(1);
    expect(d.overTradeLoss.map((t) => t.id)).toEqual(['b', 'c', 'e']);
    expect(d.daysOverLoss).toEqual([{ day: '2026-12-08', pnlCents: -1900 }]);
    expect(d.daysOverTrades).toEqual([{ day: '2026-12-08', count: 4 }]);
    expect(d.outsideWindow.map((t) => t.id)).toEqual(['g', 'f']); // 09:30 too early, 15:45 too late
  });
});

describe('setups', () => {
  it('are one whatever the case, most used first', async () => {
    const { knownSetups } = await import('../../src/modules/trading/domain/manual');
    const { setupLabel } = await import('../../src/modules/trading/domain/labels');
    expect(knownSetups(['orb', 'ORB', 'bandera', ' ', 'Orb'])).toEqual(['orb', 'bandera']);
    expect(setupLabel('ORB')).toBe('Rango de apertura');
  });
});
