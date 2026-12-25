/** How well enemies shoot, as a share of their usual skill. The player is never told. */

/** Seconds of play for which a death or an arrest counts. */
export const RECENT = 600;
/** Easier after every recent fall, and otherwise a little harder with each chapter finished. */
export const nerve = (falls: number, chapter: number) =>
  falls > 0 ? Math.max(0.7, 1 - 0.15 * falls) : Math.min(1.25, 1 + 0.05 * chapter);
