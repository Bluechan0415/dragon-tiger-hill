/** Kennedy Town Station. The three above-ground pavilions share Farrells'
 * glass walls and oversailing metal roofs. The transfer is at the stair head. */
import type { GeometryBuilder, Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { solid } from '../colliders';
import { terrainY } from '../layout';
import { atSmithfield, type KET_EXITS, SMITHFIELD } from '../smithfield';
import { paint } from './arch';
import type { Footprint } from './city';
import { metal } from './facade';
import { nameBoard } from './name-board';
import { roundel } from './sai-ying-pun';

const silver = metal('#b6bfbd');
const mullion = metal('#53686b');
const ceiling = paint('#dfded4');
const navy = paint('#15212b');
const light = paint('#fff5d9', 0.4, 0, 1.7);
const stone: Style = { mat: 'concrete' };
const pane: Style = { mat: 'glass', c: [0.29, 0.55, 0.57], a: [0.37, 0, 0, 0] };
const jade = paint('#32645c');
const brass = paint('#efb337');

function block(k: GeometryBuilder, style: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(style, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

// Glass curtain wall with frit bands and stainless steel framing.
function glazing(k: GeometryBuilder, w: number, h: number) {
  k.box(pane, 0, 0, 0, w, h, 0.065);
  const n = Math.ceil(w / 1.5);
  for (let i = 0; i <= n; i++) k.box(mullion, w * (i / n - 0.5), 0, 0, 0.085, h, 0.14);
  for (const y of [0.94, 1.09, 2.72, 4.06]) if (y < h) k.box(silver, 0, y, 0, w, 0.065, 0.13);
  solid(k, 0, 0, 0, w, h, 0.12);
}

function roof(k: GeometryBuilder, w: number, d: number, y: number) {
  block(k, ceiling, 0, y, 0, w, 0.38, d);
  for (const s of [-1, 1]) {
    k.box(silver, 0, y + 0.16, (s * d) / 2, w + 0.09, 0.42, 0.1);
    k.box(silver, (s * w) / 2, y + 0.16, 0, 0.1, 0.42, d);
    k.box(mullion, 0, y + 0.08, (s * d) / 2, w, 0.075, 0.09);
  }
  for (let x = 1 - w / 2; x < w / 2; x += 1.45) {
    k.box(silver, x, y - 0.045, 0, 0.05, 0.05, d);
    k.box(light, x, y - 0.065, d / 2 - 1.05, 0.23, 0.067, 0.23);
  }
}

// Backlit street map and the blue Island line diagram either side of the stairs.
function information(k: GeometryBuilder, width: number, side: number) {
  const ink = paint('#266899');
  k.box(mullion, 0, 0.59, 0, width, 1.93, 0.1);
  k.box(ceiling, 0, 0.68, 0.063, width - 0.19, 1.54, 0.043);
  k.box(light, 0, 2.37, 0.077, width - 0.22, 0.05, 0.045);
  if (side === 1) {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++)
        k.box(
          i === 2 && j === 1 ? jade : silver,
          (i - 2.5) * width * 0.134,
          0.77 + j * 0.36,
          0.092,
          width * 0.111,
          0.29,
          0.033,
        );
    k.box(brass, 0, 1.44, 0.115, width - 0.24, 0.076, 0.025);
    k.box(navy, width * 0.12, 0.76, 0.126, 0.043, 1.34, 0.025);
  } else {
    k.box(ink, 0, 1.42, 0.103, width * 0.79, 0.088, 0.054);
    for (let i = -3; i <= 3; i++) {
      const x = i * width * 0.127;
      k.box(i === 3 ? brass : navy, x, 1.39, 0.145, 0.12, 0.14, 0.03);
      for (let j = 0; j < 3; j++)
        k.box(mullion, x, (i % 2 ? 1.73 : 0.99) + j * 0.073, 0.096, width * 0.087, 0.036, 0.025);
    }
  }
}

function hall(k: GeometryBuilder, exit: keyof typeof KET_EXITS, w: number, d: number) {
  const a = exit === 'A',
    h = a ? 5.75 : 4.9;
  const [streetX, , streetZ] = k.world(0, 0, 1.5);
  addLight(streetX, streetZ, 9, '#d9f5ed', 0.87);
  k.at(0, 0, 0.4 - d / 2, 0, () => roof(k, w + 2.1, d + 3.6, h));
  block(k, stone, 0, -3, -d / 2, w, 3.04, d);
  block(k, navy, 0, 0, -d + 0.2, w, h, 0.4);
  for (let y = 0.48; y < h; y += 0.25) k.box(mullion, 0, y, -d - 0.05, w - 0.35, 0.112, 0.16);
  for (const x of [-w * 0.23, 0, w * 0.23]) k.box(silver, x, 0, -d - 0.1, 0.14, h, 0.2);
  // The gate line sits behind the entrance. A covered recess remains open at pavement level.
  for (const s of [-1, 1]) {
    k.at((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => glazing(k, d, h));
    block(k, silver, s * (w / 2 - 0.24), 0, -0.22, 0.48, h, 0.44);
    k.box(light, s * w * 0.25, h - 0.12, -d / 2, 0.11, 0.11, d - 0.55);
    block(k, paint('#658e8b'), s * (w / 2 - 0.22), 0, -d / 2, 0.33, 3.86, d - 1.5);
  }
  const fascia = a ? 9.1 : 7.6;
  block(k, navy, 0, 3.16, 0.06, fascia, 1.03, 0.28);
  nameBoard(k, '堅尼地城站 ' + exit, -0.37, 3.21, 0.23, fascia - 3.32, 0.9);
  nameBoard(k, '出口 ' + exit, fascia / 2 - 1, 3.21, 0.23, 1.77, 0.9);
  k.at(1.1, 0, -1, 0, () => k.box(brass, 0, 0.045, 0, 0.35, 0.023, 2));
  k.box(brass, 0, 0.045, -1.86, w - 1.25, 0.023, 0.38);
  // Projecting roof sign and a smaller roundel above the doors.
  k.at(-fascia / 2 + 0.64, 3.67, 0.28, 0, () => roundel(k), 0.49);
  for (const s of [-1, 1]) {
    k.box(mullion, s * (fascia / 2 - 0.14), 4.19, 0.07, 0.087, h - 4.19, 0.085);
    k.box(silver, s * (w / 2 - 0.24), 0, 0.06, 0.34, h, 0.19);
    k.box(navy, s * (w / 2 - 0.24), 0, 0.162, 0.17, h, 0.034);
    k.at(0, h + 1.56, 2.06 + s * 0.084, s === 1 ? 0 : Math.PI, () => roundel(k));
  }
  k.box(mullion, 0, h + 0.26, 2.06, 0.17, 1.35, 0.15);
  if (exit !== 'A')
    k.at(0, exit === 'C' ? 0.115 : 0, 0, 0, () => {
      block(k, stone, 0, -0.36, 1.54, w + 0.6, 0.4, 3.08);
      k.box(brass, 1.1, 0.042, 1.54, 0.35, 0.025, 3.08);
      for (const s of [-1, 1]) {
        for (const dx of [2.45, 4.6]) {
          block(k, silver, dx * s, 0.04, 2.83, 0.14, 0.9, 0.14);
          k.box(brass, dx * s, 0.77, 2.83, 0.152, 0.062, 0.152);
        }
      }
    });
  for (let j = 0; j < 4; j++) {
    k.box(silver, 0, h - 0.18, -2.7 - j * 1.32, w - 1, 0.095, 0.12);
    k.box(light, 0, h - 0.22, -2.7 - j * 1.32, 3.5, 0.056, 0.094);
  }
  // Stainless-steel balustrades, moving handrails and the yellow comb plates.
  for (const dx of [-1, 0, 1]) {
    const off = dx * 1.9;
    block(k, metal('#819699'), off, 0.04, -4.15, 0.27, 1.05, 4.31);
    k.box(navy, off, 1.09, -4.14, 0.29, 0.095, 4.35);
    k.box(light, off, 0.22, -1.985, 0.13, 0.64, 0.035);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) k.box(j === 0 ? brass : mullion, s * 0.95, 0.05, -2.16 - j * 0.29, 1.62, 0.024, 0.266);
    block(k, navy, s * 0.95, 0, -6.1, 1.68, 2.05, 0.31);
    const span = w / 2 - 2.12;
    k.at(s * (w / 2 - span / 2), 0, -2.22, 0, () => glazing(k, span, 3.15));
    block(k, jade, s * (w / 2 - span / 2), 0, -2.88, span, 3.2, 0.26);
    k.at(s * (w / 2 - span / 2), 0, -2.13, 0, () => information(k, Math.min(3.1, span * 0.79), s));
  }
  if (exit !== 'C') {
    const side = exit === 'B' ? -1 : 1;
    k.at(side * (w / 2 + 1.98), 0, -d / 2, 0, () => {
      block(k, stone, 0, -3, 0, 3.7, 3.3, 3.7);
      block(k, paint('#407577'), 0, 0, 0, 3.2, h + 2.4, 3.2);
      for (let i = 0; i < 4; i++)
        k.at(0, 0, 0, (i * Math.PI) / 2, () => k.at(0, 0, 1.85, 0, () => glazing(k, 3.7, h + 2.46)));
      block(k, silver, 0, h + 2.46, 0, 4.25, 0.42, 4.25);
      k.box(silver, 0, 0, 1.99, 2.12, 2.64, 0.22);
      k.box(navy, 0, 0.1, 2.11, 0.055, 2.36, 0.04);
      k.box(light, 0, 2.32, 2.11, 0.53, 0.12, 0.04);
    });
  }
}

function interchange(k: GeometryBuilder) {
  // Island at the east end of the Smithfield pavilion, with a continuous rain canopy.
  k.at(32, 12.12, 134, 0, () => {
    const [islandX, , islandZ] = k.world(0, 0, 0);
    addLight(islandX, islandZ, 10, '#fff4d3', 0.78);
    block(k, stone, 0, -0.86, 0, 4.68, 1.04, 17.4);
    for (const s of [-1, 1]) {
      k.box(brass, s * 2.09, 0.18, 0, 0.31, 0.022, 16.92);
      for (let i = -3; i <= 3; i++) {
        const dz = i * 2.36;
        block(k, mullion, s * 1.59, 0.18, dz, 0.08, 1.01, 0.08);
        if (i < 3 && i !== -1 && i !== 2) {
          for (const y of [0.69, 1.17]) k.box(silver, s * 1.59, y, dz + 1.18, 0.091, 0.072, 2.36);
        }
      }
      block(k, silver, s * 0.42, 0.18, -3.95, 0.37, 0.44, 3.6);
      k.box(jade, s * 0.42, 0.62, -3.95, 0.48, 0.076, 3.7);
    }
    k.at(0, 0, 0.5, 0, () => roof(k, 5.4, 16.2, 4.45));
    for (const z of [-6, -1.9, 2.2, 6.3]) block(k, silver, 0, -2, z, 0.26, 6.48, 0.26);
    for (const side of [-1, 1])
      k.at(0, 0, 0, (side * Math.PI) / 2, () => {
        nameBoard(k, side === 1 ? '專線小巴' : '堅尼地城站', 0, 3.43, 0.3, 4.3, 0.88);
        block(k, mullion, 4.18, 0.18, 0.09, 2.62, 2.5, 0.15);
        k.at(4.18, 0, 0.17, 0, () => information(k, 2.62, side));
        for (const x of [-4, 0, 4]) {
          k.box(jade, x, 2.5, 0.3, 2.85, 0.42, 0.1);
          k.box(light, x, 3.08, 0.31, 2.85, 0.07, 0.11);
          for (const s of [-1.2, 1.2]) k.box(mullion, x + s, 2.9, 0.3, 0.05, 1.55, 0.05);
        }
      });
  });
}

// The fenced ball court and goal frames beside the Forbes Street mural.
function court(k: GeometryBuilder) {
  const turf = paint('#398579'),
    line = paint('#eee8cd');
  k.at(-43.5, 10, 138, 0, () => {
    block(k, turf, 0, -1.7, 0, 20, 1.7, 16);
    k.box(line, 0, 0.008, 0, 0.09, 0.015, 14);
    for (const s of [-1, 1]) {
      k.box(line, 0, 0.009, s * 7, 18, 0.014, 0.09);
      k.box(line, s * 9, 0.009, 0, 0.09, 0.014, 14);
      for (const dz of [-2, 2]) block(k, line, s * 9, 0, dz, 0.09, 2.1, 0.09);
      block(k, line, s * 9, 2.1, 0, 0.1, 0.09, 4.12);
      k.at(s * 9.85, 0, 0, (s * Math.PI) / 2, () => {
        for (let i = -8; i <= 8; i += 2) block(k, jade, i, 0, 0, 0.1, 4.1, 0.1);
        for (let i = 1; i <= 20; i++) k.box(jade, 0, i * 0.2, 0, 16, 0.024, 0.023);
        for (let i = -7.8; i < 8; i += 0.2) k.box(jade, i, 0, 0, 0.023, 4, 0.021);
        solid(k, 0, 0, 0, 16, 4, 0.06);
      });
    }
    k.at(0, 0, -8, Math.PI, () => nameBoard(k, '科士街臨時遊樂場', 0, 2.25, 0.09, 5.5, 0.87));
    for (const x of [-2.45, 2.45]) block(k, jade, x, -0.28, -8, 0.095, 3.2, 0.095);
  });
}

export function kennedyStation(k: GeometryBuilder, plots: Footprint[]) {
  k.at(SMITHFIELD.x, 0, SMITHFIELD.z, SMITHFIELD.ry, () => {
    const pavilion = (exit: keyof typeof KET_EXITS, u: number, v: number, w: number, d: number, ry: number) => {
      const { x, z } = atSmithfield(u, v);
      const y = terrainY(x, z);
      k.at(u, y, v, ry, () => {
        const [cx, , cz] = k.world(0, 0, -d / 2);
        plots.push({ x: cx, z: cz, ry: SMITHFIELD.ry + ry, w, d, h: 6 });
        hall(k, exit, w, d);
      });
    };
    pavilion('A', 12.1, 134, 14.8, 11, -Math.PI / 2);
    pavilion('B', 62, 97, 11.2, 8, Math.PI);
    pavilion('C', -26, 129.7, 10, 7.7, Math.PI);
    interchange(k);
    court(k);
  });
}
