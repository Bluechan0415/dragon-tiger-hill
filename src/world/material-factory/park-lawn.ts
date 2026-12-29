import { abs, dot, max, positionWorld, step, vec2 } from 'three/tsl';

import { PRAYA } from '../praya';

/** Both terrain shaders normally pave every low-lying site. Leave turf inside the park perimeter. */
export function parkLawn() {
  const p = positionWorld.xz.sub(vec2(PRAYA.x, PRAYA.z));
  const c = Math.cos(PRAYA.ry),
    s = Math.sin(PRAYA.ry);
  const u = abs(dot(p, vec2(c, -s)).add(7));
  const v = abs(dot(p, vec2(s, c)).add(29));
  return step(max(max(u.sub(55), v.sub(13.9)), u.add(v).sub(65)), 0);
}
