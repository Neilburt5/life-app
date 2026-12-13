import { describe, expect, it } from 'vitest';
import { fillIds, parseSkillFile } from '../../src/modules/trading/domain/skillFiles';
import { bySetup, equityCurve, summarize } from '../../src/modules/trading/domain/stats';
import { buildTrades, dayPnl, openTrades, tradesByDay } from '../../src/modules/trading/domain/trades';
import { formatR, formatUsdSigned, toUsdCents } from '../../src/modules/trading/domain/money';
import { brokerJson, fill, plan, planJson, timemachineJson } from './fixtures';

describe('parseSkillFile', () => {
  it('reads the filled records of broker.json and suggests the account', () => {
    const r = parseSkillFile(brokerJson());
    if (!r.ok || r.file.kind !== 'broker') throw new Error('expected broker');
    expect(r.file.fills).toHaveLength(6);
    expect(r.file.fills[0]).toEqual({ day: '2026-10-19', at: '2026-10-19T10:16:00-04:00', symbol: 'TSLA', side: 'buy', qty: 8, priceCents: 36420 });
    expect(r.file.fills[5].priceCents).toBe(40001); // sub-penny rounded
    expect(r.file).toMatchObject({ suggested: 'paper', mixed: false, skipped: 1 });
    const real = parseSkillFile(brokerJson(false));
    expect(real.ok && real.file.kind === 'broker' && real.file.suggested).toBe('real');
  });

  it('flags a file with paper and real approvals', () => {
    const doc = JSON.parse(brokerJson());
    doc.orders.push({ ...doc.orders[0], paper: false });
    const r = parseSkillFile(JSON.stringify(doc));
    expect(r.ok && r.file.kind === 'broker' && [r.file.suggested, r.file.mixed]).toEqual([null, true]);
  });

  it('reads plan.json and timemachine.json as plans', () => {
    const p = parseSkillFile(planJson);
    expect(p.ok && p.file.kind === 'plan' && p.file.plan).toEqual({
      day: '2026-10-19', symbol: 'TSLA', side: 'buy', setup: 'orb', entryTime: '10:15 AM', entryCents: 36420, stopCents: 35832,
      targetCents: 37600, riskPerShareCents: 588, targetR: 2, odds: null,
    });
    const t = parseSkillFile(timemachineJson);
    expect(t.ok && t.file.kind === 'plan' && t.file.plan.odds).toEqual({ replays: 10000, pTarget: 0.31, pStop: 0.22, pGreen: 0.58, avgR: 0.21 });
  });

  it('explains other files', () => {
    expect(parseSkillFile('{')).toEqual({ ok: false, error: 'El archivo no es un JSON válido.' });
    expect(parseSkillFile(JSON.stringify({ created_by: 'trader-budget', orders: [] }))).toMatchObject({ ok: false, error: expect.stringContaining('broker.json') });
    expect(parseSkillFile(JSON.stringify({ cash: 5000, positions: [] }))).toMatchObject({ ok: false, error: expect.stringContaining('broker.json') });
    expect(parseSkillFile(JSON.stringify([1]))).toMatchObject({ ok: false });
    expect(parseSkillFile(JSON.stringify({ created_by: 'trader-exit', symbol: 'X' }))).toMatchObject({ ok: false });
  });
});

describe('fillIds', () => {
  it('is stable per account and numbers identical fills', () => {
    const d = { day: '2026-10-19', at: '2026-10-19T10:00:00-04:00', symbol: 'A', side: 'buy' as const, qty: 1, priceCents: 100 };
    const ids = fillIds([d, d], 'paper');
    expect(ids[0]).not.toBe(ids[1]);
    expect(fillIds([d, d], 'paper')).toEqual(ids);
    expect(fillIds([d], 'real')[0]).not.toBe(ids[0]);
  });
});

