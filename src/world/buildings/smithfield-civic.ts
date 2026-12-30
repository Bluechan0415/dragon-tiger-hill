/** Kennedy Town's public buildings. All coordinates are on the Smithfield grid. */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { solid } from '../colliders';
import { groundY, terrainY } from '../layout';
import { atSmithfield, SMITHFIELD } from '../smithfield';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';

const tile = paint('#ddc1a5'),
  marble = paint('#e6e4d8'),
  sandstone = paint('#c58a70');
const dark = metal('#38444b'),
  slate = paint('#295266', 0.27, 0.38),
  green = paint('#27705c');
const red = paint('#b42c24'),
  light = paint('#fff1c4', 0.5, 0, 1.6),
  yellow = paint('#f8b940');

function block(k: GeometryBuilder, style: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(style, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

function lobby(k: GeometryBuilder, w: number, name: string) {
  k.box(slate, 0, -0.45, 0.08, w, 3.81, 0.25);
  const n = Math.ceil(w / 1.2);
  for (let i = 0; i <= n; i++) k.box(dark, w * (i / n - 0.5), 0, 0.21, 0.08, 3.36, 0.082);
  for (const s of [-1, 1]) k.box(tile, s * 0.12, 0.88, 0.27, 0.05, 0.68, 0.054);
  k.box(light, 0, 2.86, 0.24, w, 0.15, 0.07);
  nameBoard(k, name, 0, 3.21, 0.16, w + 0.21, 1.04);
  const [x, , z] = k.world(0, 0, 1.6);
  addLight(x, z, 7, '#ffe2b2', 0.73);
}

// Rock Hill Street face of the market, with the library above the street stalls,
// a screened sports hall and a set-back mechanical floor.
function municipal(k: GeometryBuilder) {
  block(k, sandstone, 0, -3, 0, 25, 19.1, 24);
  block(k, tile, 0, 16.1, 0, 24.4, 31.3, 22.5);
  block(k, sandstone, 0, 47.4, 0, 24.8, 1.6, 23);
  block(k, marble, 1, 49, -1, 14, 4.9, 13.5);
  for (const s of [-1, 1]) {
    k.at(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      k.box(slate, 0, 6.8, 12.07, 24.55, 2.54, 0.18);
      k.box(slate, 0, 11.34, 12.07, 24.55, 2.85, 0.18);
      for (let i = -5; i <= 5; i++) block(k, tile, i * 2.18, 5.22, 12.26, 0.26, 10.87, 0.63);
      for (let i = -8; i <= 8; i++) {
        k.box(sandstone, i * 1.39, 16.1, 11.32, 0.27, 31.32, 0.23);
        k.box(dark, i * 1.39, 38.6, 11.43, 0.95, 6.6, 0.15);
      }
      for (let j = 0; j < 6; j++) k.box(marble, 0, 17 + j * 3.63, 11.44, 24.4, 0.17, 0.18);
    });
    k.at(0, 0, 0, (s * Math.PI) / 2, () => {
      for (let i = 0; i < 7; i++) {
        const y = 8.4 + i * 4.72,
          z = i < 2 ? 12.57 : 12.29;
        k.box(slate, 0, y, z, 21.6, 2.51, 0.19);
        for (let j = -5; j <= 5; j++) k.box(sandstone, j * 2.11, y, z + 0.15, 0.26, 2.52, 0.36);
        k.box(tile, 0, y - 0.27, z, 22.83, 0.33, 0.64);
      }
      for (const x of [-9.8, 9.8]) block(k, sandstone, x, 5.5, 12.46, 1, 42, 0.79);
    });
  }
  k.at(0, 0, -12, Math.PI, () => {
    block(k, tile, 0, 4.45, 0.82, 25.6, 0.54, 2.29);
    block(k, sandstone, 0, 5.01, 0.53, 16.4, 1.62, 0.48);
    nameBoard(k, '士美非路市政大廈', 0, 5.18, 0.77, 16, 1.35);
    lobby(k, 8, '士美非路街市');
    for (const s of [-1, 1]) {
      block(k, tile, s * 4.6, -1, 0.23, 0.79, 5.55, 0.72);
      // Produce boxes and striped market blinds behind the grille.
      k.box(dark, s * 8.55, 0.04, 0.064, 6.84, 4.35, 0.18);
      for (let i = -4; i <= 4; i++) {
        const x = s * 8.55 + i * 0.71;
        k.box(i % 2 === 0 ? red : marble, x, 2.72, 0.23, 0.7, 0.65, 0.21);
        for (let j = 0; j < 3; j++) {
          const y = 0.52 + j * 0.48;
          k.box(marble, x, y, 0.33, 0.68, 0.12, 0.45);
          const produce = [red, green, yellow][(j + i + 6) % 3];
          for (let n = -1; n <= 1; n++)
            k.box(produce, x + n * 0.2, y + 0.12, 0.34, 0.177, 0.19 + (n === 0 ? 0.07 : 0), 0.33);
          k.box(tile, x - 0.16, y + 0.07, 0.57, 0.21, 0.14, 0.028);
        }
        k.box(tile, x, 0, 0.28, 0.65, 0.52, 0.44);
        if (i % 2 === 0) {
          k.box(dark, x, 2.31, 0.4, 0.033, 0.47, 0.033);
          k.box(red, x, 2.16, 0.4, 0.32, 0.17, 0.29);
          k.box(light, x, 2.1, 0.4, 0.27, 0.069, 0.24);
        }
        k.box(light, x, 2.65, 0.24, 0.67, 0.065, 0.12);
      }
    }
  });
  k.at(-12.5, 1.93, 1.35, -Math.PI / 2, () => {
    lobby(k, 7.4, '士美非路公共圖書館');
    k.at(6.04, 1.03, 0, 0, () => lobby(k, 4.1, '熟食中心'));
    block(k, tile, 1.55, 5.78, 0.75, 18.9, 0.58, 1.98);
    for (const x of [-6.5, -5, -3.5, -2]) k.box(green, x, 5.34, 0.2, 1.13, 0.36, 0.33);
  });
}

// Twin green-tiled stair cores flank the pale gridded face and projecting
// horizontal sunshades of the community complex.
function complex(k: GeometryBuilder) {
  block(k, tile, 0, -3, 0, 17.9, 16.8, 23.2);
  block(k, fac(hex('#e4dac0'), 0.18, 0.38, 0, 2.54, 3.28, 1.88, 1.9), 0, 13.8, 0, 16.2, 39.36, 20.8);
  for (const s of [-1, 1]) {
    block(k, green, s * 6.77, 0, -10.73, 2.36, 54.5, 2.04);
    k.box(marble, s * 6.77, 7.3, -11.79, 0.28, 45.8, 0.14);
    for (let i = 0; i < 12; i++) {
      k.box(marble, 0, 13.8 + i * 3.28, s * 10.49, 16.7, 0.34, 0.66);
      k.box(marble, s * 8.2, 13.8 + i * 3.28, 0, 0.51, 0.34, 20.85);
    }
    for (let i = 0; i < 3; i++) {
      k.box(slate, s * 9, 3.46 + i * 3.47, 0, 0.2, 2.19, 22.97);
      for (let j = -6; j <= 6; j++) k.box(tile, s * 9.17, 3.45 + i * 3.47, j * 1.78, 0.36, 2.26, 0.18);
    }
  }
  block(k, marble, 0, 53.16, 0, 16.7, 0.34, 21.56);
  block(k, green, 0, 53.5, 0, 8.4, 2, 12.5);
  k.at(0, 0, -11.6, Math.PI, () => {
    lobby(k, 9.5, '堅尼地城郵政局');
    for (const x of [-5.2, 5.2]) block(k, tile, x, -1, 0.06, 0.52, 5.42, 0.8);
    block(k, green, 0, 4.36, 0.74, 11.47, 0.45, 1.98);
    for (let i = 0; i < 7; i++) k.box(slate, (i - 3) * 1.48, 6.92, 0.12, 1.22, 5.85, 0.23);
    nameBoard(k, '堅尼地城社區綜合大樓', 0, 5.1, 0.28, 10.86, 1.36);
    block(k, green, -5.48, 0, 0.69, 0.82, 1.36, 0.64);
    k.box(marble, -5.48, 1.06, 1.027, 0.68, 0.092, 0.04);
  });
}

function fireStation(k: GeometryBuilder) {
  block(k, marble, 0, -1.4, 0, 12.9, 8.3, 10.05);
  block(k, marble, 0, 6.9, 0.45, 12.2, 24.6, 9.03);
  block(k, dark, 0, 31.5, 0.45, 12.53, 1, 9.4);
  for (const s of [-1, 1])
    k.at(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      for (let i = 0; i < 7; i++) {
        const y = 7.32 + i * 3.43;
        k.box(slate, 0, y, 4.55 + s * 0.45, 11.6, 2.11, 0.17);
        for (let j = -3; j <= 3; j++) k.box(dark, j * 1.54, y, 4.68 + s * 0.45, 0.077, 2.12, 0.11);
        k.box(red, 0, y - 0.34, 4.66 + s * 0.45, 12.32, 0.23, 0.32);
      }
    });
  // Three red folding appliance doors facing New Praya.
  k.at(0, 0, -5.04, Math.PI, () => {
    for (const x of [-4, 0, 4]) {
      k.box(dark, x, -0.19, 0.04, 3.84, 4.85, 0.16);
      for (let i = 0; i < 5; i++) {
        const j = x + (i - 2) * 0.72;
        k.box(red, j, -0.19, 0.14, 0.68, 4.51, 0.13);
        k.box(slate, j, 1.01, 0.22, 0.53, 2.54, 0.11);
        k.box(marble, j, 0.64, 0.23, 0.68, 0.092, 0.08);
      }
      k.box(light, x, 4.52, 0.2, 2.9, 0.09, 0.14);
    }
    nameBoard(k, '堅尼地城消防局', 0, 5.06, 0.2, 12.1, 1.36);
    block(k, red, 0, 6.63, 0.44, 13.45, 0.31, 1.16);
  });
  for (let i = 0; i < 7; i++) k.box(slate, -6.18, 7.46 + i * 3.44, 0, 0.22, 1.66, 6);
}

