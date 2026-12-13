import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { ACCOUNT_LABELS, DECISION_LABELS, SIDE_LABELS, setupLabel } from './domain/labels';
import { buildTrades } from './domain/trades';
import { ACCOUNTS, EVENT_STATUSES, type Fill, type TradeDecision, type TradeNote, type TradePlan, type TradePortfolio } from './domain/types';

const usd = (cents: number | null) => (cents === null ? null : cents / 100);
const round = (n: number | null, d: number) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);
/** "2026-10-19T10:15:00-04:00" -> "2026-10-19 10:15" (New York time, as the skill wrote it). */
const nyTime = (at: string | null) => (at ? `${at.slice(0, 10)} ${at.slice(11, 16)}` : null);

/**
 * EJECUCIONES, PLANES, EVENTOS (rejected or failed orders) and CARTERA (last portfolio.json) as imported;
 * OPERACIONES built from the fills (paper and real never mixed), with the owner's note, setup and rate.
 */
export function tradingSheets(tables: BackupTables): Record<string, SheetRows> {
  const fills = ((tables.tradeFills ?? []) as Fill[]).slice().sort((a, b) => a.account.localeCompare(b.account) || Date.parse(a.at) - Date.parse(b.at));
  const plans = ((tables.tradePlans ?? []) as TradePlan[]).slice().sort((a, b) => a.day.localeCompare(b.day) || a.symbol.localeCompare(b.symbol));
  const trades = ACCOUNTS.flatMap((acc) => buildTrades(fills.filter((f) => f.account === acc), plans).trades);
  const fillById = new Map(fills.map((f) => [f.id, f]));
  const notes = new Map(((tables.tradeNotes ?? []) as TradeNote[]).map((n) => [n.tradeId, n]));
  const decisions = ((tables.tradeDecisions ?? []) as TradeDecision[]).slice().sort((a, b) => a.account.localeCompare(b.account) || Date.parse(a.at) - Date.parse(b.at));
  const portfolios = (tables.tradePortfolios ?? []) as TradePortfolio[];
  const rateOf = (tradeId: string) => notes.get(tradeId)?.eurPerUsd ?? fillById.get(tradeId)?.eurPerUsd ?? null;

  return {
    OPERACIONES: trades.map((t) => ({
      Cuenta: ACCOUNT_LABELS[t.account],
      Símbolo: t.symbol,
      Estado: t.pnlCents === null ? 'Abierta' : 'Cerrada',
      'Entrada (Nueva York)': nyTime(t.openedAt),
      'Salida (Nueva York)': nyTime(t.closedAt),
      Acciones: t.qty,
      'Precio medio entrada USD': usd(t.avgEntryCents),
      'Precio medio salida USD': usd(t.avgExitCents),
      'Coste USD': usd(t.costCents),
      'Resultado USD': usd(t.pnlCents),
      R: round(t.r, 2),
      Setup: notes.get(t.id)?.setup ? setupLabel(notes.get(t.id)!.setup) : t.plan ? setupLabel(t.plan.setup) : null,
      'Cambio EUR/USD': rateOf(t.id),
      'Resultado EUR': t.pnlCents === null || rateOf(t.id) === null ? null : round((t.pnlCents / 100) * rateOf(t.id)!, 2),
      Nota: notes.get(t.id)?.note || null,
      Origen: fillById.get(t.id)?.source === 'manual' ? 'A mano' : 'Skill',
    })),
    EJECUCIONES: fills.map((f) => ({
      Cuenta: ACCOUNT_LABELS[f.account],
      Día: f.day,
      'Hora (Nueva York)': f.at.slice(11, 16),
      Símbolo: f.symbol,
      Lado: SIDE_LABELS[f.side],
      Acciones: f.qty,
      'Precio USD': usd(f.priceCents),
      'Importe USD': round((f.qty * f.priceCents) / 100, 2),
      'Cambio EUR/USD': f.eurPerUsd,
      Origen: f.source === 'manual' ? 'A mano' : 'Skill',
      Importada: f.importedAt.slice(0, 10),
      ID: f.id,
    })),
    PLANES: plans.map((p) => ({
      Día: p.day,
      Símbolo: p.symbol,
      Lado: SIDE_LABELS[p.side],
      Setup: setupLabel(p.setup),
      'Hora de entrada': p.entryTime || null,
      'Entrada USD': usd(p.entryCents),
      'Stop USD': usd(p.stopCents),
      'Objetivo USD': usd(p.targetCents),
      'Riesgo por acción USD': usd(p.riskPerShareCents),
      'Objetivo (R)': p.targetR,
      'Prob. objetivo': round(p.odds?.pTarget ?? null, 3),
      'Prob. stop': round(p.odds?.pStop ?? null, 3),
      'Prob. en verde': round(p.odds?.pGreen ?? null, 3),
      'R medio simulado': round(p.odds?.avgR ?? null, 3),
      ID: p.id,
    })),
    EVENTOS: decisions.filter((d) => EVENT_STATUSES.includes(d.status)).map((d) => ({
      Cuenta: ACCOUNT_LABELS[d.account],
      Día: d.day,
      'Hora (Nueva York)': d.at.slice(11, 16),
      Estado: DECISION_LABELS[d.status],
      Símbolo: d.symbol || null,
      Lado: d.side ? SIDE_LABELS[d.side] : null,
      Acciones: d.qty,
      'Pérdida máxima USD': usd(d.maxLossCents),
      Orden: d.text || null,
      ID: d.id,
    })),
    CARTERA: portfolios.flatMap((p) => [
      { Cuenta: ACCOUNT_LABELS[p.account], Concepto: 'Efectivo', Acciones: null, 'Coste USD': usd(p.cashCents), 'Cambio EUR/USD': p.eurPerUsd, Importada: p.importedAt.slice(0, 10) },
      ...p.positions.map((pos) => ({
        Cuenta: ACCOUNT_LABELS[p.account], Concepto: pos.symbol, Acciones: pos.shares, 'Coste USD': usd(pos.costCents), 'Cambio EUR/USD': p.eurPerUsd, Importada: p.importedAt.slice(0, 10),
      })),
    ]),
  };
}
