/** Hoi Tao Building (7–11 Belcher’s Street). The LandsD survey describes
 * a single long slab. Its three sections step back towards Sai Cheung Street. */
import { type GeometryBuilder, hex } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { PRAYA } from '../praya';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { noodleCorner } from './sai-cheung-street';
import { fixedShop, type FixedShop } from './shopfronts';

const stone = paint('#cccac2');
const sill = paint('#e2e2d9');
const dark = metal('#435052');
const steel = metal('#889699');
const frame = metal('#c8d2cd');
const blue = paint('#334b56', 0.28, 0.18);
const shops: (FixedShop | null)[] = [
  { name: 'M. CAKE', category: 'bakery', awning: '#f1cc7c' },
  { name: 'TIN FAT', category: 'roast-meat', awning: '#a83a25' },
  null,
  { name: '錢大媽 卑路乍街', category: 'supermarket', awning: '#ba3027' },
  null,
  null,
  { name: '茶星人', category: 'coffee', brand: 'E.Tea', awning: '#406b59' },
  null,
  { name: 'A ONE', category: 'restaurant', variant: 1 },
];

function street(k: GeometryBuilder, i: number, span: number) {
  const shop = shops[i];
  solid(k, 0, -0.3, 0.09, span, 3.54, 0.21);
  if (shop) {
    fixedShop(k, span, { ...shop, road: 'BEL', side: 1 });
    return;
  }
  if (i === 5) {
    k.box(steel, 0, -0.27, 0.05, span - 0.18, 4.4, 0.11);
    for (let row = 0; row < 21; row++) k.box(dark, 0, row * 0.18, 0.12, span - 0.2, 0.04, 0.04, 'n');
    k.box(sill, 0, 3.76, 0.17, span, 0.51, 0.41);
    return;
  }
  k.box(blue, 0, -0.2, 0.05, span - 0.12, 3.52, 0.14);
  for (const x of [-1.65, -0.92, 0, 0.92, 1.65]) k.box(frame, x, 0, 0.16, 0.08, 3.25, 0.1);
  for (const side of [-1, 1]) {
    k.box(frame, side * 0.16, 0.88, 0.25, 0.05, 0.69, 0.06);
    for (let n = 0; n < 8; n++) k.box(steel, side * 1.27, 0.62 + n * 0.17, 0.16, 0.57, 0.145, 0.07);
  }
  if (i === 4) nameBoard(k, '海都樓', 0, 3.26, 0.14, span - 0.24, 0.92);
  else {
    k.box(dark, 0, 3.18, 0.14, span - 0.12, 1.02, 0.29);
    for (let j = -7; j <= 7; j++) k.box(frame, j * 0.21, 3.21, 0.32, 0.042, 0.96, 0.11);
  }
}

export function hoiTao(k: GeometryBuilder, plots: Footprint[]) {
  const span = 3.62,
    width = span * 3,
    podium = 4.68,
    floor = 2.85;
  const [x, , z] = k.world(42.08, 0, 34.1);
  plots.push({
    x,
    z,
    ry: PRAYA.ry + Math.atan2(1.17, width),
    w: 3 * width,
    d: 11.95,
    h: 50.9,
    surveyId: '3160316189T20050430',
  });
  for (let i = 0; i < 3; i++) {
    const face = 40.3 - i * 1.17;
    const d = face - 28.35;
    k.at(42.08 + (i - 1) * width, 0.54, face, 0, () => {
      k.box(stone, 0, -1.1, -d / 2, width, podium + 1.1, d, 'b');
      solid(k, 0, -1.1, -d / 2, width, podium + 1.1, d);
      if (i === 2) k.at(width / 2, 0, -d / 2, Math.PI / 2, () => noodleCorner(k, d));
      for (let j = 0; j < 3; j++) k.at((j - 1) * span, 0, 0.045, 0, () => street(k, i * 3 + j, span));
      k.box(sill, 0, 4.32, 0.45, width, 0.35, 1.18);
      solid(k, 0, 4.32, 0.45, width, 0.35, 1.18);
      const windows = fac(hex(['#d4d6d2', '#c8cecc', '#dad9d1'][i]), 0.24 + i * 0.21, 0.61, 0, 1.78, floor, 1.43, 1.69);
      k.box(windows, 0, podium, -d / 2 - 0.14, width - 0.12, floor * 16, d - 0.28, 'tb');
      solid(k, 0, podium, -d / 2 - 0.14, width - 0.12, floor * 16, d - 0.28);
      // Enclosed balconies on each side of a deep central service stack.
      for (const side of [-1, 1]) {
        const dx = side * 2.84;
        k.box(windows, dx, podium, 0.02, 4.75, floor * 16, 0.84, 'tb');
        solid(k, dx, podium, 0.02, 4.75, floor * 16, 0.84);
        k.box(steel, side * 0.18, podium, -0.14, 0.1, floor * 16, 0.12);
        k.box(sill, side * 5.18, podium, 0.45, 0.12, floor * 16, 0.23);
        for (let j = 0; j < 16; j++) {
          const y = podium + j * floor;
          k.box(sill, dx, y, 0.53, 4.86, 0.22, 0.31, 'nb');
          for (const off of [-1.4, 1.4]) {
            if ((i * 3 + j + side + (off < 0 ? 2 : 1)) % 4 === 0) continue;
            k.box(frame, dx + off, y + 0.1, 0.72, 0.84, 0.49, 0.47, 'n');
            k.box(dark, dx + off, y + 0.15, 0.97, 0.7, 0.36, 0.04, 'n');
          }
          if ((i + j + side) % 3 === 0) {
            k.box(dark, dx, y + 1.42, 0.86, 2.06, 0.06, 0.06);
            for (const off of [-1, 1]) k.box(steel, dx + off, y + 1.42, 0.65, 0.055, 0.06, 0.45);
          }
        }
      }
      k.box(stone, 0, 50.28, -d / 2 + 0.4, width, 0.62, d + 1.05, 'b');
      solid(k, 0, 50.28, -d / 2 + 0.4, width, 0.62, d + 1.05);
      k.box(sill, 0, 50.9, -d * 0.54, 4.7, 2.45, 4.8);
      solid(k, 0, 50.9, -d * 0.54, 4.7, 2.45, 4.8);
    });
  }
}
