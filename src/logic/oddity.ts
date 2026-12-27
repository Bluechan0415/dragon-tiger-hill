/** The odd ones out on the pavement: people who are in on the joke and get on with their own thing. */
export const ODDITIES = ['dancer', 'kungfu', 'tourist', 'prophet', 'jogger'] as const;
export type Oddity = (typeof ODDITIES)[number];

/** About one passer-by in so many is one of them, and no more than this many are out at once. */
export const RARITY = 40;
export const AT_ONCE = 2;

/** What a newcomer turns out to be, given who is out already. No two of a kind at once. */
export function oddity(chance: number, pick: number, out: ReadonlySet<Oddity>): Oddity | undefined {
  if (chance >= 1 / RARITY || out.size >= AT_ONCE) return undefined;
  const free = ODDITIES.filter((k) => !out.has(k));
  return free[Math.floor(pick * free.length)];
}

/** The moves each goes through while stopped: a clip and how fast to play it, `BEAT` seconds apiece. */
export const BEAT = 1.6;
export const ROUTINES = {
  dancer: [
    ['cheer', 1.3],
    ['walk', 1.8],
    ['cheer', 1.3],
    ['crouch', 2],
  ],
  // slow enough to pass for tai chi, until the kick
  kungfu: [
    ['surrender', 0.3],
    ['crouch', 0.4],
    ['photo', 0.2],
    ['kick', 0.45],
  ],
  tourist: [
    ['photo', 1],
    ['photo', 1],
    ['look', 1.4],
  ],
  prophet: [
    ['talk', 1.6],
    ['cheer', 0.8],
    ['talk', 1.6],
    ['surrender', 0.5],
  ],
  jogger: [['idle', 1]],
} as const;
