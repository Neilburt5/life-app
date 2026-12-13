import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { fillIds, type FillDraft, type PlanDraft, planId } from '../domain/skillFiles';
import type { IsoDay } from '../../../shared/dates';
import { FINANCE_INVESTMENT_ID, tradingInvestment } from '../domain/finance';
import type { Fill, TradeAccount, TradePlan, UsdCents } from '../domain/types';

const RATE_KEY = 'trading.eurPerUsd';

export function createTradingRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  return {
    db,

    /** Adds the fills that are not there yet; never changes or removes any. `eurPerUsd`: the rate typed at import. */
    async importFills(drafts: FillDraft[], account: TradeAccount, eurPerUsd: number | null = null): Promise<{ added: number; existing: number }> {
      const ids = fillIds(drafts, account);
      const importedAt = nowIso();
      return db.transaction('rw', db.tradeFills, async () => {
        const have = await db.tradeFills.bulkGet(ids);
        const fresh: Fill[] = drafts.flatMap((d, i) => (have[i] ? [] : [{ ...d, id: ids[i], account, source: 'skill' as const, eurPerUsd, importedAt }]));
        await db.tradeFills.bulkAdd(fresh);
        return { added: fresh.length, existing: drafts.length - fresh.length };
      });
    },

    /** A plan again (same day, symbol, side and entry time) is updated; simulated odds already there are kept. */
    async importPlan(draft: PlanDraft): Promise<'added' | 'updated'> {
      const id = planId(draft);
      return db.transaction('rw', db.tradePlans, async () => {
        const old = await db.tradePlans.get(id);
        const plan: TradePlan = { ...draft, id, odds: draft.odds ?? old?.odds ?? null, importedAt: old?.importedAt ?? nowIso() };
        await db.tradePlans.put(plan);
        return old ? 'updated' : 'added';
      });
    },

    /**
     * Writes the real account into Finanzas → Patrimonio as "Trading (real)" and remembers the rate
     * (device-local). `investedCents` is only needed the first time; later the Finanzas value is kept.
     */
    async syncFinance(input: { investedCents: number | null; pnlUsdCents: UsdCents; eurPerUsd: number; today: IsoDay }) {
      return db.transaction('rw', db.financeInvestments, db.meta, async () => {
        const existing = await db.financeInvestments.get(FINANCE_INVESTMENT_ID);
        const inv = tradingInvestment(existing, { ...input, nowIso: nowIso() });
        await db.financeInvestments.put(inv);
        await db.meta.put({ key: RATE_KEY, value: input.eurPerUsd });
        return inv;
      });
    },

    async lastRate(): Promise<number | null> {
      const v = (await db.meta.get(RATE_KEY))?.value;
      return typeof v === 'number' && v > 0 ? v : null;
    },

    /** Removes every fill of one account (e.g. to start the paper journal again). */
    async clearAccount(account: TradeAccount): Promise<number> {
      return db.tradeFills.where('account').equals(account).delete();
    },
  };
}

export type TradingRepository = ReturnType<typeof createTradingRepository>;
export const tradingRepo = createTradingRepository(defaultDb);
