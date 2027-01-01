/** Western Market, surviving North Block (1906). The main front faces the
 * trams, with the long arcades on On Tai and Morrison streets. The four
 * striped red-brick towers stand proud of the grey stone window surrounds.
 * See the AMO monument entry and URA site plan in CREDITS.md. */
import { type GeometryBuilder, type Style, type V3, hex } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { terrainY } from '../layout';
import { BRICK, hipRoof, paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { mass } from './western-civic';

const granite = paint('#c6bdac'),
  stone = paint('#e2d5b9'),
  ochre = paint('#c87e47'),
  red = paint('#8b392a'),
  steel = metal('#373836'),
  dark = paint('#261e1e'),
  green = paint('#305046'),
  glass = paint('#4e5e57', 0.27, 0.32),
  glow = paint('#efbc79', 0.49, 0, 0.76);
const width = 17.24,
  depth = 21.15;

// Fanlight, radiating metal bars and alternating cut voussoirs. These
// are real curved apertures drawn over the brick reveal on all four sides.
function arch(k: GeometryBuilder, x: number, y: number, r: number, stem: number, door: boolean, lit: boolean) {
  k.at(x, y, 0.07, 0, () => {
    const pane = door ? dark : lit ? glow : glass;
    const border = door ? 0.39 : 0.19;
    const n = door ? 23 : 15;
    const v = (i: number, d: number, z: number): V3 => [
      Math.cos((Math.PI * i) / n) * d,
      stem + Math.sin((Math.PI * i) / n) * d,
      z,
    ];
    k.box(pane, 0, 0, 0.054, r * 2, stem, 0.11);
    for (let i = 0; i < n; i++) {
      const top = i === (n - 1) / 2;
      const outer = r + border + (top ? 0.084 : 0);
      k.sheet(i % 2 ? granite : stone, v(i, r, 0.16), v(i, outer, 0.16), v(i + 1, outer, 0.16), v(i + 1, r, 0.16));
      k.sheet(pane, [0, stem, 0.104], v(i, r, 0.104), v(i + 1, r, 0.104), [0, stem, 0.104]);
      if (i % 2 === 1) k.sheet(steel, [0, stem, 0.132], v(i - 0.09, r, 0.132), v(i + 0.09, r, 0.132), [0, stem, 0.132]);
    }
    for (const s of [-1, 1]) {
      k.box(granite, s * (r + border / 2), 0, 0.071, border, stem, 0.2);
      k.box(stone, s * (r + border / 2), stem - 0.15, 0.12, border + 0.14, 0.16, 0.28);
      if (!door) {
        k.box(green, s * r * 0.71, 0, 0.136, r * 0.53, stem, 0.072);
        for (let i = 0; i < 9; i++)
          k.box(steel, s * r * 0.71, 0.16 + (i * (stem - 0.2)) / 9, 0.18, r * 0.49, 0.038, 0.044);
      } else {
        k.box(glass, s * r * 0.5, 0, 0.12, r - 0.12, stem - 0.21, 0.084);
        k.box(ochre, s * 0.16, 0.83, 0.21, 0.058, 0.77, 0.066);
        for (let i = 0; i < 4; i++) k.box(steel, s * (r + 0.52), 0.45 + i * 0.63, 0.09, 0.24, 0.56, 0.26);
      }
    }
    for (const s of [-1, 0, 1]) k.box(steel, s * r * 0.42, 0, 0.144, 0.063, stem, 0.048);
    for (const h of [stem * 0.76, stem]) k.box(steel, 0, h, 0.137, r * 2, 0.09, 0.063);
    if (!door) k.box(granite, 0, -0.14, 0.08, r * 2 + 0.63, 0.16, 0.32);
  });
}

function frontage(k: GeometryBuilder, w: number, main: boolean, rear: boolean) {
  const bays = main ? 5 : 6;
  const span = (w - 5.42) / bays;
  for (const [y, h] of [
    [0, 0.48],
    [5.51, 0.21],
    [5.96, 0.29],
    [10.51, 0.24],
    [10.98, 0.38],
  ]) {
    mass(k, granite, 0, y, 0.071, w, h, 0.36);
  }
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * span;
    const portal = main && Math.abs(i - 2) < 2;
    if (!portal) arch(k, x, 0.79, 0.91, 2.59, false, i % 2 === 0);
    arch(k, x, 6.73, 0.85, 2.32, false, i % 3 !== 1);
    if (i === 0) continue;
    for (const y of [6.25, 9.56]) k.box(red, x - span / 2, y, 0.08, 0.34, 0.89, 0.22);
    if (!portal && i !== 4) mass(k, BRICK, x - span / 2, 0.42, 0.13, 0.35, 4.96, 0.32);
  }
  if (main) {
    arch(k, 0, -0.18, 2.28, 2.79, true, false);
    for (const s of [-1, 1]) {
      arch(k, s * 3.69, 0.86, 0.47, 2.38, false, true);
      mass(k, granite, s * 3.04, 0, 0.14, 0.31, 4.34, 0.38);
      k.box(steel, s * 3.04, 2.13, 0.43, 0.28, 0.81, 0.29);
      k.box(glow, s * 3.04, 2.24, 0.52, 0.24, 0.57, 0.18);
    }
    if (!rear) nameBoard(k, '西港城', 0, 5.27, 0.35, 6.69, 1.18);
    else nameBoard(k, 'WESTERN MARKET', 0, 5.27, 0.35, 6.69, 1.18);
    for (let i = 0; i < 7; i++) mass(k, BRICK, 0, 11.27 + i * 0.32, 0.03, 8.31 - i * 1.07, 0.32, 0.48);
    k.box(stone, 0, 11.66, 0.31, 2.88, 0.64, 0.12);
    if (!rear) nameBoard(k, '1906', 0, 11.69, 0.41, 1.92, 0.57);
  }
}

