/**
 * Puts a crew in black without a second set of textures: everything that is not skin goes dark. Their boss, who has the
 * body of an older man, gets a tweed suit and grey hair the same way.
 */
import { max, mix, type Nd, smoothstep, step, uv, vec3, vec4 } from 'three/tsl';

export type Suit = 'black' | 'tweed' | null;
export function dress(t: Nd, suit: Suit): Nd {
  if (!suit) return t;
  const skin = smoothstep(0.07, 0.16, t.r.sub(t.b))
    .mul(step(0.16, t.r))
    .mul(step(t.g, t.r))
    .mul(step(t.r.mul(0.42), t.g));
  // the head, teeth and eyeballs have the top right of the picture to themselves, hats and helmets the part below
  const [u, v] = [uv().x, uv().y];
  const right = step(0.625, u);
  if (suit === 'black') {
    // nothing on the head is recoloured: shaded skin, lips and eyes fail the skin test and would go black in patches
    return vec4(mix(t.rgb.mul(0.14).add(0.008), t.rgb, max(skin, right.mul(step(v, 0.6)))), t.a);
  }
  const cloth = mix(vec3(0.6, 0.47, 0.28).mul(t.g.mul(1.3).add(0.35)), t.rgb, skin);
  const hair = mix(vec3(t.g.mul(1.4).add(0.3)), t.rgb, smoothstep(0.1, 0.26, t.g));
  // the face from the eyes down keeps its own colours, as do the teeth and eyeballs below the head. The brows above go
  // half way, because solid grey ones sit on the face like tape
  const middle = step(0.76, u).mul(step(u, 0.865));
  const grey = step(v, 0.35).mul(middle.mul(step(0.16, v).mul(0.5).add(0.5)).oneMinus());
  return vec4(mix(cloth, mix(t.rgb, hair, grey), right), t.a);
}
