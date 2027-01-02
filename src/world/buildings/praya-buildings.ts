/** Two blocks between Sands and Sai Cheung. Heights are relative to the Lands Department base.
 * Narrower bays keep the addresses in order on the game's shorter tram alignment. */
import { hex, type GeometryBuilder } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { groundY, KERB } from '../layout';
import { PRAYA } from '../praya';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal, roofHut } from './facade';
import { hoiTao } from './hoi-tao';
import { nameBoard } from './name-board';
import { blockBEntrance, pearlCourt, pearlPodium } from './pearl-court';
import { belcherCourt, lungCheungPodium, saiCheungSigns } from './sai-cheung-street';
import { fixedShop, type FixedShop } from './shopfronts';

interface Tower {
  id: string;
  height: number;
  floors: number;
  paint: string;
  trim: string;
}
interface Lot extends Tower {
  name: string;
  west: number;
  east: number;
  podium: number;
  back?: number;
  shops?: FixedShop[];
  rear?: Tower;
}
const lots: Lot[] = [
  {
    west: -74,
    east: -65,
    name: '順安大廈',
    id: '3141716092T20050430',
    height: 72.7,
    floors: 25,
    podium: 6.4,
    paint: '#e0dbc6',
    trim: '#8f6952',
    rear: { id: '3143916066T20050430', height: 48.6, floors: 11, paint: '#ccb5a2', trim: '#997264' },
  },
  {
    west: -65,
    east: -56,
    name: '海傍大廈',
    id: '3144916081T20050621',
    height: 75.5,
    floors: 23,
    podium: 6.4,
    paint: '#c0c9bd',
    trim: '#42696c',
  },
  {
    west: -56,
    east: -44,
    name: '翡翠閣',
    shops: [{ name: '翡翠商場', category: 'clothes' }],
    id: '3143716118T20050430',
    height: 78.1,
    floors: 25,
    podium: 7,
    paint: '#dbdbcc',
    trim: '#699a8d',
  },
  {
    west: -44,
    east: -34,
    name: '南海商場',
    id: '3146516120T20050621',
    height: 87.9,
    floors: 29,
    podium: 6,
    paint: '#edd6bb',
    trim: '#b0735e',
    shops: [{ name: 'KUMON', category: 'stationer', awning: '#23564d' }],
  },
  {
    west: -34,
    east: -14,
    name: '堅城中心',
    back: 42,
    id: '3150216153T20050430',
    height: 110.9,
    floors: 34,
    podium: 14.8,
    paint: '#dfc6b2',
    trim: '#895b54',
    shops: [{ name: '百佳超級市場', category: 'supermarket', brand: 'PARKnSHOP' }],
    rear: { id: '3150416112T20050430', height: 90.8, floors: 18, paint: '#b5c7c6', trim: '#50696a' },
  },
  {
    west: -14,
    east: -3.55,
    name: '太康大廈',
    back: 45.25,
    id: '3151216174T20050430',
    height: 67.6,
    floors: 23,
    podium: 5.6,
    paint: '#cfd9d2',
    trim: '#698f88',
    rear: { id: '3153216151T20050430', height: 38.5, floors: 12, paint: '#eedacd', trim: '#d3908c' },
  },
  {
    west: 9.55,
    east: 24,
    name: '珍珠閣',
    back: 43.6,
    id: '3153716191T20050430',
    height: 68.9,
    floors: 23,
    podium: 5.1,
    paint: '#d9dcd6',
    trim: '#809397',
    shops: [{ name: '文偉電單車中心', category: 'garage' }],
    rear: { id: '3155716171T20050430', height: 68.9, floors: 23, paint: '#d9dcd6', trim: '#809397' },
  },
  {
    west: 27,
    east: 41,
    name: '明珠閣',
    id: '3155716215T20050430',
    height: 74.2,
    floors: 26,
    podium: 5.5,
    paint: '#e6dfc4',
    trim: '#9f614b',
    shops: [
      { name: 'LIFESTYLE', category: 'garage' },
      { name: 'CHAMPION', category: 'garage', variant: 1 },
    ],
  },
  {
    west: 41,
    east: 49,
    name: '城暉大廈',
    id: '3157516223T20050430',
    height: 78.2,
    floors: 25,
    podium: 7,
    paint: '#c4d0cf',
    trim: '#497278',
  },
  {
    west: 49,
    east: 58,
    name: '龍翔花園',
    id: '3159116234T20050430',
    height: 116.8,
    floors: 33,
    podium: 18.3,
    paint: '#d7d6c7',
    trim: '#366768',
  },
];

