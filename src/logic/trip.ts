/** What a pill from the night clinic does, second by second. No rendering. */

/** Seconds one pill lasts. */
export const TRIP = 30;
/** Health it takes when it wears off. */
export const COMEDOWN = 20;
/** Seconds the picture takes to start swimming, and to settle again. */
const RISE = 0.8;
const FALL = 2;

/** How hard the picture swims, 0 to 1, with so many seconds left. */
export function tripStrength(left: number) {
  if (!(left > 0 && left < TRIP)) return 0;
  return Math.min(1, (TRIP - left) / RISE, left / FALL);
}
