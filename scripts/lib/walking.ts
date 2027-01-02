/** Walking distances over the baked walking map: the shortest way from polygon edge to polygon edge, stairs and all. */
import { gunzipSync } from 'node:zlib';

import { importNavMesh, init, NavMeshQuery } from 'recast-navigation';

export interface Point {
  x: number;
  y: number;
  z: number;
}
/** A place on the walking map: where it is, and in which polygon. */
export interface Foot extends Point {
  poly: number;
}
const NO_LINK = -1;
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Loads the map and keeps the part of it that can be walked to from `start`. */
export async function walkingMap(start: Point) {
  await init();
  const packed = await Bun.file('src/assets/navigation/mesh.bin').arrayBuffer();
  const { navMesh } = importNavMesh(new Uint8Array(gunzipSync(packed)));
  const query = new NavMeshQuery(navMesh);
  /** The middle of every edge two polygons share, and which of them each polygon has. */
  const doors: Point[] = [];
  const of = new Map<number, number[]>();
  const shapes = new Map<number, Point[]>();
  const seen = new Map<string, number>();
  const beyond = new Map<number, number[]>();
  for (let t = 0; t < navMesh.getMaxTiles(); t++) {
    const tile = navMesh.getTile(t);
    for (let n = 0; n < (tile.header()?.polyCount() ?? 0); n++) {
      const poly = tile.polys(n);
      const ref = navMesh.getPolyRefBase(tile) + n;
      const corners = Array.from({ length: poly.vertCount() }, (_, i) => {
        const v = poly.verts(i) * 3;
        return { x: tile.verts(v), y: tile.verts(v + 1), z: tile.verts(v + 2) };
      });
      shapes.set(ref, corners);
      for (let l = poly.firstLink(); l !== NO_LINK; l = tile.links(l).next()) {
        const link = tile.links(l);
        const [a, b] = [corners[link.edge()], corners[(link.edge() + 1) % corners.length]];
        const other = link.ref();
        const key = `${Math.min(ref, other)}/${Math.max(ref, other)}`;
        let door = seen.get(key);
        if (door === undefined) {
          door = doors.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }) - 1;
          seen.set(key, door);
        }
        of.set(ref, [...(of.get(ref) ?? []), door]);
        beyond.set(ref, [...(beyond.get(ref) ?? []), other]);
      }
    }
  }
  const steps: [number, number][][] = doors.map(() => []);
  for (const mine of of.values())
    for (const a of mine) for (const b of mine) if (a !== b) steps[a].push([b, apart(doors[a], doors[b])]);

  /** The closest place to stand within a couple of metres, or null. */
  const foot = (p: Point): Foot | null => {
    const { success, point, polyRef } = query.findClosestPoint(p, { halfExtents: { x: 2.5, y: 3, z: 2.5 } });
    return success && polyRef ? { ...point, poly: polyRef } : null;
  };
  const home = foot(start);
  if (!home) throw new Error('The start is off the walking map');
  const reached = new Set([home.poly]);
  for (const ref of reached) for (const next of beyond.get(ref) ?? []) reached.add(next);

  /** How far it is from the nearest of `from` to every door, as a function of where you then want to go. */
  function ways(from: readonly Foot[]) {
    const far = new Float64Array(doors.length).fill(Infinity);
    const heap: [number, number][] = [];
    const push = (d: number, door: number) => {
      if (d >= far[door]) return;
      far[door] = d;
      let i = heap.push([d, door]) - 1;
      for (let up = (i - 1) >> 1; i > 0 && heap[up][0] > d; i = up, up = (i - 1) >> 1) heap[i] = heap[up];
      heap[i] = [d, door];
    };
    for (const f of from) for (const door of of.get(f.poly) ?? []) push(apart(f, doors[door]), door);
    for (let last = heap.pop(); last; last = heap.pop()) {
      const [d, door] = heap[0] ?? last;
      if (heap.length) {
        let i = 0;
        for (let down = 1; down < heap.length; i = down, down = 2 * i + 1) {
          if (down + 1 < heap.length && heap[down + 1][0] < heap[down][0]) down++;
          if (heap[down][0] >= last[0]) break;
          heap[i] = heap[down];
        }
        heap[i] = last;
      }
      if (d <= far[door]) for (const [next, step] of steps[door]) push(d + step, next);
    }
    return (to: Foot) => {
      let best = Infinity;
      for (const door of of.get(to.poly) ?? []) best = Math.min(best, far[door] + apart(to, doors[door]));
      for (const f of from) if (f.poly === to.poly) best = Math.min(best, apart(f, to));
      return best;
    };
  }

  /** Points `gap` metres apart over all the ground that can be walked to, one floor above another where there are two. */
  function spread(gap: number): Foot[] {
    const points: Foot[] = [];
    for (const poly of reached) {
      const [a, ...rest] = shapes.get(poly) ?? [];
      for (let i = 1; i < rest.length; i++) {
        const [b, c] = [rest[i - 1], rest[i]];
        const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
        if (!area) continue;
        const [lx, hx] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)];
        const [lz, hz] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)];
        for (let x = (Math.floor(lx / gap) + 0.5) * gap; x <= hx; x += gap)
          for (let z = (Math.floor(lz / gap) + 0.5) * gap; z <= hz; z += gap) {
            const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
            const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
            if (u >= 0 && v >= 0 && u + v <= 1) points.push({ x, y: a.y + u * (b.y - a.y) + v * (c.y - a.y), z, poly });
          }
      }
    }
    return points;
  }

  return { foot, ways, spread, reaches: (f: Foot) => reached.has(f.poly) };
}
/** The middle, the 90th percentile and the worst of some distances. */
export function spreadOf(distances: readonly number[]) {
  const sorted = distances.toSorted((a, b) => a - b);
  const at = (q: number) => Math.round(sorted[Math.floor(q * (sorted.length - 1))]);
  return { median: at(0.5), p90: at(0.9), worst: at(1) };
}
