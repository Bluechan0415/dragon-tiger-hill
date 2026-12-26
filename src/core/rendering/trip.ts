/** The screen trip of an ecstasy pill, shared by the phone renderer's per-material grade and the desktop chain. */
import { dot, float, Fn, mix, oneMinus, saturate, sin, smoothstep, vec3, type Nd } from 'three/tsl';

import { U } from './shared-uniforms';

const LUMA = vec3(0.299, 0.587, 0.114);
const TURN = (Math.PI * 2) / 3;

/** Colours the finished picture. `edge` is 0 at the middle of the screen and 1 in the corners. */
export const trip = Fn(([c, edge]: [Nd, Nd]) => {
  const t = U.t;
  // the channels roll into one another, faster towards the edges, so skins and signs drift apart in colour
  const turn = sin(t.mul(2.3).add(edge.mul(5.2)))
    .mul(0.5)
    .add(0.5);
  const tinted = mix(c, vec3(c.g, c.b, c.r), turn.mul(U.trip).mul(0.6));
  const luma = dot(tinted, LUMA);
  const vivid = mix(vec3(luma), tinted, U.trip.mul(1.15).add(1));
  // a rainbow wash that breathes out of the corners while the pill holds
  const wash = vec3(
    sin(t.mul(1.4).add(edge.mul(6.8)))
      .mul(0.5)
      .add(1),
    sin(t.mul(1.4).add(edge.mul(6.8)).add(TURN))
      .mul(0.5)
      .add(1),
    sin(
      t
        .mul(1.4)
        .add(edge.mul(6.8))
        .add(TURN * 2),
    )
      .mul(0.5)
      .add(1),
  );
  const colour = vivid.mul(mix(vec3(1), wash.mul(1.5), U.trip.mul(0.45)));
  // rings brightest and a tunnel that tightens at the rim, both moving slowly inwards
  const ring = sin(edge.mul(17).sub(t.mul(5.1)));
  const pulse = float(1).add(ring.mul(U.trip).mul(0.12));
  const tunnel = oneMinus(smoothstep(0.32, 1.02, edge).mul(U.trip).mul(ring.mul(0.3).add(0.6)));
  return saturate(colour.mul(pulse).mul(tunnel));
});
