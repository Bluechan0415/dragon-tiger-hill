import { abs, dot, max, oneMinus, positionWorld, step, vec2 } from 'three/tsl';

import { PRAYA } from '../praya';

/** Both terrain shaders normally pave every low-lying site. Leave turf inside Belcher Bay Park and on the headland. */
export function parkLawn() {
  const p = positionWorld.xz.sub(vec2(PRAYA.x, PRAYA.z));
  const c = Math.cos(PRAYA.ry),
    s = Math.sin(PRAYA.ry);
  const u = abs(dot(p, vec2(c, -s)).add(7));
  const v = abs(dot(p, vec2(s, c)).add(29));
  const belcher = step(max(max(u.sub(55), v.sub(13.9)), u.add(v).sub(65)), 0);
  // From the median beside Water Street to the east end of Sun Yat Sen Memorial Park.
  const h = abs(positionWorld.xz.sub(vec2(329, -380.5)));
  return max(belcher, oneMinus(step(0, max(h.x.sub(251), h.y.sub(56.5)))));
}
