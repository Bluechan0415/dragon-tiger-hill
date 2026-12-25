/**
 * Puts a crew in black without a second set of textures: everything that is not skin goes dark. Their boss, who has the
 * body of an older man, gets a tweed suit and grey hair the same way.
 */
import { mix, type Nd, smoothstep, step, uv, vec3, vec4 } from 'three/tsl';

export type Suit = 'black' | 'tweed' | null;
export function dress(t: Nd, suit: Suit): Nd {
  if (!suit) return t;
  const skin = smoothstep(0.07, 0.16, t.r.sub(t.b))
    .mul(step(0.16, t.r))
    .mul(step(t.g, t.r))
    .mul(step(t.r.mul(0.42), t.g));
  if (suit === 'black') return vec4(mix(t.rgb.mul(0.14).add(0.008), t.rgb, skin), t.a);
  const cloth = mix(vec3(0.6, 0.47, 0.28).mul(t.g.mul(1.3).add(0.35)), t.rgb, skin);
  const hair = mix(vec3(t.g.mul(1.4).add(0.3)), t.rgb, smoothstep(0.1, 0.26, t.g));
  // the head has the right-hand side of the picture to itself
  return vec4(mix(cloth, hair, step(0.625, uv().x)), t.a);
}
