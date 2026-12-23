/**
 * Pushes the hillside down wherever it would show through a road, pavement or floor.
 *
 * The terrain is a grid with a point every 3.25 metres, far coarser than a kerb, so carving by formula always leaves a
 * few triangles poking out. This looks at the finished paving instead and lowers exactly the grid points at fault.
 */
import type { Geo } from '../core/geo';
import { BOUNDS, HEIGHTS, HNX, HNZ, SIZE } from './layout';

/** How far below each kind of paving the soil has to stay, in metres. */
const CLEAR: Record<string, number> = { road: 0.12, walk: 0.1, paver: 0.066, tile: 0.066 };
/** Anything buried deeper than this is a basement, and the hill is meant to be above it. */
const BURIED = 2.4;

/** The three grid points of the terrain triangle under a spot, and how much each one weighs there. */
function corners(x: number, z: number): [number, number][] {
  const fx = Math.min(HNX - 1.001, Math.max(0, ((x - BOUNDS.minX) / SIZE.x) * (HNX - 1)));
  const fz = Math.min(HNZ - 1.001, Math.max(0, ((z - BOUNDS.minZ) / SIZE.z) * (HNZ - 1)));
  const [i, j] = [Math.floor(fx), Math.floor(fz)];
  const [u, v, o] = [fx - i, fz - j, j * HNX + i];
  return u + v <= 1
    ? [
        [o, 1 - u - v],
        [o + 1, u],
        [o + HNX, v],
      ]
    : [
        [o + HNX + 1, u + v - 1],
        [o + HNX, 1 - u],
        [o + 1, 1 - v],
      ];
}

export function pressTerrain(paving: Iterable<[material: string, geometry: Geo]>) {
  for (const [material, g] of paving) {
    const clear = CLEAR[material];
    if (clear === undefined) continue;
    for (let t = 0; t < g.idx.length; t += 3) {
      const [a, b, c] = [g.idx[t] * 3, g.idx[t + 1] * 3, g.idx[t + 2] * 3];
      const side = (k: number) => [g.p[b + k] - g.p[a + k], g.p[c + k] - g.p[a + k]];
      const [[ux, vx], [uy, vy], [uz, vz]] = [side(0), side(1), side(2)];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(nx, ny, nz);
      if (size < 1e-6 || ny / size < 0.7) continue;
      const across = Math.max(1, Math.ceil(Math.hypot(ux, uz) / 0.3));
      const along = Math.max(1, Math.ceil(Math.hypot(vx, vz) / 0.3));
      for (let i = 0; i <= across; i++)
        for (let j = 0; j <= along * (1 - i / across); j++) {
          const [u, v] = [i / across, j / along];
          const [x, y, z] = [
            g.p[a] + ux * u + vx * v,
            g.p[a + 1] + uy * u + vy * v,
            g.p[a + 2] + uz * u + vz * v,
          ];
          const under = corners(x, z);
          const height = under.reduce((sum, [o, w]) => sum + HEIGHTS[o] * w, 0);
          const over = height - (y - clear);
          if (over > 0 && over < BURIED) for (const [o] of under) HEIGHTS[o] -= over;
        }
    }
  }
}
