import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { fillIds, type FillDraft, type PlanDraft, planId } from '../domain/skillFiles';
import type { Fill, TradeAccount, TradePlan } from '../domain/types';

export function createTradingRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  return {
    db,

    /** Adds the fills that are not there yet; never changes or removes any. */
    async importFills(drafts: FillDraft[], account: TradeAccount): Promise<{ added: number; existing: number }> {
      const ids = fillIds(drafts, account);
      const importedAt = nowIso();
      return db.transaction('rw', db.tradeFills, async () => {
        const have = await db.tradeFills.bulkGet(ids);
        const fresh: Fill[] = drafts.flatMap((d, i) => (have[i] ? [] : [{ ...d, id: ids[i], account, importedAt }]));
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

    /** Removes every fill of one account (e.g. to start the paper journal again). */
    async clearAccount(account: TradeAccount): Promise<number> {
      return db.tradeFills.where('account').equals(account).delete();
    },
  };
}

export type TradingRepository = ReturnType<typeof createTradingRepository>;
export const tradingRepo = createTradingRepository(defaultDb);