// Across from the pool the tram turns away from Belcher's Street. The shopfronts follow the curve.
const bend: Lot[] = [
  {
    west: -16,
    east: -3,
    name: '寶翠閣',
    id: '3162516253T20050430',
    height: 75.5,
    floors: 24,
    podium: 6.4,
    paint: '#d3d2c2',
    trim: '#637b79',
    rear: { id: '3163416244T20050430', height: 75.5, floors: 24, paint: '#d3d2c2', trim: '#637b79' },
  },
  {
    west: -3,
    east: 9.2,
    name: '南雄大廈',
    id: '3162416285T20050430',
    height: 75.4,
    floors: 24,
    podium: 10.4,
    paint: '#efd9be',
    trim: '#9e5f50',
  },
];
const steel = metal('#536165');
const glass = paint('#335867', 0.26, 0.36);
const concrete = paint('#e4dfd1');

export function apartments(k: GeometryBuilder, t: Tower, y: number, w: number, d: number) {
  const h = t.height - y;
  const fh = h / t.floors;
  const bays = Math.max(3, Math.round(w / 2.55));
  const cell = w / bays;
  const trim = paint(t.trim);
  const seed = (Number.parseInt(t.id, 10) % 997) / 997;
  const wall = fac(hex(t.paint), seed, 0.58, 0, cell, fh, cell * 0.71, fh * 0.54);
  k.box(wall, 0, y, 0, w, h, d, 'tb');
  solid(k, 0, y, 0, w, h, d);
  // Projecting window stacks with tiled spandrels and boxed-in A/C ledges.
  for (const side of [-1, 1]) {
    k.at(0, y, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
      for (const i of [0, bays - 1]) {
        const x = (i + 0.5) * cell - w / 2;
        k.box(wall, x, 0, 0.26, cell, h, 0.52, 'n');
        solid(k, x, 0, 0.26, cell, h, 0.52);
        k.box(trim, x + Math.sign(x) * (cell / 2 - 0.105), 0, 0.55, 0.21, h, 0.16, 'nb');
        for (let j = 0; j < t.floors; j++) {
          k.box(trim, x, fh * j + 0.04, 0.55, cell - 0.2, 0.23, 0.19, 'nb');
          if (j < 9 && (j + i) % 3 !== 1) {
            k.box(concrete, x, fh * j + 0.28, 0.69, 0.84, 0.43, 0.34, 'n');
            k.box(steel, x, fh * j + 0.35, 0.87, 0.68, 0.28, 0.02, 'tbnew');
          }
        }
      }
    });
  }
  k.box(trim, 0, t.height, 0, w + 0.4, 0.52, d + 1.22);
  solid(k, 0, t.height, 0, w + 0.4, 0.52, d + 1.22);
  k.box(roofHut, 0, t.height + 0.52, 0, w * 0.49, 2.9, d * 0.47, 'b');
  solid(k, 0, t.height + 0.52, 0, w * 0.49, 2.9, d * 0.47);
}

/** The lower entrances of Belcher Court and Nam Hung Mansion face the old fire station.
 * Keep the shop on the side lane separate from the Belcher's Street entrances. */
