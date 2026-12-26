import { changeJournal } from './changeJournal';
import { syncTracker, type SyncMark } from './syncTracker';
import Dexie, { type Table } from 'dexie';
import type { Account, Investment, MerchantRule, Subscription, Transaction } from '../modules/finance/domain/types';
import type { Habit, HabitLog } from '../modules/habits/domain/types';
import type { Card as ZhCard, Deck as ZhDeck, Note as ZhNote, ReviewLog as ZhReviewLog } from '../modules/chinese/domain/types';
import type { StrokeEntry } from '../modules/chinese/domain/strokes';
import type { HealthDay } from '../modules/health/domain/types';
import type { NutritionDay, NutritionGoal, SavedMeal } from '../modules/nutrition/domain/types';
import type { Fill as TradeFill, TradeDecision, TradeLimits, TradeNote, TradePlan, TradePortfolio } from '../modules/trading/domain/types';
import type { GuitarSession } from '../modules/guitar/domain/practice';
import type { BodyWeight, CustomExercise, Meal, ProgressPhoto, Routine, Workout } from '../modules/training/domain/types';

export const DB_NAME = 'life-app';

/** Device-local settings and bookkeeping (e.g. last backup date). Not part of the backup. */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/** The single database for every module. Module tables carry the module name as prefix. */
export class LifeDatabase extends Dexie {
  meta!: Table<MetaEntry, string>;
  financeAccounts!: Table<Account, string>;
  financeTransactions!: Table<Transaction, string>;
  financeSubscriptions!: Table<Subscription, string>;
  financeInvestments!: Table<Investment, string>;
  financeMerchantRules!: Table<MerchantRule, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  exercises!: Table<CustomExercise, string>;
  routines!: Table<Routine, string>;
  workouts!: Table<Workout, string>;
  bodyWeights!: Table<BodyWeight, string>;
  progressPhotos!: Table<ProgressPhoto, string>;
  meals!: Table<Meal, string>;
  zhDecks!: Table<ZhDeck, string>;
  zhNotes!: Table<ZhNote, string>;
  zhCards!: Table<ZhCard, string>;
  zhReviews!: Table<ZhReviewLog, string>;
  tradeFills!: Table<TradeFill, string>;
  tradePlans!: Table<TradePlan, string>;
  savedMeals!: Table<SavedMeal, string>;
  nutritionDays!: Table<NutritionDay, string>;
  nutritionSettings!: Table<NutritionGoal, string>;
  tradeDecisions!: Table<TradeDecision, string>;
  tradeNotes!: Table<TradeNote, string>;
  tradePortfolios!: Table<TradePortfolio, string>;
  tradeSettings!: Table<TradeLimits, string>;
  healthDays!: Table<HealthDay, string>;
  /** Stroke data cache (phase 13). Not user data: not in the backup, fetched again if missing. */
  zhStrokes!: Table<StrokeEntry, string>;
  /** Sync marks per row (phase 19). Device-local bookkeeping: not in the backup. */
  syncState!: Table<SyncMark, string>;
  guitarSessions!: Table<GuitarSession, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    // Schema changes always add a new version(n) block; never edit an existing one.
    // Every new table or field must also be added to its module's backup tables and Excel sheets.
    this.version(1).stores({
      meta: 'key',
    });
    // v2 (phase 1): Finanzas, migrated from finance-tracker (its v2 indexes).
    this.version(2).stores({
      financeAccounts: 'id, kind',
      financeTransactions: 'id, date, accountId, toAccountId, category, subscriptionId, importKey',
      financeSubscriptions: 'id, nextCharge',
      financeInvestments: 'id',
      financeMerchantRules: 'merchant',
    });
    // v3 (phase 2): Hábitos. habitLogs id = `${habitId}|${day}`.
    this.version(3).stores({
      habits: 'id',
      habitLogs: 'id, habitId, day',
    });
    // v4 (phase 3): Entreno. `exercises` holds only own exercises (the library ships with the app).
    this.version(4).stores({
      exercises: 'id',
      routines: 'id',
      workouts: 'id, status, day, routineId',
      bodyWeights: 'day',
    });
    // v5 (phase 3): progress photos and meals (photos as Blobs).
    this.version(5).stores({
      progressPhotos: 'id, day',
      meals: 'id, day',
    });
    // v6 (phase 4): Chino. zhCards id = `${noteId}|${direction}`; zhReviews keep history after deletes.
    this.version(6).stores({
      zhDecks: 'id',
      zhNotes: 'id, deckId',
      zhCards: 'id, noteId, deckId',
      zhReviews: 'id, cardId, day',
    });
    // v7 (phase 6): Inversiones. Fills imported from day-trader-skill; trades are derived, never stored.
    this.version(7).stores({
      tradeFills: 'id, account, day',
      tradePlans: 'id, day',
    });
    // v8 (phase 8): Nutrición. Meals gain kcal and protein (existing rows get null); saved meals, complete days, goals.
    this.version(8)
      .stores({
        savedMeals: 'id',
        nutritionDays: 'day',
        nutritionSettings: 'id',
      })
      .upgrade((tx) =>
        tx.table('meals').toCollection().modify((m: Record<string, unknown>) => {
          if (m.kcal === undefined) m.kcal = null;
          if (m.proteinG === undefined) m.proteinG = null;
        }),
      );
    // v9 (phase 9): habits gain `source` (auto-tick; existing habits get null) and the 'limit' kind. No new index.
    this.version(9)
      .stores({})
      .upgrade((tx) =>
        tx.table('habits').toCollection().modify((h: Record<string, unknown>) => {
          if (h.source === undefined) h.source = null;
        }),
      );
    // v10 (phase 10): Inversiones v2. Fills gain source and eurPerUsd; decisions (events + approvals with max loss),
    // per-trade notes, the last portfolio.json per account, discipline limits.
    this.version(10)
      .stores({
        tradeDecisions: 'id, account, day',
        tradeNotes: 'tradeId',
        tradePortfolios: 'account',
        tradeSettings: 'id',
      })
      .upgrade((tx) =>
        tx.table('tradeFills').toCollection().modify((f: Record<string, unknown>) => {
          if (f.source === undefined) f.source = 'skill';
          if (f.eurPerUsd === undefined) f.eurPerUsd = null;
        }),
      );
    // v11 (phase 11): Salud. One row per day from the Shortcuts file salud.txt. Habits gain the 'steps' source (no change needed).
    this.version(11).stores({
      healthDays: 'day',
    });
    // v12 (phase 13): Chino notes gain `origin` (free text; existing notes get '').
    this.version(12).stores({}).upgrade((tx) =>
      tx.table('zhNotes').toCollection().modify((n: Record<string, unknown>) => {
        if (n.origin === undefined) n.origin = '';
      }),
    );
    // v13 (phase 13): cache of stroke data per character for writing practice (not backed up).
    this.version(13).stores({
      zhStrokes: 'char',
    });
    // v14 (phase 19): sync marks, one per synced row (stamp of its last change, sent or not). Not backed up.
    this.version(14).stores({
      syncState: 'id, dirty',
    });
    // v15 (phase 20): guitar chord-change rounds.
    this.version(15).stores({
      guitarSessions: 'id, day',
    });
    // Undo for deletes (T82): notes how rows looked before an action run under recordChanges.
    this.use(changeJournal);
    // Sync (T92): marks every row a write touches, to send it to the owner's other devices.
    this.use(syncTracker(this));
  }
}

export const db = new LifeDatabase();
