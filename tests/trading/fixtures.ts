import type { Fill, TradePlan } from '../../src/modules/trading/domain/types';

/** A trader/state/broker.json as ticket.py writes it: approve, result placed + filled, then the stop/target fill. */
export const brokerJson = (paper = true) => JSON.stringify({
  orders: [
    { at: '2026-10-19T10:15:00-04:00', date: '2026-10-19', index: 1, fingerprint: 'aa', symbol: 'TSLA', side: 'buy', qty: '8', kind: 'entry',
      max_loss: 46.88, stop: 358.32, plain: 'BUY 8 TSLA', status: 'approved', reply: 'yes', paper, broker: 'alpaca' },
    { at: '2026-10-19T10:16:00-04:00', date: '2026-10-19', index: 1, fingerprint: 'aa', symbol: 'TSLA', side: 'buy', plain: 'BUY 8 TSLA', status: 'placed', qty: '8', broker_order_id: 'x' },
    { at: '2026-10-19T10:16:00-04:00', date: '2026-10-19', status: 'filled', symbol: 'TSLA', side: 'buy', qty: '8', price: 364.2, plain: 'BUY 8 TSLA at 364.20' },
    { at: '2026-10-19T11:40:00-04:00', date: '2026-10-19', status: 'filled', symbol: 'TSLA', side: 'sell', qty: '8', price: 370.04, plain: 'SELL 8 TSLA at 370.04' },
    { at: '2026-10-20T09:50:00-04:00', date: '2026-10-20', index: 1, fingerprint: 'bb', symbol: 'AAPL', side: 'buy', plain: 'BUY 10 AAPL', status: 'declined', reply: 'no' },
    { at: '2026-10-20T10:05:00-04:00', date: '2026-10-20', status: 'filled', symbol: 'AAPL', side: 'buy', qty: '10', price: 200 },
    { at: '2026-10-20T10:30:00-04:00', date: '2026-10-20', status: 'filled', symbol: 'AAPL', side: 'sell', qty: '4', price: 198.5 },
    { at: '2026-10-20T10:31:00-04:00', date: '2026-10-20', status: 'filled', symbol: 'AAPL', side: 'sell', qty: '6', price: 197 },
    { at: '2026-10-20T11:00:00-04:00', date: '2026-10-20', status: 'filled', symbol: 'MSFT', side: 'buy', qty: '2', price: 400.005 },
    { at: 'nonsense', status: 'filled', symbol: 'BAD', side: 'buy', qty: '1', price: 1 },
  ],
});

export const planJson = JSON.stringify({
  created_by: 'trader-exit', symbol: 'TSLA', side: 'buy', date: '2026-10-19', setup: 'orb', entry: 364.2, entry_time: '10:15 AM',
  interval: '5m', stop: 358.32, target: 376.0, target_r: 2.0, risk_per_share: 5.88, reward_risk: 2.0, flat_by: '15:55',
});

export const timemachineJson = JSON.stringify({
  created_by: 'trader-timemachine',
  plan: { symbol: 'TSLA', side: 'buy', date: '2026-10-19', setup: 'orb', entry: 364.2, entry_time: '10:15 AM', stop: 358.32, target: 376.0,
    risk_per_share: 5.88, target_r: 2.0 },
  mc: { replays: 10000, p_target: 0.31, p_stop: 0.22, p_neither: 0.47, p_green: 0.58, avg_R: 0.21 },
});

let n = 0;
export const fill = (over: Partial<Fill>): Fill => ({
  id: `f${++n}`, account: 'paper', day: '2026-10-19', at: '2026-10-19T10:00:00-04:00', symbol: 'TSLA', side: 'buy', qty: 1, priceCents: 10000,
  source: 'skill', eurPerUsd: null, importedAt: '2026-12-13T10:00:00.000Z', ...over,
});

export const plan = (over: Partial<TradePlan>): TradePlan => ({
  id: 'p', day: '2026-10-19', symbol: 'TSLA', side: 'buy', setup: 'orb', entryTime: '10:15 AM', entryCents: 10000, stopCents: 9900,
  targetCents: 10200, riskPerShareCents: 100, targetR: 2, odds: null, importedAt: '2026-12-13T10:00:00.000Z', ...over,
});