describe('buildTrades', () => {
  it('pairs buys and sells flat to flat, with partial exits and open positions', () => {
    const fills = [
      fill({ at: '2026-10-19T10:00:00-04:00', qty: 8, priceCents: 36420 }),
      fill({ at: '2026-10-19T11:00:00-04:00', side: 'sell', qty: 8, priceCents: 37004 }),
      fill({ day: '2026-10-20', at: '2026-10-20T10:00:00-04:00', symbol: 'AAPL', qty: 10, priceCents: 20000 }),
      fill({ day: '2026-10-20', at: '2026-10-20T10:30:00-04:00', symbol: 'AAPL', side: 'sell', qty: 4, priceCents: 19850 }),
      fill({ day: '2026-10-20', at: '2026-10-20T10:31:00-04:00', symbol: 'AAPL', side: 'sell', qty: 6, priceCents: 19700 }),
      fill({ day: '2026-10-20', at: '2026-10-20T11:00:00-04:00', symbol: 'MSFT', qty: 2, priceCents: 40001 }),
    ];
    const { trades, orphanSells } = buildTrades(fills.reverse(), [plan({ riskPerShareCents: 588 })]);
    expect(orphanSells).toBe(0);
    expect(trades.map((t) => [t.symbol, t.pnlCents])).toEqual([['TSLA', 4672], ['AAPL', -2400], ['MSFT', null]]);
    expect(trades[0].r).toBeCloseTo(4672 / (588 * 8));
    expect(trades[0].plan?.setup).toBe('orb');
    expect(trades[1]).toMatchObject({ avgEntryCents: 20000, avgExitCents: 19760, exitDay: '2026-10-20', r: null, fillIds: expect.any(Array) });
    expect(trades[2]).toMatchObject({ openQty: 2, exitDay: null, closedAt: null, r: null });
    expect(openTrades(trades)).toHaveLength(1);
    expect(dayPnl(trades, '2026-10-20')).toEqual({ pnlCents: -2400, count: 1 });
    expect(tradesByDay(trades).map((d) => [d.day, d.pnlCents])).toEqual([['2026-10-20', -2400], ['2026-10-19', 4672]]);
  });

  it('counts sells with nothing held and starts a new trade after flat', () => {
    const { trades, orphanSells } = buildTrades([
      fill({ at: '2026-10-19T09:40:00-04:00', side: 'sell', qty: 3 }),
      fill({ at: '2026-10-19T10:00:00-04:00', qty: 1, priceCents: 100 }),
      fill({ at: '2026-10-19T10:10:00-04:00', side: 'sell', qty: 2, priceCents: 110 }),
      fill({ at: '2026-10-19T10:20:00-04:00', qty: 1, priceCents: 100 }),
      fill({ at: '2026-10-19T10:30:00-04:00', side: 'sell', qty: 1, priceCents: 90 }),
    ]);
    expect(orphanSells).toBe(2);
    expect(trades.map((t) => t.pnlCents)).toEqual([10, -10]);
  });

  it('handles fractional shares', () => {
    const { trades } = buildTrades([fill({ qty: 0.1, priceCents: 33333 }), fill({ at: '2026-10-19T11:00:00-04:00', side: 'sell', qty: 0.1, priceCents: 34444 })]);
    expect(trades[0]).toMatchObject({ pnlCents: 111, openQty: 0, qty: 0.1 });
  });
});

describe('stats', () => {
  const trades = buildTrades([
    fill({ qty: 1, priceCents: 1000 }), fill({ at: '2026-10-19T10:10:00-04:00', side: 'sell', qty: 1, priceCents: 1300 }),
    fill({ at: '2026-10-19T10:20:00-04:00', qty: 1, priceCents: 1000 }), fill({ at: '2026-10-19T10:30:00-04:00', side: 'sell', qty: 1, priceCents: 900 }),
    fill({ day: '2026-10-20', at: '2026-10-20T10:00:00-04:00', symbol: 'X', qty: 1, priceCents: 1000 }),
    fill({ day: '2026-10-20', at: '2026-10-20T10:10:00-04:00', symbol: 'X', side: 'sell', qty: 1, priceCents: 1000 }),
    fill({ day: '2026-10-21', at: '2026-10-21T10:00:00-04:00', symbol: 'Y', qty: 1, priceCents: 1000 }),
  ], [plan({ riskPerShareCents: 100 })]).trades;

  it('summarizes closed trades', () => {
    expect(summarize(trades)).toMatchObject({
      count: 3, wins: 1, losses: 1, winRate: 0.5, pnlCents: 200, avgWinCents: 300, avgLossCents: -100, profitFactor: 3,
      expectancyCents: 67, withR: 2, bestCents: 300, worstCents: -100,
    });
    expect(summarize(trades).avgR).toBeCloseTo(1);
    expect(summarize([])).toMatchObject({ count: 0, winRate: null, profitFactor: null, avgR: null, bestCents: null });
  });

  it('groups by setup and builds the equity curve', () => {
    expect(bySetup(trades).map((r) => [r.setup, r.summary.count, r.summary.pnlCents])).toEqual([['orb', 2, 200], ['', 1, 0]]);
    expect(equityCurve(trades)).toEqual([{ day: '2026-10-19', pnlCents: 200, totalCents: 200 }, { day: '2026-10-20', pnlCents: 0, totalCents: 200 }]);
  });
});

describe('money', () => {
  it('formats USD and R', () => {
    expect(toUsdCents(364.2)).toBe(36420);
    expect(formatUsdSigned(4672).replace(/\s/g, ' ')).toBe('+46,72 US$');
    expect(formatUsdSigned(-1600).replace(/\s/g, ' ')).toBe('−16,00 US$');
    expect(formatR(0.994)).toBe('+0,99 R');
    expect(formatR(-1)).toBe('−1,00 R');
    expect(formatR(-0.001)).toBe('0,00 R');
  });
});

describe('finance link', () => {
  it('parses a rate', async () => {
    const { parseRate } = await import('../../src/modules/trading/domain/finance');
    expect(parseRate('0,92')).toBe(0.92);
    expect(parseRate(' 1.1 ')).toBe(1.1);
    expect(parseRate('0')).toBeNull();
    expect(parseRate('abc')).toBeNull();
    expect(parseRate('11')).toBeNull();
  });
});
