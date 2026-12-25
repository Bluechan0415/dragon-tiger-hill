/** What time gives back of your health. */

/** Health comes back by itself only this far. The clinic, a respawn and a new chapter give all of it. */
export const MENDS = 80;

/** Health after resting for `dt` more seconds, when the last wound was `unhurt` seconds ago. */
export const mend = (health: number, unhurt: number, dt: number) =>
  unhurt > 5 && health < MENDS ? Math.min(MENDS, health + dt * 9) : health;