function belcherFront(k: GeometryBuilder, lot: Lot, w: number, d: number) {
  const nam = lot.name === '南雄大廈';
  const trim = paint(lot.trim);
  const brass = metal('#bc9a67');
  const amber = paint('#f2cc89', 0.55, 0, 0.51);
  const roll = metal('#767b76');
  k.at(0, nam ? 0.21 : 0.36, -d / 2 - 0.06, Math.PI, () => {
    const width = (w - 0.25) / 3;
    for (let i = -1; i <= 1; i++) {
      const x = i * width;
      if (!nam && i === 0) {
        k.at(x, 0, 0.05, 0, () =>
          fixedShop(k, width, { name: 'TAI YUEN', category: 'electronics', road: 'BEL', side: 1 }),
        );
        continue;
      }
      if ((nam && i === -1) || (!nam && i === 1)) {
        k.box(roll, x, -0.27, 0.015, width - 0.1, 3.67, 0.14);
        for (let j = 0; j < 20; j++) k.box(steel, x, j * 0.16, 0.109, width - 0.17, 0.05, 0.05, 'n');
        k.box(steel, x, 3.3, 0.18, width, 0.92, 0.39);
        continue;
      }
      k.box(glass, x, -0.27, 0.05, width - 0.11, 3.5, 0.15);
      for (const dx of [-0.47, -0.24, 0, 0.24, 0.47]) k.box(steel, x + dx * width, 0, 0.14, 0.06, 3.26, 0.07);
      for (const y of [0.42, 2.57]) k.box(i === 0 ? brass : trim, x, y, 0.17, width - 0.13, 0.14, 0.14);
      for (const side of [-1, 1]) k.box(brass, x + side * 0.135, 0.81, 0.21, 0.057, 0.95, 0.08);
      if (i === 0) nameBoard(k, lot.name, 0, 3.18, 0.22, width - 0.06, 1);
      else {
        k.box(trim, x, 3.19, 0.13, width, 1.04, 0.29);
        for (let j = -5; j <= 5; j++) k.box(steel, x + j * 0.31, 3.26, 0.32, 0.093, 0.91, 0.08);
        k.box(amber, x, 2.77, 0.15, width - 0.19, 0.35, 0.08);
      }
    }
    solid(k, 0, -0.32, 0.04, w - 0.14, 3.56, 0.24);
    k.box(trim, 0, 4.48, 0.38, w, 0.35, 0.95);
    solid(k, 0, 4.48, 0.38, w, 0.35, 0.95);
    k.box(amber, 0, 4.41, 0.64, w - 0.48, 0.09, 0.12);
    if (nam) {
      k.box(glass, 0, 5.12, 0.011, w - 0.61, 3.75, 0.18);
      for (let j = -6; j <= 6; j++) k.box(steel, j * 0.92, 5.12, 0.13, 0.11, 3.76, 0.19);
      for (const y of [5.02, 7.46, 8.89]) k.box(trim, 0, y, 0.08, w, 0.23, 0.41);
    } else {
      for (let j = -16; j <= 16; j++) k.box(steel, j * 0.37, 4.68, 0.12, 0.087, 1.24, 0.34);
    }
  });
  if (nam)
    k.at(-w / 2 - 0.06, 0.17, -3, -Math.PI / 2, () => {
      k.box(steel, 0, -0.2, 0, 5.22, 4.11, 0.19);
      solid(k, 0, -0.2, 0, 5.22, 4.11, 0.19);
      k.box(glass, 0, 0, 0.12, 2.52, 2.9, 0.16);
      for (const x of [-1.22, 0, 1.22]) k.box(brass, x, 0, 0.24, 0.07, 2.91, 0.09);
      nameBoard(k, 'TRYBE', 0, 3, 0.12, 3.23, 0.82);
    });
}

