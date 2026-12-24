import type { V3 } from '../../core/geometry/geometry-builder';
import type { Road } from '../layout';

/** A point `off` metres to the side of a road's centre line and `up` metres above it. Positive is on the right. */
export const beside = (r: Road, i: number, off: number, up = 0): V3 => [
  r.x[i] - r.tz[i] * off,
  r.y[i] + up,
  r.z[i] + r.tx[i] * off,
];

/** Where the tracks leave Des Voeux Road West for the depot, on its harbour side. Nothing may stand on the pavement. */
const DEPOT_MOUTH = { west: -344, east: -312 };
export const inDepotMouth = (x: number, margin = 0) => x > DEPOT_MOUTH.west - margin && x < DEPOT_MOUTH.east + margin;
