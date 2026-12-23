import { lerp } from '../logic/math';
/** The drivable graph of the map, built once from the survey. */
import { buildNetwork } from '../logic/network';
import { road, ROADS, STEP } from '../world/layout';
import { JUNCTIONS } from '../world/roads';

export const NET = buildNetwork(
  ROADS.map((r) => ({ id: r.id, n: r.n, step: STEP, oneWay: r.elevated })),
  JUNCTIONS.map((j, i) => ({ id: `j${i}`, x: j.x, z: j.z, stops: j.links.map((l) => ({ road: l.road.id, i: l.i })) })),
  (id, i) => ({ x: road(id).x[i], z: road(id).z[i] }),
);
/** Point on a road at fractional sample `s`, offset sideways by `o` metres. */
export function onRoad(id: string, s: number, o: number) {
  const r = road(id);
  const i = Math.max(0, Math.min(r.n - 2, Math.floor(s)));
  const t = Math.max(0, Math.min(1, s - i));
  const [tx, tz] = [lerp(r.tx[i], r.tx[i + 1], t), lerp(r.tz[i], r.tz[i + 1], t)];
  return {
    x: lerp(r.x[i], r.x[i + 1], t) - tz * o,
    z: lerp(r.z[i], r.z[i + 1], t) + tx * o,
    y: lerp(r.y[i], r.y[i + 1], t),
    tx,
    tz,
  };
}