function corner(k: GeometryBuilder) {
  mass(k, BRICK, 0, -1.25, 0, 3.11, 14.14, 3.11);
  for (let i = 0; i < 14; i++) {
    const y = 0.07 + i * 0.9;
    mass(k, granite, 0, y, 0, 3.18, i === 0 ? 0.58 : 0.23, 3.18);
  }
  for (let i = 0; i < 4; i++)
    k.at(0, 0, 0, (i * Math.PI) / 2, () => {
      k.at(0, 0, 1.58, 0, () => {
        arch(k, 0, 1.05, 0.55, 2.65, false, false);
        arch(k, 0, 6.54, 0.62, 2.65, false, true);
        for (let j = -1; j <= 1; j++) k.box(dark, j * 0.61, 10.53, 0.092, 0.31, 0.99, 0.11);
      });
    });
  mass(k, stone, 0, 12.28, 0, 3.38, 0.24, 3.38);
  mass(k, granite, 0, 12.76, 0, 3.48, 0.35, 3.48);
  hipRoof(k, -1.8, 1.8, -1.8, 1.8, 13.11, 1.34);
  mass(k, steel, 0, 14.38, 0, 0.11, 0.84, 0.11);
}

export function westernMarket(k: GeometryBuilder, plots: Footprint[]) {
  // OSM 26599372. Align the long walls with Morrison and On Tai streets.
  const x = 757.1,
    z = -246.05,
    ry = -0.258;
  plots.push({ x, z, w: width + 0.93, d: depth + 0.93, h: 15.22, ry });
  k.at(x, 3.52, z, ry, () => {
    mass(k, BRICK, 0, -2, 0, width, 13.19, depth);
    for (const s of [-1, 1]) {
      k.at(0, 0, (s * depth) / 2, s === 1 ? 0 : Math.PI, () => frontage(k, width, true, s === -1));
      k.at((s * width) / 2, 0, 0, (s * Math.PI) / 2, () => frontage(k, depth, false, false));
      for (const t of [-1, 1]) k.at(s * (width / 2 - 1.13), 0, t * (depth / 2 - 1.13), 0, () => corner(k));
    }
    hipRoof(k, -width / 2, width / 2, -depth / 2, depth / 2, 11.19, 3.31);
    mass(k, green, 0, 14.02, 0, 2.32, 0.71, 7.45);
    hipRoof(k, -1.4, 1.4, -3.94, 3.94, 14.73, 0.55);
  });
  addLight(x, -236, 11, '#ffbc69', 0.98);
  // The narrow corner of Kai Tak Commercial Building (317-319) and
  // 308 Central Des Voeux on the other side of the tramway.
  office('啟德商業大廈', 800.55, -246, 9.9, 14.5, 72, 21, paint('#b8b2a1'));
  office('308 CENTRAL DES VOEUX', 796, -204.6, 13, 5.88, 103, 26, metal('#547183'));
  function office(name: string, cx: number, cz: number, w: number, d: number, h: number, floors: number, trim: Style) {
    const south = cz < -220;
    plots.push({ x: cx, z: cz, w, d, ry, h });
    k.at(cx, terrainY(cx, cz) + 0.06, cz, ry + (south ? 0 : Math.PI), () => {
      mass(k, trim, 0, -2, 0, w, 7.82, d);
      const step = (h - 5.82) / floors;
      mass(
        k,
        fac(hex(south ? '#c9c1b3' : '#7d979c'), 0.51, 0.61, 1, w / 5, step, w / 5 - 0.12, step * 0.76),
        0,
        5.82,
        0,
        w,
        h - 5.82,
        d,
      );
      for (let j = 0; j <= floors; j++) mass(k, trim, 0, 5.82 + j * step, 0, w + 0.25, south ? 0.52 : 0.21, d + 0.24);
      for (let i = 0; i < 4; i++)
        k.at(0, 0, 0, (i * Math.PI) / 2, () => {
          const span = i % 2 ? d : w,
            edge = i % 2 ? w / 2 : d / 2;
          k.box(glass, 0, -1, edge + 0.04, span - 0.72, 5.32, 0.19);
          for (let j = -2; j <= 2; j++)
            mass(k, trim, (j * (span - 0.52)) / 4, -0.71, edge + 0.1, 0.26, south ? 4.87 : h + 0.84, 0.31);
          mass(k, trim, 0, 4.54, edge + 0.37, span + 0.55, 0.42, 1.08);
          if (i === 0) nameBoard(k, name, 0, 3.26, edge + 0.38, span - 0.42, 1.04);
        });
      mass(k, trim, 0, h, 0, w * 0.6, 2.71, d * 0.62);
    });
  }
}
