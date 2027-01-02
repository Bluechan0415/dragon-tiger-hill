/** The side elevations on Sai Cheung Street, looking out from Belcher's Street.
 * Each frontage is in its own frame, with +z out onto the pavement. */
import { CircleGeometry, Matrix4 } from 'three/webgpu';

import { type GeometryBuilder, type Style, hex } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { solid } from '../colliders';
import { paint } from './arch';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { fixedShop } from './shopfronts';

const cream = paint('#ebdfc9');
const teal = paint('#286467');
const red = paint('#a4211b');
const slate = metal('#2e3b41');
const steel = metal('#a7b0b1');
const brass = metal('#c09257');
const glass = paint('#284855', 0.23, 0.32);
const light = paint('#fff0ce', 0.5, 0, 1.5);
const paper = paint('#faf1cf', 0.6, 0, 0.27);
const black = paint('#172126');
const amber = paint('#ffb320', 0.5, 0, 0.21);

function block(k: GeometryBuilder, mat: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(mat, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

function canopy(k: GeometryBuilder, w: number, y: number, colour: Style) {
  block(k, colour, 0, y, 0.54, w, 0.24, 1.23);
  k.box(light, 0, y - 0.048, 0.89, w - 0.36, 0.054, 0.15);
  const [x, , z] = k.world(0, 0, 1.54);
  addLight(x, z, 5.25, '#ffdda0', 0.27);
}

/** The C1 shop wraps round the end of Hoi Tao. Keep both the short and long
 * shop windows at the same height, with menu sheets on each frame. */
export function noodleCorner(k: GeometryBuilder, d: number) {
  const w = 5.94;
  k.at((w - d) / 2, 0, 0.066, 0, () => {
    fixedShop(k, w, { name: '阿一豬扒酸辣米線', category: 'restaurant', road: 'SCH', side: 1 });
    solid(k, 0, -0.38, 0.025, w, 3.64, 0.18);
    canopy(k, w, 4.5, cream);
    for (const x of [-2.7, -0.55, 0.54, 2.69]) k.box(steel, x, -0.12, 0.15, 0.084, 3.42, 0.12);
    for (const s of [-1, 1]) {
      k.box(steel, s * 0.105, 0.81, 0.24, 0.044, 0.75, 0.06);
      for (let j = 0; j < 3; j++) {
        const x = s * (0.95 + j * 0.62);
        k.box(paper, x, 1.21, 0.155, 0.56, 0.83, 0.036);
        k.box(red, x, 1.87, 0.178, 0.56, 0.17, 0.024);
        for (let row = 0; row < 5; row++) k.box(row % 2 ? red : slate, x, 1.32 + row * 0.1, 0.18, 0.41, 0.028, 0.022);
      }
      k.box(red, s * 1.74, -0.22, 0.12, 2.29, 0.68, 0.21);
    }
    k.box(red, 0, 2.64, 0.15, w, 0.12, 0.15);
    k.box(red, -w / 2, 3.32, 0.12, 0.31, 1.14, 0.44);
  });
  // Service door, extractor blades and the kitchen flue beside the rear lane.
  const x = w / 2;
  block(k, slate, x, -0.4, 0.066, d - w - 0.1, 4.72, 0.19);
  k.box(steel, x - 0.86, 0.04, 0.18, 1.25, 2.78, 0.07);
  k.box(slate, x - 0.44, 1, 0.25, 0.09, 0.35, 0.09);
  for (let i = 0; i < 17; i++) k.box(steel, x + 0.65, 0.38 + i * 0.175, 0.19, 1.51, 0.065, 0.14);
  for (const off of [-1.63, 1.57]) k.box(steel, x + off, -0.42, 0.16, 0.13, 12.9, 0.17);
  for (const bay of [-2.96, 0, 2.96]) {
    for (let j = 0; j < 16; j++) {
      const y = 4.68 + j * 2.85;
      k.box(cream, bay, y, 0.03, 2.97, 0.18, 0.28, 'nb');
      if ((j + Math.floor(bay)) % 3 === 0) continue;
      k.box(steel, bay + 0.43, y + 0.21, 0.19, 0.82, 0.48, 0.42, 'n');
      k.box(slate, bay + 0.43, y + 0.27, 0.406, 0.68, 0.34, 0.026, 'n');
    }
  }
}

/** Shop A faces Praya. The vehicle entrance turns the corner into the five-storey base. */
export function lungCheungPodium(k: GeometryBuilder, stone: Style, span: number, depth: number, h: number) {
  const cut = 3.62,
    opening = 5.92,
    side = (span - opening) / 2;
  block(k, stone, 0, 3.85, -depth / 2, span, h - 3.85, depth);
  block(k, stone, 0, -1.6, -(depth + cut) / 2, span, 5.45, depth - cut);
  for (const s of [-1, 1]) {
    const x = (s * (opening + side)) / 2;
    block(k, stone, x, -1.6, -cut / 2, side, 5.45, cut);
    block(k, teal, x, -0.3, 0.056, side - 0.22, 4.69, 0.17);
    k.box(glass, x, 0.4, 0.15, side - 0.56, 2.66, 0.07);
    for (let i = -1; i <= 1; i++) k.box(brass, x + i * 0.94, 0.37, 0.196, 0.061, 2.8, 0.06);
    k.box(amber, s * (opening / 2 + 0.12), 0, 0.18, 0.23, 2.46, 0.19);
    for (let i = 0; i < 6; i++) k.box(black, s * (opening / 2 + 0.12), i * 0.41, 0.279, 0.23, 0.19, 0.02);
    k.box(light, s * 1.2, 3.76, -1.8, 0.15, 0.075, 2.8);
  }
  k.box(black, 0, -0.27, -cut + 0.036, opening, 4.08, 0.08);
  for (let i = 0; i < 12; i++) k.box(slate, 0, 0.28 + i * 0.25, -cut + 0.09, opening - 0.1, 0.065, 0.05);
  // Painted dividing island, ticket cabinet and the lowered entrance arm.
  block(k, amber, -1.98, -0.18, -1.82, 1.42, 0.57, 3.31);
  block(k, teal, -2.01, 0.39, -2.26, 1.18, 2.59, 1.97);
  k.box(glass, -2.01, 1.31, -1.26, 1.03, 1.45, 0.08);
  block(k, amber, -1.44, 0.39, -0.73, 0.49, 1.03, 0.48);
  k.box(black, -1.44, 1.12, -0.47, 0.29, 0.18, 0.046);
  block(k, cream, 0.76, 1.17, -1.8, 4.16, 0.15, 0.12);
  for (let i = 0; i < 6; i++) k.box(red, -1.02 + 0.65 * i, 1.18, -1.729, 0.32, 0.13, 0.03);
  block(k, teal, 0, 3.17, 0.14, opening + 0.4, 1.33, 0.36);
  nameBoard(k, '龍翔花園停車場', 0, 3.25, 0.32, opening, 1.11);
  // Square P sign above the barrier, facing the junction.
  k.at(-4.69, 2.06, 0.24, 0, () => {
    k.box(paint('#154cad', 0.57, 0, 0.62), 0, 0, 0, 1.2, 1.2, 0.12);
    k.box(paper, -0.21, 0.16, 0.068, 0.17, 0.88, 0.018);
    k.box(paper, 0.24, 0.55, 0.068, 0.16, 0.41, 0.018);
    for (const y of [0.48, 0.89]) k.box(paper, 0.043, y, 0.073, 0.47, 0.15, 0.014);
  });
  canopy(k, span, 4.62, teal);
  for (let i = 0; i < 4; i++) {
    const y = 5.23 + i * 3.15;
    k.box(slate, 0, y, 0.04, span - 0.47, 2.23, 0.12);
    for (let row = 0; row < 8; row++) k.box(steel, 0, y + 0.13 + row * 0.26, 0.135, span - 0.49, 0.069, 0.14, 'nb');
    for (let j = -2; j <= 2; j++) k.box(teal, j * 2.37, y, 0.19, 0.18, 2.23, 0.33, 'b');
    k.box(cream, 0, y - 0.3, 0.18, span, 0.29, 0.46, 'b');
  }
}

function laundry(k: GeometryBuilder) {
  block(k, glass, 0, -0.24, 0.056, 3.95, 3.7, 0.16);
  const drum = new CircleGeometry(0.305, 16);
  const pane = new CircleGeometry(0.238, 16);
  for (const x of [-1.39, -0.55, 0.29]) {
    for (const y of [0.26, 1.21]) {
      k.box(cream, x, y, 0.17, 0.815, 0.925, 0.17);
      k.add(steel, drum, new Matrix4().makeTranslation(x, y + 0.391, 0.267));
      k.add(glass, pane, new Matrix4().makeTranslation(x, y + 0.391, 0.274));
      k.box(teal, x, y + 0.74, 0.263, 0.7, 0.113, 0.026);
    }
  }
  k.box(light, -0.53, 2.28, 0.19, 2.52, 0.064, 0.09);
  for (const x of [0.82, 1.8]) k.box(steel, x, 0, 0.16, 0.082, 3.37, 0.12);
  k.box(steel, 1.02, 0.85, 0.27, 0.05, 0.66, 0.12);
  nameBoard(k, '利豐行洗衣專門店', 0, 3.33, 0.22, 3.79, 1.06);
}

function parcelCounter(k: GeometryBuilder) {
  block(k, black, 0, -0.3, 0.055, 3.95, 4.8, 0.18);
  const carton = paint('#b48957', 0.62, 0, 0.15);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.69;
    for (let j = 0; j < 5; j++) {
      if ((i + j) % 5 === 2) continue;
      const y = 0.22 + j * 0.5;
      k.box(carton, x, y, 0.18, 0.58, 0.4, 0.14, 'n');
      k.box(paper, x - 0.075, y + 0.134, 0.256, 0.24, 0.12, 0.03);
    }
    k.box(steel, x - 0.345, 0.16, 0.24, 0.045, 2.54, 0.07);
  }
  for (let j = 0; j <= 5; j++) k.box(steel, 0, 0.16 + j * 0.5, 0.214, 3.56, 0.055, 0.13);
  block(k, slate, 0.46, -0.2, 0.42, 2.72, 1.25, 0.47);
  k.box(red, 0.46, 0.85, 0.66, 2.73, 0.136, 0.034);
  k.box(steel, 0.46, 1.05, 0.42, 2.85, 0.089, 0.54);
  k.box(light, 0, 2.84, 0.21, 3.33, 0.094, 0.12);
  nameBoard(k, '順豐站', 0, 3.33, 0.22, 3.78, 1.06);
}

/** Belcher Court. Two 24-floor blocks with paired projecting wings towards
 * Sai Cheung Street. The shop thresholds step up from the tram to the bus stop. */
export function belcherCourt(k: GeometryBuilder, span: number, h: number, podium: number) {
  canopy(k, span, 4.98, teal);
  for (let i = 0; i < 5; i++) {
    const x = 4 * (i - 2);
    k.at(x, 0.04 + 0.073 * i, 0.055, 0, () => {
      if (i === 1) laundry(k);
      else if (i === 2) parcelCounter(k);
      else if (i === 3) {
        block(k, glass, 0, -0.29, 0.06, 3.95, 4.7, 0.18);
        for (const s of [-1, 1]) {
          k.box(teal, 1.48 * s, -0.24, 0.17, 0.92, 3.52, 0.23);
          k.box(brass, 0.98 * s, -0.2, 0.19, 0.08, 3.5, 0.16);
          k.box(brass, s * 0.13, 0.85, 0.27, 0.061, 0.76, 0.08);
          for (let j = 0; j < 6; j++) k.box(brass, 1.48 * s, 0.69 + 0.21 * j, 0.301, 0.59, 0.17, 0.036);
        }
        k.box(light, 0, 2.82, 0.17, 1.89, 0.32, 0.08);
        nameBoard(k, '寶翠閣', 0, 3.33, 0.21, 3.79, 1.06);
      } else {
        solid(k, 0, -0.28, 0.05, 3.96, 3.61, 0.19);
        const agency = i === 0;
        fixedShop(k, 4, {
          name: agency ? '智高物業' : '黃文雄醫生',
          category: agency ? 'estate-agent' : 'clinic',
          road: 'SCH',
          side: -1,
        });
        if (agency) {
          for (let row = 0; row < 3; row++)
            for (let j = 0; j < 4; j++) {
              const a = -1.48 + j * 0.49,
                b = 0.59 + row * 0.55;
              k.box(paper, a, b, 0.09, 0.46, 0.51, 0.04);
              k.box(red, a, b + 0.38, 0.12, 0.45, 0.12, 0.022);
              for (let l = 0; l < 3; l++) k.box(slate, a, b + 0.08 + l * 0.08, 0.12, 0.32, 0.021, 0.022);
            }
        } else {
          k.box(cream, 0, 0.66, 0.112, 3.58, 0.95, 0.12);
          for (const s of [-1, 1]) k.box(teal, 0, 1.08 + s * 0.51, 0.17, 3.58, 0.092, 0.048);
          for (const dx of [-0.84, 0.84]) k.box(steel, dx, -0.13, 0.17, 0.1, 3.37, 0.12);
        }
      }
    });
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 4;
    k.box(slate, x, 5.25, 0.054, 3.74, 0.84, 0.123);
    for (let j = 0; j < 5; j++) k.box(steel, x, 5.27 + 0.16 * j, 0.151, 3.73, 0.061, 0.16);
  }
  const floor = (h - podium) / 24;
  for (const cx of [-5, 5]) {
    const wall = fac(hex('#dad5c3'), cx < 0 ? 0.28 : 0.65, 0.7, 0, 1.76, floor, 1.47, 1.56);
    for (const side of [-1, 1]) {
      const center = cx + side * 2.07;
      block(k, wall, center, podium, 0.16, 3.52, h - podium, 1.49);
      k.box(teal, center + side * 1.72, podium, 0.93, 0.15, h - podium, 0.19);
      for (let i = 0; i < 24; i++) {
        const y = podium + i * floor;
        k.box(cream, center, y, 0.94, 3.52, 0.28, 0.27, 'nb');
        if (i % 3 === 1 || i > 12) continue;
        k.box(steel, center - side * 0.93, y + 0.29, 1.06, 0.84, 0.42, 0.43, 'n');
        k.box(slate, center - side * 0.93, y + 0.34, 1.288, 0.68, 0.32, 0.035, 'n');
      }
      block(k, cream, center, h, 0.23, 3.69, 0.4, 1.71);
    }
  }
}

/** At the bend the southbound bus stop stands opposite the noodle shop.
 * Both poles are on the kerb side of the footway. */
export function saiCheungSigns(k: GeometryBuilder) {
  const disc = new CircleGeometry(0.398, 24);
  const white = paint('#ffffff', 0.55, 0, 0.34);
  k.at(61.6, 0.6, 36.26, 0, () => {
    block(k, slate, 0, -0.28, 0, 0.099, 4.05, 0.099);
    const at = new Matrix4().makeTranslation(0, 3.38, 0.055);
    k.add(paint('#c61816', 0.57, 0, 0.49), disc, at);
    k.add(steel, disc, at.makeTranslation(0, 3.38, 0.041).multiply(new Matrix4().makeRotationY(Math.PI)));
    k.box(white, 0, 3.3, 0.067, 0.62, 0.16, 0.025);
    // Cantilever the blade over the pavement, with the whole frame above head height.
    nameBoard(k, '西祥街', -0.82, 2.42, 0.04, 2.06, 0.46);
    for (let i = 0; i <= 12; i++) k.box(teal, 0, -0.07, -i * 0.29, 0.05, 1.04, 0.041, 'tb');
    for (const y of [0.14, 0.96]) k.box(teal, 0, y, -1.74, 0.082, 0.072, 3.53);
    solid(k, 0, -0.07, -1.74, 0.09, 1.1, 3.53);
  });
  k.at(69.52, 0.51, 31.42, -0.47, () => {
    block(k, amber, 0, -0.38, 0, 0.102, 3.55, 0.102);
    block(k, slate, 0, -0.35, 0, 0.38, 0.44, 0.38);
    k.add(amber, disc, new Matrix4().makeTranslation(0, 2.82, 0.067));
    k.add(red, disc, new Matrix4().makeTranslation(0, 2.82, -0.066).multiply(new Matrix4().makeRotationY(Math.PI)));
    k.box(cream, 0, 0.92, 0.045, 0.54, 1.17, 0.11);
    k.box(red, 0, 1.91, 0.106, 0.54, 0.18, 0.019);
    for (let i = 0; i < 10; i++) k.box(i % 4 ? slate : teal, 0, 1.05 + i * 0.081, 0.106, 0.4, 0.028, 0.022);
    k.box(slate, 0, 2.64, 0.083, 0.62, 0.33, 0.046);
    k.box(white, 0, 2.75, 0.115, 0.49, 0.08, 0.031);
  });
}
