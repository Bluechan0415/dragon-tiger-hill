/** The web of places pedestrians walk between, and how one is chosen after another. */
interface Place {
  x: number;
  y: number;
  z: number;
}
export interface Way extends Place {
  /** Indices of the places you can walk to from here. */
  next: number[];
}
const LINK = 46;
const CROSS = 26;

/**
 * Joins places into a web. Places in one list follow each other along a street; places in different lists are joined where
 * they come close, which is at corners.
 */
export function ways(lists: readonly (readonly Place[])[], walkable: (a: Place, b: Place) => boolean): Way[] {
  const all = lists.flatMap((list, street) => list.map((p, i) => ({ ...p, next: [] as number[], street, i })));
  for (const [a, p] of all.entries())
    for (let b = a + 1; b < all.length; b++) {
      const q = all[b];
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      const same = p.street === q.street;
      if (d < 1 || d > (same ? LINK : CROSS) || Math.abs(p.y - q.y) > 5) continue;
      // along a street people pass every point; the campus, which is list 0, is open ground
      if (same && p.street > 0 && Math.abs(p.i - q.i) > 1) continue;
      if (!walkable(p, q)) continue;
      p.next.push(b);
      q.next.push(a);
    }
  return all.map(({ x, y, z, next }) => ({ x, y, z, next }));
}

/** Where to go next. Turning straight back is a last resort, and walking on ahead is likelier than turning off. */
export function stroll(map: readonly Way[], at: number, from: number, dice: number): number {
  const here = map[at];
  const onward = here.next.filter((n) => n !== from);
  if (!onward.length) return here.next[0] ?? at;
  const [dx, dz] = [here.x - map[from].x, here.z - map[from].z];
  const straight = (n: number) => {
    const [ex, ez] = [map[n].x - here.x, map[n].z - here.z];
    const size = Math.hypot(dx, dz) * Math.hypot(ex, ez);
    return size ? (dx * ex + dz * ez) / size : 0;
  };
  const weights = onward.map((n) => 1.15 + straight(n));
  let left = dice * weights.reduce((a, b) => a + b, 0);
  for (const [i, w] of weights.entries()) {
    left -= w;
    if (left <= 0) return onward[i];
  }
  return onward[onward.length - 1];
}
