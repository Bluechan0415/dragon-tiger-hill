/** How fire burns down. Rain makes it go out sooner. */
export const burnt = (left: number, dt: number, storm: number) => Math.max(0, left - dt * (1 + storm * 3));

/** Takeaway clay pot rice acts as a molotov: 20% of a target's max HP per second for 10 seconds. */
export const MOLOTOV = {
  seconds: 10,
  rate: 0.2,
  radius: 3.2,
} as const;

/** Fire damage dealt over one tick of `beat` seconds to a target with `maxHealth`. */
export const molotovDamage = (maxHealth: number, beat: number) => maxHealth * MOLOTOV.rate * beat;
