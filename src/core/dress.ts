/** Puts a crew in black without a second set of textures: everything that is not skin goes dark. */
import { mix, type Nd, smoothstep, step, vec4 } from 'three/tsl';

export function dress(t: Nd, crew: boolean): Nd {
  if (!crew) return t;
  const skin = smoothstep(0.07, 0.16, t.r.sub(t.b))
    .mul(step(0.16, t.r))
    .mul(step(t.g, t.r))
    .mul(step(t.r.mul(0.42), t.g));
  return vec4(mix(t.rgb.mul(0.14).add(0.008), t.rgb, skin), t.a);
}
