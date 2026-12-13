import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { ACCOUNT_LABELS, SIDE_LABELS, setupLabel } from './domain/labels';
import { buildTrades } from './domain/trades';
import { ACCOUNTS, type Fill, type TradePlan } from './domain/types';

const usd = (cents: number | null) => (cents === null ? null : cents / 100);
const round = (n: number | null, d: number) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);
/** "2026-10-19T10:15:00-04:00" -> "2026-10-19 10:15" (New York time, as the skill wrote it). */
const nyTime = (at: string | null) => (at ? `${at.slice(0, 10)} ${at.slice(11, 16)}` : null);

/** EJECUCIONES and PLANES as imported; OPERACIONES built from them (paper and real never mixed). */
export function tradingSheets(tables: BackupTables): Record<string, SheetRows> {
  const fills = ((tables.tradeFills ?? []) as Fill[]).slice().sort((a, b) => a.account.localeCompare(b.account) || Date.parse(a.at) - Date.parse(b.at));
  const plans = ((tables.tradePlans ?? []) as TradePlan[]).slice().sort((a, b) => a.day.localeCompare(b.day) || a.symbol.localeCompare(b.symbol));
  const trades = ACCOUNTS.flatMap((acc) => buildTrades(fills.filter((f) => f.account === acc), plans).trades);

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
      Setup: t.plan ? setupLabel(t.plan.setup) : null,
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
  };
}
