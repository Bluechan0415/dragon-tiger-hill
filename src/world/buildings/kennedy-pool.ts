/** Kennedy Town Swimming Pool, Lands Department 3157816340T20110614.
 * The zinc shell narrows with the plot between Shing Sai Road and the Praya.
 */
import { type GeometryBuilder, hex, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { solid, triQuad } from '../colliders';
import type { Footprint } from './city';
import { metal } from './facade';

const zinc = metal('#8aa39e', 0.58, 0.47);
const seam = metal('#567977', 0.55, 0.46);
const rim = metal('#d4dad5');
const glass: Style = { mat: 'glass', c: hex('#438690'), a: [0.75, 0, 0.35, 0] };
const stone: Style = { mat: 'concrete', c: hex('#c9c3ad') };
const tile: Style = { mat: 'concrete', c: hex('#4d7f7c') };

const depth = (u: number) => 30 - 0.3 * u;
// A continuous barrel vault with standing seams and a deep curved eave.
const roof = (u: number, t: number, offset = 0): V3 => [
  u,
  14.2 + 5.6 * Math.sin(Math.PI * t) * Math.cos((u - 32) * 0.023) + offset,
  -1 + (depth(u) + 2.3) * t,
];
export function kennedyPool(k: GeometryBuilder, plots: Footprint[]) {
  const ry = 0.767;
  k.at(-410, 0, -155, ry, () => {
    // Five connected steps follow the taper of the glazed elevation.
    for (let i = 0; i < 5; i++) {
      const u = 6 + i * 12,
        d = depth(u) - 3;
      k.box(stone, u, 2, 2 + d / 2, 12, 5.1, d, 'b');
      solid(k, u, 2, 2 + d / 2, 12, 5.1, d);
      k.box(glass, u, 7.1, 2 + d / 2, 12, 6.5, d, 'tb');
      solid(k, u, 7.1, 2 + d / 2, 12, 6.5, d);
      const [x, , z] = k.world(u, 0, 2 + d / 2);
      plots.push({ x, z, w: 12, d, h: 11.2, ry, ...(i === 2 ? { surveyId: '3157816340T20110614' } : {}) });
      for (const side of [-1, 1]) {
        const edge = 2 + d / 2 + (side * d) / 2;
        for (let j = -5; j <= 5; j += 2) k.box(rim, u + j, 7, edge, 0.11, 6.7, 0.22);
        for (const h of [6.85, 9.3, 11.5, 13.45]) k.box(rim, u, h, edge, 12, 0.14, 0.25);
        k.box(tile, u, 4.1, edge, 12, 1.05, 0.12);
      }
    }
    const panel = (style: Style, a: V3, b: V3, c: V3, d: V3) => {
      k.sheet(style, a, b, c, d);
      triQuad(k.world(...a), k.world(...b), k.world(...c), k.world(...d));
    };
    for (let u = -2; u < 66; u += 2) {
      for (let j = 0; j < 10; j++) {
        const t = j / 10,
          next = t + 0.1;
        panel(zinc, roof(u, t), roof(u, next), roof(u + 2, next), roof(u + 2, t));
        k.sheet(seam, roof(u, t, 0.035), roof(u, next, 0.035), roof(u + 0.06, next, 0.035), roof(u + 0.06, t, 0.035));
        for (const end of [-2, 66])
          if (u === (end < 0 ? -2 : 64)) {
            const a = roof(end, t),
              b = roof(end, next);
            panel(glass, a, b, [end, 13.5, b[2]], [end, 13.5, a[2]]);
            k.box(rim, end, 13.5, a[2], 0.15, a[1] - 13.5, 0.11);
          }
      }
      for (const t of [0, 1]) {
        panel(rim, roof(u, t), roof(u + 2, t), roof(u + 2, t, -0.8), roof(u, t, -0.8));
      }
    }
    // Covered entrance at the broad end facing Sai Cheung Street North.
    k.box(glass, -0.08, 4.3, 15, 0.2, 6.4, 17);
    for (let j = 0; j <= 8; j++) k.box(rim, -0.22, 4.3, 7 + j * 2, 0.22, 6.5, 0.09);
    k.box(seam, -1.05, 8.6, 15, 2.1, 0.3, 20);
    solid(k, -1.05, 8.6, 15, 2.1, 0.3, 20);
    for (const z of [6, 24]) {
      k.box(rim, -1.8, 3.8, z, 0.3, 4.8, 0.3);
      solid(k, -1.8, 3.8, z, 0.3, 4.8, 0.3);
    }
  });
}
