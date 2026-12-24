/** Throwing cash at the officers hunting you: what it costs, who takes it and what that does. No rendering. */
import { heatLevel } from './heat';

/** The price at each notch of the signal. Nobody is after you at the first, and at No. 10 nobody takes it. */
const PRICES = [null, 100, 300, 800, 2000, null] as const;
/** Metres within which an officer sees the notes land, and within which one counts as being there. */
export const SEE = 14;
export const NEARBY = 30;
/** Seconds they are busy picking the notes up, and seconds before it can be tried again. */
export const COUNT = 6;
export const AGAIN = 20;
/** Chance that one of those who see it will not be bought. */
const HONEST = 0.08;

export type Refusal = 'calm' | 'storm' | 'poor' | 'soon';
/** What a wad costs now, or why none can be thrown. `wait` is what is left of the last one. */
export function asking(how: { points: number; cash: number; wait: number }): number | Refusal {
  const level = heatLevel(how.points);
  const price = PRICES[level];
  if (price === null) return level ? 'storm' : 'calm';
  if (how.wait > 0) return 'soon';
  return how.cash < price ? 'poor' : price;
}
/** `chance` runs from 0 to 1. */
export const honest = (chance: number) => chance < HONEST;
/** The signal only comes down when every officer there has some of the money. */
export const bought = (near: number, takers: number) => near > 0 && takers >= near;
