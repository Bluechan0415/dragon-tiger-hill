/** How long an ecstasy pill holds the screen, and how hard the effect runs as it comes and goes. No rendering. */

/** Seconds one pill keeps the screen tripping. */
export const TRIP = 30;
/** Seconds the picture takes to start swimming, and to settle back at the end. */
const RISE = 0.8;
const FALL = 2;

/**
 * Strength of the screen effect from 0 to 1, for the seconds left on the clock. It swells in quickly, holds, and eases
 * off over the last two seconds, so the picture is already still at zero.
 */
export function tripStrength(remaining: number): number {
  if (!(remaining > 0 && remaining < TRIP)) return 0;
  return Math.min(1, (TRIP - remaining) / RISE, remaining / FALL);
}
