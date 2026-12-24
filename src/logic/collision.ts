/** What a moving vehicle means to somebody on foot, worked out in the vehicle's own space. */

/** From this speed on, in m/s, a vehicle knocks people over. Slower than that it only nudges them out of the way. */
const KNOCK = 5;
/** How far beyond the bumper people notice a vehicle at most. Whoever drives fast enough arrives before they are clear. */
const NOTICE = 4.5;
/** A vehicle faster than this, in m/s, kills whoever it hits. */
export const DEADLY = 9;

/**
 * `along` and `across` say how far the person is in front of and beside the middle of the vehicle, `speed` is negative in
 * reverse, and `half` is half the vehicle's size.
 */
export function meet(
  along: number,
  across: number,
  speed: number,
  [width, , length]: readonly [number, number, number],
): 'hit' | 'dodge' | null {
  const v = Math.abs(speed);
  const side = Math.abs(across) - width;
  if (Math.abs(along) < length + 0.4 && side < 0.35) return v > KNOCK ? 'hit' : 'dodge';
  if (along * speed <= 0 || Math.hypot(along, across) > length + Math.min(NOTICE, 0.6 + v * 1.1)) return null;
  // a crawling car worries only those in its way
  return v > KNOCK || side < 0.6 ? 'dodge' : null;
}