function frontage(k: GeometryBuilder, lot: Lot, w: number, d: number) {
  const { podium: h, name, shops = [] } = lot;
  const facesBelcher = name === '南雄大廈' || name === '寶翠閣';
  const trim = paint(lot.trim);
  const stone = { mat: 'concrete', c: hex(lot.paint) };
  if (name === '珍珠閣') pearlPodium(k, stone, w, d, h);
  else if (name === '龍翔花園') k.at(-w / 2, 0, 0, -Math.PI / 2, () => lungCheungPodium(k, stone, d, w, h));
  else {
    k.box(stone, 0, -1.6, 0, w, h + 1.6, d, 'b');
    solid(k, 0, -1.6, 0, w, h + 1.6, d);
  }
  // Continuous shop canopy, with strip lighting below and recessed upper floor ribbons.
  k.box(trim, 0, 4.48, d / 2 + 0.6, w, 0.32, 1.4);
  solid(k, 0, 4.48, d / 2 + 0.6, w, 0.32, 1.4);
  k.box(paint('#ffeed0', 0.5, 0, 1.4), 0, 4.44, d / 2 + 0.98, w - 0.5, 0.04, 0.12);
  for (let y = 5.1; y < h - 2.5; y += 3.15) {
    k.box(glass, 0, y, d / 2 + 0.04, w - 0.65, 2.25, 0.1, 'n');
    for (let x = 0.42 - w / 2; x < w / 2; x += 1.35) k.box(steel, x, y, d / 2 + 0.12, 0.08, 2.25, 0.1, 'n');
    k.box(trim, 0, y - 0.25, d / 2 + 0.14, w, 0.26, 0.38, 'n');
  }
  const n = name === '堅城中心' ? 2 : Math.max(shops.length + 1, Math.round(w / 5));
  const span = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * span - w / 2;
    k.at(x, 0, d / 2 + 0.04, 0, () => {
      const shop = shops[i];
      if (name === '龍翔花園' && i === 0) {
        k.box(glass, 0, -0.24, 0.055, span - 0.08, 3.52, 0.16);
        for (let j = -4; j <= 4; j++) {
          k.box(steel, j * 0.464, -0.16, 0.17, 0.063, 3.32, 0.12);
          k.box(paint(['#39a6ac', '#eaac40', '#d15744'][(j + 4) % 3]), j * 0.464, -0.14, 0.18, 0.408, 1.16, 0.11);
        }
        solid(k, 0, -0.25, 0.06, span, 3.54, 0.24);
        nameBoard(k, '仁濟醫院方江輝幼稚園', 0, 3.21, 0.12, span - 0.1, 1.13);
      } else if (shop) {
        fixedShop(k, span, shop);
      } else if (i === n - 1) {
        solid(k, 0, 0, 0, span - 0.45, 3.3, 0.12);
        k.box(glass, 0, 0, 0, span - 0.45, 3.3, 0.12, 'n');
        for (const a of [-1, 0, 1]) k.box(steel, a * (span / 2 - 0.21), 0, 0.08, 0.095, 3.25, 0.16, 'n');
        for (const a of [-1, 1]) k.box(concrete, a * 0.19, 0.83, 0.17, 0.042, 0.66, 0.06);
        if (!facesBelcher && h <= 9 && name !== '太康大廈' && name !== '珍珠閣')
          nameBoard(k, name, 0, 3.28, 0, span - 0.35, 1.07);
      } else if (i % 2 === 0 && n > 2) {
        k.box(glass, 0, 0, 0, span - 0.24, 4.24, 0.1, 'n');
        for (let j = -1; j <= 1; j++) k.box(steel, (j * span) / 3, 0, 0.06, 0.085, 4.3, 0.14);
        for (const y of [0.59, 3.19]) k.box(trim, 0, y, 0.09, span, 0.19, 0.17);
      } else {
        k.box(steel, 0, -0.2, 0, span - 0.31, 4.3, 0.12, 'n');
        for (let j = 0; j < 19; j++) k.box(metal('#919890'), 0, 0.19 * j + 0.1, 0.075, span - 0.5, 0.12, 0.04, 'n');
      }
    });
  }
  if (facesBelcher) belcherFront(k, lot, w, d);
  else if (h > 9) nameBoard(k, name, 0, 8.38, d / 2 + 0.21, Math.min(w - 1, 9.4), 1.88);
  if (name === '明珠閣')
    k.at(w / 2 + 0.05, 0.22, 0, Math.PI / 2, () =>
      fixedShop(k, d * 0.59, { name: 'WHEAT AND WOOD', category: 'coffee', awning: '#d9bc8a', road: 'BEL', side: -1 }),
    );
}

