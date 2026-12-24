/** The concrete bed of the tram tracks and the dirt in the gutters, for the shaders of both renderers. */
import { abs, float, fract, fwidth, max, mix, type Nd, oneMinus, smoothstep, vec3 } from 'three/tsl';

/** Metres from the centre line to the middle of a track, from there to each rail, and from the centre to the bed's edge. */
const TRACK = 1.5;
const RAIL = 0.53;
const BED = 2.7;
/** Metres between two joints in the bed. */
const SLAB = 2.4;
/**
 * Marks the grooves beside the rails, the joints of the bed and the gutters. `x` runs across the road, `s` along it and
 * `hw` is half its width. `tram` is 1 on a street with tracks, and `clear` is 1 away from the junctions.
 */
export function roadFinish(base: Nd, x: Nd, s: Nd, hw: Nd, tram: Nd, clear: Nd) {
  const off = abs(x);
  // fine marks fade out before they are thinner than a pixel, or they would shimmer
  const near = oneMinus(smoothstep(0.07, 0.24, max(fwidth(s), fwidth(x))));
  const groove = oneMinus(smoothstep(0.065, 0.105, abs(abs(off.sub(TRACK)).sub(RAIL)))).mul(tram);
  const joint = abs(fract(s.div(SLAB)).sub(0.5)).mul(SLAB);
  const seam = oneMinus(smoothstep(0.012, 0.045, joint))
    .mul(oneMinus(smoothstep(BED, BED + 0.12, off)))
    .mul(tram);
  const gutter = oneMinus(smoothstep(0.14, 0.23, hw.sub(off))).mul(clear);
  const dirty = mix(base, vec3(0.18, 0.165, 0.14), gutter.mul(0.66));
  return dirty.mul(float(1).sub(near.mul(max(groove.mul(0.67), seam.mul(0.46)))));
}
