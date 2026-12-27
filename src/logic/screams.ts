/** Who cries out when, so that a fleeing crowd does not become a wall of noise. */
import { another } from './music';

export const CRIES = {
  men: ['cry-m1', 'cry-m2', 'cry-m3', 'cry-m4', 'cry-m5'],
  women: ['cry-f1', 'cry-f2', 'cry-f3', 'cry-f4', 'cry-f5'],
} as const;
export type Cry = (typeof CRIES)['men' | 'women'][number];

/** How many cries may sound together, and about how long one lasts, in seconds. */
const AT_ONCE = 3;
const LASTS = 1.2;
/** Seconds before the same person cries again: longer for a fright than for being hurt. */
const FRIGHT = 3;
const HURT = 0.5;

export class Screams {
  private ends: number[] = [];
  private readonly heard = new WeakMap<object, number>();
  private last: Cry | undefined;

  /**
   * The recording for `who`, or nothing while three are sounding or they have only just cried out. Without `female` either
   * voice may answer. `roll` runs from 0 up to 1.
   */
  next(who: object, female: boolean | undefined, hurt: boolean, now: number, roll: number): Cry | undefined {
    this.ends = this.ends.filter((end) => end > now);
    if (this.ends.length >= AT_ONCE || now - (this.heard.get(who) ?? -Infinity) < (hurt ? HURT : FRIGHT))
      return undefined;
    const voices: readonly Cry[] =
      female === undefined ? [...CRIES.men, ...CRIES.women] : CRIES[female ? 'women' : 'men'];
    this.last = another(voices, this.last, roll);
    this.heard.set(who, now);
    this.ends.push(now + LASTS);
    return this.last;
  }
}
