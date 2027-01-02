/** Street elevations from the Hill Road, Bonham Road and school photographs
 * in references/places.json. Each runs along local x, facing +z. */
import { type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { solid, triQuad } from '../colliders';
import { paint, steps } from './arch';
import { metal } from './facade';
import { nameBoard } from './name-board';
import type { Plot } from './western-sites';

const windowGlass = paint('#263e46', 0.23, 0.42),
  warm = paint('#ffe8b6', 0.45, 0, 1.4);
const limestone = paint('#ebe6d4'),
  jade = paint('#347659'),
  bronze = metal('#795634');
export function mass(k: GeometryBuilder, s: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(s, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}
function market(k: GeometryBuilder, w: number, h: number, stone: Style) {
  const span = (w - 1.6) / 5;
  for (let j = -2; j <= 2; j++) {
    const x = span * j;
    k.box(windowGlass, x, 0, 0.055, span - 0.24, 14, 0.16);
    for (let m = -2; m <= 2; m++) k.box(jade, x + (m * span) / 5.3, 0.1, 0.18, 0.094, 4.2, 0.13);
    const top = 4.95;
    for (let m = -8; m <= 8; m++) {
      const u = x + (m * span) / 18.5,
        v = span / 40;
      k.sheet(
        m % 2 ? jade : paint('#91b47d'),
        [u - v, top, 1.65],
        [u + v, top, 1.65],
        [u + v, 7.59, 0.18],
        [u - v, 7.59, 0.18],
      );
    }
    triQuad(
      k.world(x - span / 2, top, 1.65),
      k.world(x + span / 2, top, 1.65),
      k.world(x + span / 2, 7.59, 0.18),
      k.world(x - span / 2, 7.59, 0.18),
    );
    for (let m = 0; m < 7; m++) k.box(jade, x, 8 + m * 0.2, 0.18, span - 0.2, 0.13, 0.16);
    for (const y of [7.59, 10, 13.62]) mass(k, stone, x, y, 0.2, span, 0.48, 0.41);
    if (j !== 0)
      for (let m = -1; m <= 1; m++) {
        const bx = x + m * 1.1;
        mass(k, paint(m === 0 ? '#2e6154' : '#9b6546'), bx, 0, 0.63, 1, 0.79, 0.88);
        for (let i = 0; i < 3; i++)
          k.box(
            paint(['#80a041', '#c45e21', '#d49a34'][(i + m + 4) % 3]),
            bx - 0.32 + i * 0.32,
            0.79,
            0.67,
            0.27,
            0.16,
            0.64,
          );
      }
  }
  for (let j = 0; j <= 5; j++) mass(k, stone, (j - 2.5) * span, -2, 0.39, 0.34, 17, 0.89);
  for (let j = 0; j < 10; j++) {
    const x = ((j - 4.5) * span) / 2;
    k.box(windowGlass, x, 15, 0.14, span * 0.29, h - 17, 0.36);
    for (let row = 0; row < 24; row++)
      k.box(metal('#72817b'), x, 15 + (row * (h - 17)) / 24, 0.36, span * 0.29, 0.09, 0.11);
    k.box(stone, x - span * 0.25, 14, 0.22, 0.42, h - 14, 0.59);
  }
  mass(k, stone, 0, 4.42, 0.92, w, 0.45, 1.96);
  for (let j = -6; j <= 6; j++) k.box(warm, (j * w) / 14, 4.36, 1.5, 0.61, 0.07, 0.2);
  nameBoard(k, '石塘咀市政大廈', 0, 5.03, 1.76, 9.7, 1.44);
  nameBoard(k, '石塘咀街市', 0, 3.31, 1.7, 4.8, 1);
  for (const x of [-w / 2 + 0.33, w / 2 - 0.33]) mass(k, stone, x, -0.64, 0.32, 0.68, h + 0.64, 0.8);
}
function anthony(k: GeometryBuilder, w: number, h: number, d: number, stone: Style) {
  const dark = paint('#242323');
  const nave = h * 0.49;
  mass(k, stone, 0, -12, 0, w, nave + 12, d);
  mass(k, limestone, 0, nave, 0, w + 0.63, 0.39, d + 0.79);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (3.8 + i * 2.53);
      k.box(dark, x, 1.74, d / 2 + 0.03, 1.16, 11.9, 0.11);
      k.box(bronze, x, 1.74, d / 2 + 0.11, 0.055, 11.9, 0.05);
      for (let j = 0; j < 6; j++) k.box(bronze, x, 3.45 + j * 1.72, d / 2 + 0.11, 1.16, 0.065, 0.058);
      k.box(windowGlass, x, 15, d / 2 + 0.042, 1, 0.97, 0.15);
    }
  const z = d / 2 - 1.8;
  mass(k, stone, 0, 0, z, 4.81, h - 7, 5.28);
  for (const y of [7.72, 11.85, 20, 28.9]) mass(k, limestone, 0, y, z, 5.14, 0.32, 5.55);
  for (const y of [9.31, 15.73, 24.77]) k.box(dark, 0, y, z + 2.67, 0.88, 1.79, 0.15);
  for (const side of [-1, 1]) {
    k.box(windowGlass, 1.38 * side, 13.4, z + 2.68, 0.48, 1.2, 0.13);
    for (const p of [-1, 1]) mass(k, limestone, side * 1.1, h - 7, z + p * 1.1, 0.46, 3.25, 0.46);
  }
  mass(k, stone, 0, h - 3.75, z, 3.15, 0.56, 3.15);
  k.box(bronze, 0, h - 3.19, z, 0.16, 3.19, 0.16);
  k.box(bronze, 0, h - 1.17, z, 1.68, 0.14, 0.16);
  mass(k, stone, 0, h - 3.19, z, 1.71, 0.75, 1.71);
  k.at(0, 0, d / 2 + 0.88, 0, () => {
    k.box(dark, 0, -1, 0, 4.12, 5.9, 0.19);
    for (const s of [-1, 1]) mass(k, stone, 2.64 * s, -1, 0.27, 0.61, 6.53, 1.37);
    mass(k, limestone, 0, 5.32, 0.29, 6.9, 0.45, 1.7);
    for (let i = 0; i < 8; i++) mass(k, stone, 0, 5.77 + i * 0.21, 0.28, 6.43 - i * 0.8, 0.21, 1.63);
    nameBoard(k, '聖安多尼堂', 0, 4.96, 1.1, 4.94, 1.07);
    k.box(bronze, 0, 0.12, 0.09, 0.09, 4.75, 0.08);
  });
}
function loPan(k: GeometryBuilder, w: number, d: number) {
  const tile = paint('#244c48'),
    red = paint('#952e1a'),
    ochre = paint('#d89645');
  const brick: Style = { mat: 'rubble' };
  // The two pitched roofs are separated by a sunken courtyard. The
  // uphill hall sits higher on the cut, with gables against the bank.
  const front = d / 2;
  mass(k, brick, 0, -9, -0.5, w, 12.8, d - 1);
  for (const side of [-1, 1]) {
    const centre = side * 4,
      lift = side > 0 ? 0 : 2.35;
    mass(k, brick, 0, 3.8, centre - (side > 0 ? 0.5 : 0), w, 1.72 + lift, side > 0 ? 5 : 6);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        mass(k, brick, s * (w / 2 - 0.19), 5.52 + lift + j * 0.52, centre, 0.46, 0.52, 6 - j * 1.13);
      for (let i = 0; i < 10; i++) {
        const z = centre + s * (i + 0.5) * 0.326,
          y = 7.66 + lift - i * 0.22;
        mass(k, tile, 0, y, z, w - 0.42, 0.27, 0.42);
        mass(k, jade, 0, y + 0.22, z, w - 0.4, 0.12, 0.12);
      }
      for (let j = 0; j < 4; j++)
        mass(k, ochre, s * (3.1 + 0.63 * j), 7.96 + lift + j * j * 0.09, centre, 0.73, 0.34, 0.35);
    }
    mass(k, red, 0, 7.94 + lift, centre, 6.5, 0.51, 0.49);
    for (let j = -4; j <= 4; j++) mass(k, j % 2 ? ochre : jade, j * 0.62, 8.43 + lift, centre, 0.29, 0.34, 0.27);
  }
  // Granite jambs and lintel frame the recessed doors.
  mass(k, brick, 0, 4.08, front - 0.5, w, 1.44, 1);
  for (const s of [-1, 1]) {
    mass(k, brick, s * (w / 4 + 0.99), -9, front - 0.5, w / 2 - 1.98, 13.08, 1);
    mass(k, red, 2.14 * s, -1, d / 2 + 0.24, 0.33, 6.29, 0.61);
    k.box(ochre, 2.14 * s, 0.4, d / 2 + 0.58, 0.07, 3.36, 0.06);
    for (let j = 0; j < 5; j++) k.box(red, s * (2.88 + j * 0.58), 3.78, d / 2 + 0.08, 0.47, 0.86, 0.19);
  }

  mass(k, tile, 0, 5.06, d / 2 + 0.47, w + 0.61, 0.41, 1.54);
  mass(k, windowGlass, 0, -0.37, front - 0.92, 3.98, 4.48, 0.16);
  for (const s of [-1, 1]) {
    mass(k, red, s * 0.93, 0, front - 0.8, 1.78, 3.54, 0.125);
    k.box(ochre, s * 0.31, 1.27, front - 0.72, 0.17, 0.27, 0.07);
  }
  // Ching Lin Terrace has no vehicular approach. Three flights meet
  // on landings between the houses at the foot of the hill.
  mass(k, brick, 0, -9, front + 0.86, w, 8.82, 3.72);
  mass(k, limestone, 0, -0.18, front + 0.86, w, 0.18, 3.72);
  for (const s of [-1, 1]) mass(k, brick, s * (w / 2 - 0.15), 0, front + 1.31, 0.3, 0.89, 2.76);
  mass(k, brick, 2.05, 0, front + 2.55, 7.63, 0.88, 0.29);
  mass(k, brick, -5.21, 0, front + 2.55, 1.52, 0.88, 0.29);
  const rise = 4.36,
    run = 6.36;
  for (let i = 0; i < 3; i++) {
    const base = -(i + 1) * rise,
      toe = front + 2.72 + run + i * (run + 1.16);
    k.at(-3.1, base, toe, 0, () => steps(k, 2.46, rise, run, limestone));
    for (let j = 0; j < 10; j++) {
      const y = base + (rise * j) / 10 - 0.13;
      mass(k, brick, -3.1, -14.2, toe - ((j + 0.5) * run) / 10, 2.46, 14.2 + y, run / 10);
    }
    if (i < 2) mass(k, brick, -3.1, -14.2, toe + 0.58, 2.69, 14.2 + base, 1.16);
  }
  nameBoard(k, '魯班先師廟', 0, 4.07, d / 2 + 0.31, 4.1, 0.81);
  for (let i = -3; i <= 3; i++) k.box(warm, i * 0.56, 3.59, d / 2 + 0.38, 0.25, 0.32, 0.26);
}
export function civic(k: GeometryBuilder, site: Plot, stone: Style, trim: Style) {
  const [name, , h, levels, , , w, d, , kind] = site;
  if (kind === 'church') {
    anthony(k, w, h, d, stone);
    return;
  }
  if (kind === 'temple') {
    loPan(k, w, d);
    return;
  }
  mass(k, stone, 0, -12, 0, w, h + 12, d);
  k.at(0, 0, d / 2, 0, () => {
    if (kind === 'market') {
      market(k, w, h, stone);
      return;
    }
    const paul = kind === 'paul',
      pitch = (h - 4) / (levels - 1);
    const n = Math.max(5, Math.round(w / (paul ? 1.34 : 2.53)));
    const width = w / (n + 1);
    for (let i = 0; i < levels - 1; i++) {
      const y = 4 + i * pitch;
      mass(k, paul ? trim : limestone, 0, y, 0.055, w - 0.8, pitch, 0.16);
      k.box(windowGlass, 0, y + 0.28, 0.16, w - width, pitch * 0.56, 0.12);
      for (let j = 0; j < n; j++) {
        const x = (j - (n - 1) * 0.5) * width;
        mass(
          k,
          paul ? metal('#8c9697') : stone,
          x,
          y + (paul ? 0.28 : 0),
          0.25,
          paul ? 0.056 : 0.23,
          paul ? pitch * 0.56 : pitch,
          paul ? 0.11 : 0.48,
        );
        if (!paul) k.box(limestone, x + width / 4, y + 0.34, 0.22, 0.08, pitch * 0.49, 0.1);
      }
      mass(k, limestone, 0, y + 0.12, 0.27, w, 0.15, 0.58);
    }
    k.box(windowGlass, 0, -0.64, 0.04, w - 1, 3.98, 0.17);
    for (let j = -3; j <= 3; j++) mass(k, stone, (j * (w - 1)) / 6, -0.72, 0.17, 0.31, 4, 0.42);
    mass(k, stone, 0, 3.34, 0.68, w, 0.51, 1.51);
    nameBoard(k, name, 0, name === '聖士提反堂中學' ? 3.86 : 3.14, 1.42, Math.min(w - 0.66, 11), 1.24);
    if (paul) {
      mass(k, stone, -w * 0.39, 0, 0.45, w * 0.18, h + 1, 0.95);
      for (let i = 0; i < 8; i++) k.box(bronze, -w * 0.39 + (i - 3.5) * 0.46, 5, 0.97, 0.081, h - 6, 0.15);
    }
  });
  // Classroom windows overlooking the yard.
  mass(k, windowGlass, 0, 4, -d / 2, w - 1, h - 4.82, 0.12);
  for (let i = 0; i < levels - 1; i++) mass(k, stone, 0, 4 + (i * (h - 4)) / levels, -d / 2 - 0.1, w, 0.94, 0.24);
  mass(k, stone, w * 0.21, h, 0, w * 0.27, 1.74, d * 0.47);
}
