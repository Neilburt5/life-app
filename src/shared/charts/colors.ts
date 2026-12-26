/**
 * Chart mark colours, as CSS variables so each theme sets its own validated steps
 * (see --chart-* in index.css). Text never uses them. Pass them through `style`, not SVG attributes.
 * Slot 1 is the Entreno accent; slot 2 an orange that stays distinct from it.
 */
export const CHART_SLOT_1 = 'var(--chart-1)';
export const CHART_SLOT_2 = 'var(--chart-2)';
/** Chino accent, for its single-series charts. */
export const CHART_CHINESE = 'var(--chart-chinese)';
/** Inversiones accent, for its single-series charts. */
export const CHART_TRADING = 'var(--chart-trading)';
/** Guitarra accent, for its single-series charts. */
export const CHART_GUITAR = 'var(--chart-guitar)';