/** The long elevations face each other across Holland Street. Shops step up with the pavement. */
function hollandFront(k: GeometryBuilder, lot: Lot, front: number, rear: number) {
  const west = lot.name === '太康大廈';
  const side = west ? 1 : -1;
  const face = west ? lot.east - 0.06 : lot.west + 0.06;
  const mid = (front + rear) / 2;
  const span = (rear - front) / 2;
  const red = paint('#a33025'),
    tile = paint('#e8d8bd');
  for (const [j, t] of (west ? [lot, lot.rear] : []).entries()) {
    if (!t) continue;
    const kin = j === 1;
    const trim = paint(t.trim);
    const depth = front + (j + 0.5) * span;
    k.at(face, 0, depth, (side * Math.PI) / 2, () => {
      // Projecting window ribbons, air-conditioners and rainwater stacks.
      const w = span - 2.5,
        n = kin ? 6 : 5,
        step = w / n,
        storey = (t.height - lot.podium) / t.floors;
      k.box(
        fac(hex(t.paint), 0.24, 0.7, 0, step, storey, step * 0.81, storey * 0.54),
        0,
        lot.podium,
        -0.23,
        w,
        t.height - lot.podium,
        0.72,
        'nb',
      );
      solid(k, 0, lot.podium, -0.23, w, t.height - lot.podium, 0.72);
      for (const s of [-1, 1]) k.box(steel, s * (w / 2 - 0.13), lot.podium, 0.18, 0.1, t.height - lot.podium, 0.11);
      for (let f = 0; f < t.floors; f++) {
        const y = lot.podium + f * storey;
        k.box(trim, 0, y, 0.22, w, kin ? 0.52 : 0.24, 0.25, 'nb');
        for (let i = 0; i < n; i++) {
          if ((i + f) % 3 !== 0 || f > 12) continue;
          const x = (i - (n - 1) / 2) * step;
          k.box(tile, x, y + 0.47, 0.38, 0.9, 0.5, 0.5, 'n');
          k.box(steel, x, y + 0.53, 0.64, 0.69, 0.33, 0.03, 'n');
          if (kin) {
            k.box(steel, x, y + 1.98, 0.67, 1.85, 0.045, 0.045);
            for (const s of [-1, 1]) k.box(steel, x + 0.88 * s, y + 1.98, 0.39, 0.045, 0.045, 0.59);
          }
        }
      }
    });
  }
  const bays: (FixedShop | string | null)[] = west
    ? [
        null,
        '太康大廈',
        { name: '串燒堂', category: 'roast-meat', awning: '#8c3032' },
        '建益大樓',
        null,
        { name: 'CHICKEES', category: 'fast-food', awning: '#efa82d' },
      ]
    : [
        '珍珠閣',
        null,
        null,
        { name: "ALVY'S", category: 'coffee' },
        '珍珠閣 B座',
        { name: '十二味', category: 'restaurant', awning: '#873931' },
      ];
  const width = (rear - front - 0.5) / bays.length;
  k.at(face, 0, mid, (side * Math.PI) / 2, () => {
    k.box(paint(lot.trim), 0, 4.97, 0.54, rear - front, 0.26, 1.22);
    solid(k, 0, 4.97, 0.54, rear - front, 0.26, 1.22);
  });
  for (const [i, shop] of bays.entries()) {
    const v = front + 0.25 + (i + 0.5) * width;
    k.at(face + side * 0.055, v / 90, v, (side * Math.PI) / 2, () => {
      if (shop === '珍珠閣 B座') {
        blockBEntrance(k, width);
        return;
      }
      // The glazed doors and shutter slats stand proud of the podium wall.
      solid(k, 0, -0.18, 0.025, width, 3.49, 0.17);
      if (shop && typeof shop !== 'string') {
        fixedShop(k, width, { ...shop, road: 'HOL', side });
        if (shop.name === "ALVY'S") {
          for (const s of [-1, 1]) {
            k.box(red, s * (width / 2 - 0.19), -0.09, 0.16, 0.36, 3.42, 0.36);
            solid(k, s * (width / 2 - 0.19), -0.09, 0.16, 0.36, 3.42, 0.36);
            k.box(red, s * width * 0.18, 0, 0.1, 0.09, 3.24, 0.13);
          }
          k.box(red, 0, 0, 0.16, width, 0.53, 0.32);
          solid(k, 0, 0, 0.16, width, 0.53, 0.32);
          k.box(red, 0, 2.64, 0.12, width, 0.12, 0.22);
        }
        return;
      }
      if (shop) nameBoard(k, shop, 0, 3.28, 0.1, width - 0.18, 1.05);
      if (!shop && i % 2 === 0) {
        k.box(steel, 0, -0.25, 0.07, width - 0.26, 4.55, 0.13);
        for (let y = 0; y < 4.2; y += 0.18) k.box(metal('#8e9796'), 0, y, 0.145, width - 0.29, 0.07, 0.035);
      } else {
        k.box(glass, 0, -0.12, 0.06, width - 0.12, 3.41, 0.12);
        for (const x of [-0.46, -0.19, 0, 0.19, 0.46]) k.box(steel, x * width, 0, 0.14, 0.07, 3.3, 0.08);
        for (const s of [-1, 1]) k.box(tile, s * 0.135, 0.84, 0.21, 0.045, 0.62, 0.08);
      }
    });
  }
}