export function civicBuildings(k: GeometryBuilder, plots: Footprint[]) {
  function site(
    surveyId: string,
    u: number,
    v: number,
    w: number,
    d: number,
    h: number,
    y: number,
    build: (k: GeometryBuilder) => void,
  ) {
    const { x, z } = atSmithfield(u, v);
    plots.push({ surveyId, x, z, w, d, h, ry: SMITHFIELD.ry });
    k.at(u, y, v, 0, () => build(k));
  }
  site('3123916107T20050430', 14.75, -25.12, 12.9, 10.05, 32.5, 3.81, fireStation);
  site('3129715897T20050430', 20.85, 106.85, 25, 24, 53.9, 6.68, municipal);
  site('3134215883T20060421', 43.76, 106.62, 17.9, 23.2, 55.5, 6.71, complex);
}

export function streetSigns(k: GeometryBuilder) {
  for (const [name, u, v, angle] of [
    ['吉席街', 9.9, 12, Math.PI],
    ['北街', 58, 11.4, -Math.PI / 2],
    ['士美菲路', 6.49, 57.3, -Math.PI / 2],
    ['石山街', 55.1, 92.42, Math.PI],
    ['科士街', -18, 124.2, Math.PI],
  ] as const) {
    const { x, z } = atSmithfield(u, v);
    const y = Math.max(groundY(x, z), terrainY(x, z));
    k.at(u, y, v, angle, () => {
      block(k, green, 0, -0.44, 0, 0.081, 3.32, 0.081);
      nameBoard(k, name, 0, 2.31, 0.055, 2.34, 0.58);
    });
  }
}
