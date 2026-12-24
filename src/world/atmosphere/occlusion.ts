/** What the town keeps the light from: how much sky a spot sees, and how far a lamp shines before it meets a wall. */
import { above, type Cover } from '../../logic/shelter';

/** Evenly spaced directions around a spot, as steps of one metre in x and z. */
const compass = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });
const HORIZON = compass(12);
const RAYS = compass(112);
/** How far out to look for the skyline, in metres. Something close by hides more sky than the same thing far away. */
const REACHES = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 13, 16, 21, 27, 34, 55];

/**
 * Share of the light of the sky that the skyline takes away, which is sin² of its elevation, averaged around the horizon.
 * The cover is the town as drawn, so station roofs, covered walkways and flyovers count too.
 */
export function skyMask(c: Cover, x: number, y: number, z: number) {
  let sum = 0;
  for (const [dx, dz] of HORIZON) {
    let slope = 0;
    for (const d of REACHES) slope = Math.max(slope, (above(c, x + dx * d, z + dz * d) - y - 1) / d);
    sum += slope ** 2 / (1 + slope ** 2);
  }
  return sum / HORIZON.length;
}

/** The edge of a lamp's pool of light, traced out to the first obstruction in each direction, relative to the lamp. */
export function lampOutline(c: Cover, x: number, y: number, z: number, radius: number) {
  const ceiling = above(c, x, z);
  // a lamp below a deck has that deck on all sides, and it is not a wall
  const underDeck = ceiling > y + 1;
  return RAYS.map(([dx, dz]) => {
    let reach = c.cell * 2;
    for (; reach < radius; reach += c.cell) {
      const top = above(c, x + dx * reach, z + dz * reach);
      if (top > y && !(underDeck && top <= ceiling + 0.5)) break;
    }
    reach = Math.min(radius, reach);
    return [dx * reach, dz * reach] as const;
  });
}
