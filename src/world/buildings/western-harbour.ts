/** From Shing Sai Road east to the Western Wholesale Food Market.
 * OSM 761609177, 343471180, 184705829, 584492824 and the ArchSD pier plan.
 * The cargo missions still run down the open apron between the two public walks. */
import { type GeometryBuilder } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { triQuad } from '../colliders';
import { coastZ, K_FARM, MARKET_PIERS, SEA_Y } from '../layout';
import { paint } from './arch';
import { metal } from './facade';
import { nameBoard } from './name-board';
import { mass } from './western-civic';

const timber = paint('#ac7652'),
  wood = paint('#cc9964'),
  white = paint('#dddcca'),
  grey = paint('#918f84'),
  iron = metal('#4b585b'),
  blue = metal('#357688'),
  glass = paint('#224755', 0.18, 0.45),
  orange = paint('#d67834'),
  yellow = paint('#fbbd3c'),
  green = paint('#50864c'),
  lamp = paint('#ffe2ae', 0.35, 0, 1.6);
const floor = 3.24;

function shade(k: GeometryBuilder, length: number, depth: number) {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      mass(k, iron, s * (length / 2 - 0.42), 0, t * (depth / 2 - 0.4), 0.14, 3.14, 0.14);
    }
  for (const s of [-1, 1]) {
    mass(k, iron, 0, 3.08, s * (depth / 2 - 0.4), length, 0.18, 0.16);
    k.box(lamp, 0, 3.03, s * (depth / 2 - 0.4), length - 1, 0.055, 0.1);
  }
  for (let x = 0.06 - length / 2; x < length / 2; x += 0.31) mass(k, wood, x, 3.26, 0, 0.168, 0.13, depth);
}
function bench(k: GeometryBuilder, x: number, z: number, w: number) {
  mass(k, iron, x, 0, z, w - 0.26, 0.37, 0.5);
  mass(k, timber, x, 0.37, z, w, 0.11, 0.58);
  for (const j of [0.69, 0.86]) mass(k, wood, x, j, z + 0.24, w, 0.14, 0.07);
  for (const s of [-1, 1]) mass(k, iron, x + s * (w / 2 - 0.25), 0.46, z + 0.3, 0.06, 0.48, 0.06);
}