function welfareHall(k: GeometryBuilder, plots: Footprint[]) {
  const [x, , z] = k.world(3, 0, 68.5);
  plots.push({ x, z, w: 8, d: 13, ry: PRAYA.ry, h: 9, surveyId: '3156316132T20050430' });
  k.at(3, 0.6, 68.5, Math.PI, () => {
    const wall = paint('#e0dacc');
    k.box(wall, 0, -1, 0, 8, 10, 13, 'b');
    for (const s of [-1, 1]) {
      k.box(paint('#a56849'), 3.82 * s, -0.4, 6.55, 0.27, 9.37, 0.25);
      for (let j = 0; j < 4; j++) k.box(steel, 2.35 * s, 4.64 + j * 0.67, 6.61, 2.53, 0.045, 0.06);
    }
    for (let i = -6; i <= 6; i++) k.box(wall, i * 0.56, 4.49, 6.66, 0.095, 3.15, 0.16);
    solid(k, 0, -1, 0, 8, 10, 13);

    k.box(glass, 0, 4.5, 6.53, 7.4, 3.09, 0.1);
    for (let i = -4; i <= 4; i++) k.box(steel, 0.88 * i, 4.5, 6.62, 0.08, 3.12, 0.12);
    k.box(wall, 0, 7.6, 6.88, 8, 0.21, 0.81);
    solid(k, 0, 7.6, 6.88, 8, 0.21, 0.81);
    // The red roller door, fluted awning and red lettering on white face Holland Street.
    k.box(paint('#a12b23'), 0, -0.25, 6.56, 7.04, 3.54, 0.21);
    solid(k, 0, -0.25, 6.56, 7.04, 3.54, 0.21);
    for (let j = 0; j < 22; j++) k.box(paint('#78201f'), 0, j * 0.14, 6.69, 7.03, 0.025, 0.046);
    k.box(steel, 0, 3.11, 6.98, 7.84, 0.23, 1.18);
    solid(k, 0, 3.11, 6.98, 7.84, 0.23, 1.18);
    for (let j = -21; j <= 21; j++) k.box(metal('#c9cebe'), j * 0.18, 3.11, 7.58, 0.07, 0.21, 0.04);
    for (const notice of [-3.17, 2.44, 2.85]) k.box(wall, notice, 1.46, 6.72, 0.29, 0.41, 0.026);
    nameBoard(k, '西環街坊福利會', 0, 3.4, 6.55, 7.44, 1.07);
  });
}

