/** What time gives back of your health, and what armour keeps. */

import { smooth } from './math';

/** Seconds after the last wound in which healing sets in, from nothing to its full rate: out of the fight, and in it. */
const REST = { calm: [5, 10], fighting: [10, 20] } as const;
/** Health a second, on one smooth curve: over 5 when badly hurt, half of that at 52, and so little near the top that a doctor is worth paying. */
const rate = (health: number) => 0.2 + 5.6 / (1 + Math.exp((health - 52) / 10));
/** Health after resting for `dt` more seconds, when the last wound was `unhurt` seconds ago. */
export function mend(health: number, unhurt: number, dt: number, fighting: boolean) {
  const [from, full] = fighting ? REST.fighting : REST.calm;
  return Math.min(100, health + dt * rate(health) * smooth(from, full, unhurt));
}

/** What new body armour stops before it is worn out. */
export const ARMOUR = 100;
/** Seconds in which worn armour recovers by one point. Once it is worn out it is gone. */
export const PATCH = 5;
export const patch = (armour: number) => (armour > 0 ? Math.min(ARMOUR, armour + 1) : 0);
/** The share of a wound that armour stops. The rest goes through. */
const STOPS = 0.8;
/** What a bullet or a blast leaves of the armour and of the health behind it. */
export function absorb(armour: number, health: number, amount: number) {
  const stopped = Math.min(armour, amount * STOPS);
  return { armour: armour - stopped, health: Math.max(0, health - (amount - stopped)) };
}
