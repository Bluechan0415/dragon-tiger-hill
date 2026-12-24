/** Prices, what each invented counter will sell you, and how long a hold-up takes. No rendering. */
import { type Arms, type Gun, GUNS, ORDER, room } from './arms';

export type Trade = 'dealer' | 'clinic' | 'shop';
/** One lot of rounds, which is a magazine, and a gun, which comes with two of them. */
const ROUNDS: Record<Gun, number> = { pistol: 80, smg: 150, shotgun: 150, rifle: 220, grenade: 200 };
const PIECE: Record<Gun, number> = { pistol: 600, smg: 2500, shotgun: 3000, rifle: 6000, grenade: 200 };
export const HEAL = 300;

export type Offer = { price: number; ok: boolean } & (
  | { kind: 'rounds' | 'gun'; gun: Gun; count: number }
  | { kind: 'heal' }
);
/** What a counter lists. `ok` is false for what you cannot pay for or have no use or room for. */
export function offers(trade: Trade, how: { arms: Arms; health: number; cash: number }): Offer[] {
  const { arms, health, cash } = how;
  if (trade === 'clinic') return [{ kind: 'heal', price: HEAL, ok: cash >= HEAL && health < 100 }];
  if (trade === 'shop') return [];
  return ORDER.map((gun): Offer => {
    // grenades are sold one at a time, whether or not you have had one before
    const owned = gun === 'grenade' || arms.loaded[gun] !== undefined;
    const price = owned ? ROUNDS[gun] : PIECE[gun];
    const count = GUNS[gun].magazine * (owned ? 1 : 2);
    return { kind: owned ? 'rounds' : 'gun', gun, count, price, ok: cash >= price && room(arms, gun) > 0 };
  });
}

/** Seconds a counter has to be threatened before the till is handed over. */
export const HOLDUP = 3;
/** Real seconds a robbed shop stays shut: six hours on the game's clock. */
export const SHUT = (6 * 60) / 0.42;
/** The notes in a till. `chance` runs from 0 to 1. */
export const takings = (chance: number) => 500 + Math.round(chance * 8) * 50;
