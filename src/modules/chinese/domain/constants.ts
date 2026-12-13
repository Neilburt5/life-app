/** Scheduling constants, apart from the scheduler so screens that only count cards don't load ts-fsrs. */

/** Target probability of remembering a card when it comes due. */
export const RETENTION = 0.9;
export const DEFAULT_NEW_PER_DAY = 20;
export const DEFAULT_REVIEWS_PER_DAY = 200;
/** A review card with an interval of at least this many days counts as mature (as in Anki). */
export const MATURE_DAYS = 21;
