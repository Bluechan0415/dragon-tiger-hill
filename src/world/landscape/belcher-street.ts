/** Belcher's Street Sitting-out Area and the edge of the wooded cutting.
 * At the bend, broad steps and a side ramp share the upper landing. */
import type { GeometryBuilder, Style, V3 } from '../../core/geometry/geometry-builder';
import { paint } from '../buildings/arch';
import { metal } from '../buildings/facade';
import { nameBoard } from '../buildings/name-board';
import { solid, triQuad } from '../colliders';
import { bench } from './belcher-bay-park';

const slab: Style = { mat: 'concrete' };
const block: Style = { mat: 'rubble' };
const green = metal('#27685c');
const yellow = paint('#e3b747');
const steel = metal('#adb7b5');

export function sittingOutArea(k: GeometryBuilder) {
  k.at(-335.89, 5.06, -92.68, -2.2, () => {
    function box(st: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
      k.box(st, x, y, z, w, h, d, 'b');
      solid(k, x, y, z, w, h, d);
    }
    // Start at the back edge of the extended brick pavement.
    box(slab, 0, -1.8, -2.25, 15.6, 1.8, 4.2);
    box(slab, 0, 0, -5.98, 15.6, 0.66, 3.26);
    box(block, 0, -1.8, -5.98, 15.6, 1.8, 3.26);
    box(block, 0, 0.66, -7.25, 15.6, 1.17, 0.73);
    for (const side of [-1, 1]) {
      box(block, side * 6.83, 0, -2.32, 1.94, 0.51, 3.9);
      box(slab, side * 6.83, 0.51, -2.32, 2.04, 0.095, 4.05);
      k.at(side * 4.5, 0.66, -5.9, 0, () => bench(k));
      // the west one stands in front of the ramp
      k.at(side * 4.35, 0, side < 0 ? -1.5 : -2.4, side * (-Math.PI / 2), () => bench(k));
    }
    // Four risers. The accessible approach runs across from the east end.
    for (let i = 0; i < 4; i++) {
      const z = -2.87 - 0.42 * i;
      box(slab, 1.55, 0, z, 3.4, (i + 1) * 0.165, 0.42);
      k.box(yellow, 1.55, (i + 1) * 0.165, z + 0.146, 3.4, 0.012, 0.067);
      for (const x of [0.02, 3.06]) {
        k.box(steel, x, (i + 1) * 0.165, z, 0.061, 0.89, 0.061);
        k.box(steel, x, 0.85 + (i + 1) * 0.165, z, 0.07, 0.07, 0.45);
      }
    }
    const ramp: [V3, V3, V3, V3] = [
      [-5.8, 0.026, -2.78],
      [-0.2, 0.66, -2.78],
      [-0.2, 0.66, -4.35],
      [-5.8, 0.026, -4.35],
    ];
    k.quad(slab, ...ramp);
    k.quad(slab, ramp[3], ramp[2], ramp[1], ramp[0]);
    box(slab, -0.175, 0, -3.565, 0.064, 0.66, 1.57);
    const [a, b, c, d] = ramp.map(([x, y, z]) => k.world(x, y, z));
    triQuad(a, b, c, d);
    k.quad(green, [-5.8, 0.01, -2.78], [-0.2, 0.01, -2.78], [-0.2, 0.66, -2.78], [-5.8, 0.026, -2.78]);
    for (let j = 0; j <= 12; j++) {
      const h = j * 0.052;
      k.box(green, -5.6 + j * 0.429, h, -2.78, 0.052, 0.95, 0.052);
      k.box(green, -5.6 + j * 0.429, h + 0.92, -2.78, 0.47, 0.056, 0.056);
    }
    for (const x of [4.1, 7.26]) box(green, x, -0.32, -0.16, 0.105, 2.49, 0.105);
    nameBoard(k, '卑路乍街休憩處', 5.68, 1.22, -0.16, 3.12, 0.85);
  });
}
