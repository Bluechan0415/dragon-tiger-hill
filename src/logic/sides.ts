/** Who fights whom when nobody has asked the player. No rendering. */

/** Everyone who carries a gun, apart from the player: the crew is always after them, the police once a signal is up. */
export type Side = 'officer' | 'crew';
/** Whom each side goes for on sight. */
export const ENEMIES: Record<Side, readonly Side[]> = {
  officer: ['crew'],
  crew: ['officer'],
};

/** How much nearer somebody else has to be before a gun swings round to them. */
const LOYAL = 0.7;
/** Whom to go for among those in view: the nearest, unless `now`, the one already under fire, is about as near. */
export function prefer<T>(seen: readonly { who: T; distance: number }[], now: T | null): T | null {
  const far = ({ who, distance }: { who: T; distance: number }) => distance * (who === now ? LOYAL : 1);
  return seen.toSorted((a, b) => far(a) - far(b)).at(0)?.who ?? null;
}
