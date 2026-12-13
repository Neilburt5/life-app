import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { decisionIds, fillIds, type DecisionDraft, type FillDraft, type PlanDraft, planId, type PortfolioDraft } from '../domain/skillFiles';
import type { IsoDay } from '../../../shared/dates';
import { FINANCE_INVESTMENT_ID, tradingInvestment } from '../domain/finance';
import { manualFills, type ManualTradeDraft } from '../domain/manual';
import type { Fill, TradeAccount, TradeDecision, TradeLimits, TradeNote, TradePlan, TradePortfolio, UsdCents } from '../domain/types';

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

    /**
     * Keeps only the last portfolio.json of each account; remembers the rate. A real portfolio also
     * updates "Trading (real)" in Finanzas when it is already there (adding it stays the owner's choice).
     */
    async importPortfolio(draft: PortfolioDraft, account: TradeAccount, eurPerUsd: number, today: IsoDay = clock().toISOString().slice(0, 10)): Promise<TradePortfolio> {
      const portfolio: TradePortfolio = { ...draft, account, eurPerUsd, importedAt: nowIso() };
      await db.transaction('rw', db.tradePortfolios, db.meta, db.financeInvestments, async () => {
        await db.tradePortfolios.put(portfolio);
        await db.meta.put({ key: RATE_KEY, value: eurPerUsd });
        const existing = account === 'real' ? await db.financeInvestments.get(FINANCE_INVESTMENT_ID) : undefined;
        if (existing) await db.financeInvestments.put(tradingInvestment(existing, { investedCents: null, pnlUsdCents: 0, eurPerUsd, portfolio, today, nowIso: nowIso() }));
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
      return db.transaction('rw', db.financeInvestments, db.meta, db.tradePortfolios, async () => {
        const existing = await db.financeInvestments.get(FINANCE_INVESTMENT_ID);
        const portfolio = (await db.tradePortfolios.get('real')) ?? null;
        const inv = tradingInvestment(existing, { ...input, portfolio, nowIso: nowIso() });
        await db.financeInvestments.put(inv);
        if (!portfolio) await db.meta.put({ key: RATE_KEY, value: input.eurPerUsd });
        return inv;
      });
    },

    /** The owner's note, setup, rate and max loss for one trade. An empty note is removed. */
    async saveNote(tradeId: string, data: Omit<TradeNote, 'tradeId' | 'updatedAt'>): Promise<void> {
      const clean = { note: data.note.trim().slice(0, 2000), setup: data.setup.trim().slice(0, 40), eurPerUsd: data.eurPerUsd, maxLossCents: data.maxLossCents };
      if (!clean.note && !clean.setup && clean.eurPerUsd === null && clean.maxLossCents === null) {
        await db.tradeNotes.delete(tradeId);
        return;
      }
      await db.tradeNotes.put({ tradeId, ...clean, updatedAt: nowIso() });
    },

    /** A trade typed by hand: its fills (source 'manual') and, if given, its note. Returns the trade id. */
    async addManualTrade(draft: ManualTradeDraft, extra: Omit<TradeNote, 'tradeId' | 'updatedAt' | 'eurPerUsd'>, key: string = crypto.randomUUID()): Promise<string> {
      const fills = manualFills(draft, key, nowIso());
      await db.transaction('rw', db.tradeFills, db.tradeNotes, db.meta, async () => {
        await db.tradeFills.bulkAdd(fills);
        await this.saveNote(fills[0].id, { ...extra, eurPerUsd: null });
        if (draft.eurPerUsd !== null) await db.meta.put({ key: RATE_KEY, value: draft.eurPerUsd });
      });
      return fills[0].id;
    },

    /** Closes an open manual trade (adds its sell). */
    async closeManualTrade(tradeId: string, exit: { at: string; day: string; priceCents: UsdCents }): Promise<void> {
      const buy = await db.tradeFills.get(tradeId);
      if (!buy || buy.source !== 'manual') throw new Error('Solo se pueden cerrar aquí las operaciones a mano.');
      await db.tradeFills.add({ ...buy, id: tradeId.replace(/\|in$/, '|out'), day: exit.day, at: exit.at, side: 'sell', priceCents: exit.priceCents, importedAt: nowIso() });
    },

    /** Deletes a manual trade: its fills and note. Imported trades can't be deleted one by one. */
    async deleteManualTrade(fillIds: string[], tradeId: string): Promise<void> {
      await db.transaction('rw', db.tradeFills, db.tradeNotes, async () => {
        const fills = (await db.tradeFills.bulkGet(fillIds)).filter((f): f is Fill => !!f);
        if (fills.some((f) => f.source !== 'manual')) throw new Error('Solo se pueden borrar las operaciones a mano.');
        await db.tradeFills.bulkDelete(fills.map((f) => f.id));
        await db.tradeNotes.delete(tradeId);
      });
    },

    async saveLimits(limits: Omit<TradeLimits, 'id' | 'updatedAt'>): Promise<void> {
      await db.tradeSettings.put({ ...limits, id: 'limits', updatedAt: nowIso() });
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
