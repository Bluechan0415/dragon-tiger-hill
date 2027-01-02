/** Tai Sang Building, shop 1A. The paired rows face the centre aisle. */
import type { GeometryBuilder } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { paint } from './arch';
import { metal } from './facade';

export function gameZone(k: GeometryBuilder, w: number) {
  const graphite = metal('#19202b'),
    steel = metal('#888b95'),
    blue = paint('#51ceff', 0.3, 0, 2),
    pink = paint('#fd3878', 0.3, 0, 1.9),
    amber = paint('#ffc555', 0.34, 0, 1.8);
  solid(k, 0, 0, -4.58, w - 0.6, 3.4, 0.24);
  k.box(graphite, 0, 0, -4.58, w - 0.6, 3.4, 0.24);
  k.box(graphite, 0, 3.13, -2.24, w - 0.58, 0.21, 4.61);
  for (const i of [-1, 0, 1]) k.box(blue, i * 1.62, 3.08, -2.25, 0.08, 0.055, 4.2);
  for (const side of [-1, 1]) {
    const x = (w / 2 - 0.51) * side;
    solid(k, x, -0.25, 0, 0.74, 3.52, 0.2);
    k.box(graphite, x, -0.25, 0, 0.74, 3.52, 0.2);
    for (let j = 0; j < 4; j++) k.box(j % 2 ? blue : pink, x - 0.2 * side, 0.05 + j * 0.77, 0.123, 0.081, 0.71, 0.074);
    for (let i = 0; i < 3; i++) k.at(side * 2.43, 0, -0.85 - i * 1.31, -side * 0.88, () => cabinet(i));
    k.at(side * 0.69, 0, -3.87, 0, () => cabinet(2));
  }
  function cabinet(i: number) {
    const trim = [pink, blue, amber][i];
    k.box(graphite, 0, -0.26, 0, 1.04, 2.32, 0.77);
    solid(k, 0, -0.26, 0, 1.04, 2.32, 0.77);
    k.box(steel, 0, 0.77, 0.45, 1.06, 0.18, 0.36);
    k.box(trim, 0, 1.82, 0.41, 0.93, 0.15, 0.1);
    k.box(paint('#102146', 0.35, 0, 0.55), 0, 1.08, 0.402, 0.9, 0.63, 0.04);
    for (const s of [-1, 1]) {
      k.box(trim, s * 0.487, 0, 0.4, 0.042, 1.8, 0.06);
      k.box(steel, s * 0.25, 0.43, 0.401, 0.12, 0.19, 0.04);
    }
    k.box(steel, -0.34, 0.94, 0.54, 0.04, 0.12, 0.04);
    k.box(pink, -0.34, 1.06, 0.54, 0.09, 0.08, 0.09);
    for (let j = 0; j < 5; j++) {
      k.box(j % 2 ? amber : blue, j * 0.109 - 0.06, 0.95, 0.56, 0.07, 0.035, 0.07);
      const h = 0.11 + ((j * 3 + i * 2) % 5) * 0.075;
      k.box(j % 2 ? trim : blue, (j - 2) * 0.15, 1.12, 0.43, 0.115, h, 0.02);
    }
  }
}
