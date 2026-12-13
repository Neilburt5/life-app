import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { decisionIds, fillIds, type DecisionDraft, type FillDraft, type PlanDraft, planId, type PortfolioDraft } from '../domain/skillFiles';
import type { IsoDay } from '../../../shared/dates';
import { FINANCE_INVESTMENT_ID, tradingInvestment } from '../domain/finance';
import type { Fill, TradeAccount, TradeDecision, TradePlan, TradePortfolio, UsdCents } from '../domain/types';

const RATE_KEY = 'trading.eurPerUsd';

export function createTradingRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  return {
    db,

    /** Adds the fills that are not there yet; never changes or removes any. `eurPerUsd`: the rate typed at import. */
    async importFills(drafts: FillDraft[], account: TradeAccount, eurPerUsd: number | null = null): Promise<{ added: number; existing: number }> {
      const ids = fillIds(drafts, account);
      const importedAt = nowIso();
      return db.transaction('rw', db.tradeFills, db.meta, async () => {
        const have = await db.tradeFills.bulkGet(ids);
        const fresh: Fill[] = drafts.flatMap((d, i) => (have[i] ? [] : [{ ...d, id: ids[i], account, source: 'skill' as const, eurPerUsd, importedAt }]));
        await db.tradeFills.bulkAdd(fresh);
        if (eurPerUsd !== null) await db.meta.put({ key: RATE_KEY, value: eurPerUsd });
        return { added: fresh.length, existing: drafts.length - fresh.length };
      });
    },

    /** Adds the decisions (approvals, events) that are not there yet. */
    async importDecisions(drafts: DecisionDraft[], account: TradeAccount): Promise<{ added: number; events: number }> {
      const ids = decisionIds(drafts, account);
      const importedAt = nowIso();
      return db.transaction('rw', db.tradeDecisions, async () => {
        const have = await db.tradeDecisions.bulkGet(ids);
        const fresh: TradeDecision[] = drafts.flatMap((d, i) => (have[i] ? [] : [{ ...d, id: ids[i], account, importedAt }]));
        await db.tradeDecisions.bulkAdd(fresh);
        return { added: fresh.length, events: fresh.filter((d) => d.status === 'declined' || d.status === 'denied' || d.status === 'failed').length };
      });
    },

    /** Keeps only the last portfolio.json of each account; remembers the rate. */
    async importPortfolio(draft: PortfolioDraft, account: TradeAccount, eurPerUsd: number): Promise<TradePortfolio> {
      const portfolio: TradePortfolio = { ...draft, account, eurPerUsd, importedAt: nowIso() };
      await db.transaction('rw', db.tradePortfolios, db.meta, async () => {
        await db.tradePortfolios.put(portfolio);
        await db.meta.put({ key: RATE_KEY, value: eurPerUsd });
      });
      return portfolio;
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

    /** Removes every fill and decision of one account (e.g. to start the paper journal again). Returns the fills removed. */
    async clearAccount(account: TradeAccount): Promise<number> {
      return db.transaction('rw', db.tradeFills, db.tradeDecisions, async () => {
        await db.tradeDecisions.where('account').equals(account).delete();
        return db.tradeFills.where('account').equals(account).delete();
      });
    },
  };
}

export type TradingRepository = ReturnType<typeof createTradingRepository>;
export const tradingRepo = createTradingRepository(defaultDb);