function belcherBay(k: GeometryBuilder) {
  // A walk of timber boards, reclaimed loading frames and the woven panels.
  const { x: origin, angle, rows, inset } = K_FARM;
  k.at(origin, 3.65, coastZ(origin), angle, () => {
    for (let i = -7; i <= 7; i++) {
      k.at(i * 9, 0, 0, 0, () => {
        mass(k, i % 2 ? wood : timber, 0, -0.35, 3.88, 9, 0.49, 7.4);
        for (let x = -4.3; x < 4.5; x += 0.43) k.box(timber, x, 0.14, 3.9, 0.024, 0.009, 7.21);
        const colors = [yellow, orange, white, blue];
        for (let j = 0; j < 7; j++) {
          const mat = colors[(i + 9 + j) % 4];
          for (let s = 0; s < 3; s++) k.box(mat, (j - 3) * 0.43, 0.33 + s * 0.22, 0.23, 0.39, 0.17, 0.06);
        }
        if (i % 2 === 0) {
          k.at(0, 0.14, 5.13, 0, () => {
            shade(k, 6.4, 3.48);
            bench(k, 0, 0.82, 4.1);
          });
          const [x, , z] = k.world(0, 0, 4);
          addLight(x, z, 8, '#ffcf93', 0.52);
        }
      });
    }
    // The garden lies landward of the boardwalk. Raised beds and the
    // circular white growing frames leave a clear path between them.
    for (const u of rows) {
      k.at(u, 0.02, inset, 0, () => {
        if (u === -6 || u === 7) {
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8;
            k.at(4.72 * Math.sin(a), 0, 4.72 * Math.cos(a), a, () => {
              if (j % 4 !== 0) {
                mass(k, white, 0, -0.55, 0, 1.82, 1.15, 0.98);
                mass(k, green, 0, 0.6, 0, 1.64, 0.19, 0.77);
                mass(k, white, 0, 0.64, 0.42, 0.09, 2.63, 0.09);
              }
              mass(k, white, 0, 3.25, 0, 1.94, 0.19, 1.4);
            });
          }
        } else
          for (let j = -1; j <= 1; j++) {
            mass(k, white, 3.22 * j, -0.51, 0, 1.76, 0.98, 7.25);
            mass(k, green, 3.22 * j, 0.47, 0, 1.53, 0.21, 7.02);
            for (let t = -4; t <= 4; t++)
              mass(k, paint(t % 2 ? '#829f49' : '#547337'), 3.22 * j, 0.68, t * 0.75, 1.31, 0.13, 0.41);
          }
      });
    }
    k.at(-59, 0.14, 7, Math.PI, () => {
      mass(k, blue, 0, -0.32, 0, 6.14, 1.86, 0.32);
      nameBoard(k, '卑路乍灣海濱長廊', 0, 0.36, 0.2, 5.98, 1.08);
    });
  });
}
function market(k: GeometryBuilder) {
  // Stacked horizontal loading floors under the long blue metal roof.
  for (const [x, w, floors] of [
    [211, 66, 2],
    [284, 63, 3],
    [359, 65, 2],
    [423, 45, 2],
  ]) {
    k.at(x, floor, -330, 0, () => {
      const top = 4.4 * floors;
      mass(k, white, 0, -0.5, 0, w, top + 0.5, 10.3);
      const count = Math.round(w / 5.55),
        cell = w / count;
      for (const s of [-1, 1]) {
        k.at(0, 0, s * 5.15, s < 0 ? Math.PI : 0, () => {
          for (let j = 0; j < count; j++) {
            const u = (j + 0.5) * cell - w / 2;
            k.box(j % 3 === 0 ? iron : glass, u, 0, 0.05, cell - 0.55, 3.51, 0.14);
            if (j % 3 === 0) for (let y = 0.22; y < 3.5; y += 0.26) k.box(grey, u, y, 0.14, cell - 0.67, 0.06, 0.06);
            for (let i = 1; i < floors; i++) {
              k.box(glass, u, 4.4 * i + 0.41, 0.055, cell - 0.14, 2.27, 0.17);
              for (let v = -1; v <= 1; v++) k.box(white, u + v * 1.34, 4.4 * i + 0.38, 0.16, 0.075, 2.32, 0.09);
            }
          }
          for (let i = 1; i <= floors; i++)
            mass(k, i === floors ? blue : white, 0, i * 4.4 - 0.75, 0.62, w + 0.3, 0.44, 1.65);
          k.box(lamp, 0, 3.55, 1.17, w - 0.36, 0.095, 0.14);
          for (let j = 0; j < count; j += 2) {
            const u = (j + 0.5) * cell - w / 2;
            mass(k, yellow, u, 0, 0.37, 0.17, 0.87, 0.17);
            for (const y of [0.23, 0.57]) k.box(iron, u, y, 0.37, 0.185, 0.16, 0.185);
          }
          if (x === 284) nameBoard(k, '西區副食品批發市場', 0, 7.08, 1.53, 13.9, 1.55);
        });
      }
      mass(k, blue, 0, top, 0, w + 0.85, 0.34, 12.63);
      for (let u = 0.11 - w / 2; u < w / 2; u += 1.36) k.box(white, u, top + 0.34, 0, 0.072, 0.07, 12.44);
      for (let u = -w / 2 + 6; u < w / 2 - 2; u += 14) mass(k, grey, u, top + 0.34, 0, 3.12, 1.12, 2.41);
    });
  }
}
function railing(k: GeometryBuilder, length: number) {
  const n = Math.ceil(length / 2.05);
  for (let i = 0; i <= n; i++) mass(k, iron, (i / n - 0.5) * length, 0, 0, 0.09, 1.13, 0.09);
  for (const h of [0.24, 0.51, 0.78, 1.07]) mass(k, h > 1 ? wood : iron, 0, h, 0, length, 0.063, 0.074);
}
function publicPiers(k: GeometryBuilder) {
  // North of the loading bays. Railings break at each pier mouth.
  let edge = 167;
  for (const [n, x, w, d] of MARKET_PIERS) {
    const left = x - w / 2;
    k.at((edge + left) / 2, floor, -342.19, 0, () => railing(k, left - edge));
    edge = x + w / 2;
    k.at(x, floor, -342.49, 0, () => {
      mass(k, grey, 0, -1.15, -d / 2, w, 1.08, d);
      mass(k, n === 3 ? green : n === 2 ? timber : white, 0, -0.07, -d / 2, w, 0.07, d);
      for (const s of [-1, 1]) {
        k.at(s * (w / 2 - 0.14), 0, -d / 2, Math.PI / 2, () => railing(k, d - 0.24));
        for (let z = 1.4; z < d; z += 5.54)
          mass(k, grey, s * (w / 2 - 1.62), SEA_Y - floor - 3, -z, 1.07, floor - SEA_Y + 2, 1.07);
        mass(k, iron, s * (w / 2 - 0.7), 0, -1.26, 0.24, 4.82, 0.24);
        k.box(lamp, s * (w / 2 - 0.7), 4.8, -1.26, 0.57, 0.14, 0.57);
      }
      k.at(0, 0, -d + 0.15, 0, () => railing(k, w - 0.28));
      addLight(x, -347, 13, '#ffdaa9', 0.66);
      if (n === 1) {
        for (const [u, z, h] of [
          [-4, -14, 1.52],
          [2, -16, 1.75],
          [4.35, -11, 0.87],
          [-2.15, -9, 0.74],
        ]) {
          mass(k, wood, u, 0, z, 2.36, h, 2.36);
          for (let t = 0; t < 8; t++) k.box(timber, u - 1.03 + t * 0.29, 0, z + 1.19, 0.055, h, 0.055);
          k.box(paint('#25463d'), u, 0.18, z + 1.24, 1.93, h - 0.29, 0.08);
        }
        k.at(0, 0, -5, 0, () => shade(k, 10.42, 4.92));
      } else if (n === 2) {
        k.at(0, 0, -5, 0, () => shade(k, 12, 6.47));
        for (let j = 0; j < 4; j++) mass(k, wood, 0, 0, -7.43 + j * 0.79, 9.5, 0.28 * (j + 1), 0.79);
        for (let j = 0.21; j < d; j += 0.41) k.box(wood, 0, 0, -j, w - 0.55, 0.009, 0.026);
      } else if (n === 3) {
        // Retained goods hoist, trolley and counterweight on Pier 3.
        for (const s of [-1, 1]) {
          mass(k, orange, s * 3.6, 0, -11, 0.46, 5.1, 0.58);
          mass(k, iron, s * 3.6, 0, -11, 0.95, 0.38, 1.78);
          bench(k, s * 4.5, -4.91, 3.7);
        }
        mass(k, orange, 0, 5.1, -11, 10.43, 0.68, 0.66);
        mass(k, iron, 1.58, 4.76, -11, 1.17, 0.51, 0.86);
        for (const u of [1.4, 1.76]) k.box(iron, u, 3.04, -11, 0.044, 1.82, 0.044);
        mass(k, yellow, 1.58, 2.78, -11, 0.63, 0.35, 0.39);
      } else {
        for (let i = 0; i < 6; i++) mass(k, grey, 2.5, 0, -15.25 - i * 0.52, 6.13, 0.17 * (i + 1), 0.52);
        const a = k.world(-5.02, 0, -9),
          b = k.world(-1.06, 0, -9),
          c = k.world(-1.06, 1.02, -18.11),
          corner = k.world(-5.02, 1.02, -18.11);
        // Already in world space, so the two faces share the exact ramp surface.
        k.at(-3.04, 0, -9, 0, () =>
          k.sheet(grey, [-1.98, 0, 0], [1.98, 0, 0], [1.98, 1.02, -9.11], [-1.98, 1.02, -9.11]),
        );
        triQuad(a, b, c, corner);
        mass(k, grey, 0, 0, -19.47, 11.13, 1.02, 2.72);
        bench(k, 0, -4.28, 4.3);
      }
    });
  }
  k.at((edge + 475) / 2, floor, -342.19, 0, () => railing(k, 475 - edge));
}
export function westernHarbour(k: GeometryBuilder) {
  belcherBay(k);
  market(k);
  publicPiers(k);
}
