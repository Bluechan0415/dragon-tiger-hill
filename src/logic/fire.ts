/** A takeaway burns for ten seconds even in a downpour. Four pulses per second cost a fifth of full health. */
export const RICE_FIRE = { radius: 3, seconds: 10, interval: 0.25, perSecond: 0.2 };
const pulses = (time: number) => Math.ceil((time - 1e-8) / RICE_FIRE.interval);
/** Count the quarter seconds crossed, including the last one, without rounding every frame to a timer tick. */
export function burnRice(left: number, dt: number) {
  const remaining = left - dt < 1e-8 ? 0 : left - dt;
  return { remaining, hits: pulses(left) - pulses(remaining) };
}

/** How fire burns down. Rain makes it go out sooner. */
export const burnt = (left: number, dt: number, storm: number) => Math.max(0, left - dt * (1 + storm * 3));