// Landward entrances from 39 Belcher’s Street east to Kin Yick Mansion.
function sandsBlock(k: GeometryBuilder, lot: Lot, w: number, front: number, rear: number) {
  const name = lot.name;
  const trim = paint(lot.trim);
  const cream = paint('#f0e4c9');
  const board: Record<string, string> = {
    順安大廈: '山市樓',
    海傍大廈: '海傍大廈 37A',
    翡翠閣: '清深洗衣專門店',
    南海商場: '南海大廈',
    堅城中心: '堅城商業大廈',
  };
  const u = (lot.west + lot.east) / 2;
  const entrance = (width: number, sign?: string) => {
    k.box(glass, 0, -0.43, 0.05, width - 0.14, 3.88, 0.16);
    for (const j of [-0.48, -0.17, 0.17, 0.48]) k.box(steel, width * j, -0.27, 0.18, 0.086, 3.63, 0.11);
    for (const s of [-1, 1]) k.box(cream, s * 0.24, 0.71, 0.24, 0.064, 0.75, 0.11);
    if (sign) nameBoard(k, sign, 0, 3.24, 0.28, width - 0.32, 1.07);
    else for (let i = 0; i < 6; i++) k.box(trim, 0, 3.35 + i * 0.16, 0.19, width - 0.2, 0.097, 0.24);
  };
  for (const side of [0, 1]) {
    if (side && name !== '順安大廈') continue;
    const a = side ? -Math.PI / 2 : 0;
    const [x, y, z] = k.world(side ? lot.west : u, 0, side ? (rear + front) / 2 : rear);
    const span = side ? rear - front : w;
    k.at(side ? lot.west : u, groundY(x, z) - y, side ? (rear + front) / 2 : rear, a, () => {
      const n = side ? 4 : name === '堅城中心' ? 3 : 2,
        bay = span / n;
      for (let i = 0; i < n; i++)
        k.at(bay * (i + 0.5) - span / 2, 0, 0.13, 0, () => {
          if (side && i === 3)
            fixedShop(k, bay, {
              name: 'OK便利店 山市樓',
              brand: 'Circle K',
              robbable: true,
              category: 'convenience',
              road: 'SAN',
              side: -1,
            });
          else if (name === '翡翠閣' && i === 0)
            fixedShop(k, bay, { name: '清深洗衣專門店', category: 'clothes', road: 'BEL', side: 1, awning: '#356f97' });
          else if (name === '堅城中心' && i === 2)
            fixedShop(k, bay, { name: '言語及聽覺診所', category: 'clinic', road: 'BEL', side: 1 });
          else entrance(bay, !side && i === 0 ? board[name] : undefined);
          if (name === '堅城中心')
            for (let j = 0; j < 3; j++) {
              k.box(glass, 0, 4.86 + j * 3.1, 0.04, bay - 0.1, 2.53, 0.16);
              for (let s = -2; s <= 2; s++) k.box(steel, s * bay * 0.22, 4.83 + j * 3.1, 0.18, 0.1, 2.6, 0.12);
            }
        });
      solid(k, 0, -0.15, 0.16, span, 3.58, 0.36);
      k.box(trim, 0, 4.43, 0.51, span, 0.25, 1.16);
      solid(k, 0, 4.43, 0.51, span, 0.25, 1.16);
      for (let j = 0; j < n; j++)
        k.box(paint('#ffdd98', 0.5, 0, 1.5), bay * (j + 0.5) - span / 2, 4.39, 0.94, bay - 0.6, 0.053, 0.074);
    });
  }
}
function development(k: GeometryBuilder, plots: Footprint[], lot: Lot, front: number, rear: number, ry: number) {
  const u = (lot.east + lot.west) / 2;
  const w = lot.east - lot.west - 0.12;
  const d = rear - front;
  if (lot.west < 0 && lot.name !== '南雄大廈' && lot.name !== '寶翠閣') sandsBlock(k, lot, w, front, rear);
  k.at(u, 0, (front + rear) / 2, Math.PI, () => frontage(k, lot, w, d));
  if (lot.name === '寶翠閣')
    k.at(u - w / 2, 0, (front + rear) / 2, -Math.PI / 2, () => belcherCourt(k, d, lot.height, lot.podium));
  if (lot.name === '太康大廈' || lot.name === '珍珠閣') hollandFront(k, lot, front, rear);
  if (lot.name === '珍珠閣' && lot.rear) {
    pearlCourt(k, plots, ry, lot.id, lot.rear.id);
    return;
  }
  const tower = (t: Tower, v: number, depth: number, shared = false) => {
    const [x, , z] = k.world(u, 0, v);
    plots.push({ x, z, ry, w, d: depth, h: t.height, surveyId: shared ? undefined : t.id });
    k.at(u, 0, v, 0, () => apartments(k, t, lot.podium, w - 0.98, depth - 2));
  };
  // Jade Court A and B share one survey outline.
  if (lot.rear || lot.name === '翡翠閣') {
    tower(lot, front + d / 4, d / 2);
    tower(lot.rear ?? lot, rear - d / 4, d / 2, !lot.rear);
  } else tower(lot, (front + rear) / 2, d);
}

export function prayaBuildings(k: GeometryBuilder, plots: Footprint[]) {
  k.at(PRAYA.x, 4.4 + KERB, PRAYA.z, PRAYA.ry, () => {
    for (const lot of lots) {
      const rear = lot.back ?? (lot.west < 0 ? 39 : 27.52);
      development(k, plots, lot, lot.west < 0 ? 14.45 : 14.95, rear, PRAYA.ry);
    }
    welfareHall(k, plots);
    hoiTao(k, plots);
    saiCheungSigns(k);
    k.at(92, 0, 18, 0.326, () => {
      for (const lot of bend) development(k, plots, lot, -10, 10, PRAYA.ry + 0.326);
    });
  });
}
