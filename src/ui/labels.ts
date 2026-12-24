/** Keeps the names on the large map clear of each other, of the marks and of the edges. */
export interface Box {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
}

export interface Edges {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

const meet = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.h + b.h;
const within = (at: number, size: number, min: number, max: number) =>
  Math.min(max - size / 2, Math.max(min + size / 2, at));

/** Takes the first of the places a name may go that is free, pulled inside the edges. None means leave it out. */
export function freeSpot<T extends Box>(spots: readonly T[], taken: Box[], edges: Edges): T | undefined {
  for (const spot of spots) {
    const box = {
      ...spot,
      x: within(spot.x, spot.w, edges.minX, edges.maxX),
      z: within(spot.z, spot.h, edges.minZ, edges.maxZ),
    };
    if (taken.every((other) => !meet(box, other))) {
      taken.push(box);
      return box;
    }
  }
  return undefined;
}
