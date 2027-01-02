/** Kennedy Town, from New Praya up the Smithfield slope to Forbes Street. */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { bench } from '../landscape/belcher-bay-park';
import { groundY, terrainY } from '../layout';
import { atSmithfield, SMITHFIELD } from '../smithfield';
import { paint } from './arch';
import { cadoganElevation, cadoganGarden } from './cadogan';
import { catchickStreetLot, isCatchickStreetSite } from './catchick-street';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { SITES, type Elevation, type Site } from './kennedy-sites';
import { nameBoard } from './name-board';
import { isNorthStreetSite, northStreetLot } from './north-street';
import { bays as shopBays, fixedShop } from './shopfronts';
import { civicBuildings, streetSigns } from './smithfield-civic';

const grey = metal('#899396');
const bronze = metal('#ae8957');
const steel = metal('#344449');
const pane = paint('#25404c', 0.2, 0.42);
const warm = paint('#ffdf9c', 0.5, 0, 1.5);
const pale = paint('#d5d3c9');
const brick = paint('#a35542');

function block(k: GeometryBuilder, style: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(style, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

// Stepped plans, curtain walls and the individual window stacks on each long elevation.
function tower(k: GeometryBuilder, site: Site) {
  const [name, id, top, levels, , , span, depth, , base, kind, wall, tile] = site;
  const glass = kind === 'blade' || kind === 'imperial',
    old = kind === 'walk',
    open = kind === 'balcony';
  const cap = old ? 0.45 : 1.28;
  const floors = Math.max(2, levels - Math.round(base / 3.7));
  const h = top - base - cap,
    pitch = h / floors;
  const w = span * (kind === 'imperial' ? 0.89 : glass ? 0.86 : open ? 0.87 : 0.96);
  const d = depth * (kind === 'imperial' ? 0.52 : open ? 0.8 : glass ? 0.78 : 0.91);
  const bays = Math.max(3, Math.round(w / (glass ? 1.9 : old ? 2.28 : 2.46)));
  const cell = w / bays,
    seed = (Number.parseInt(id, 10) % 997) / 997;
  const face = fac(
    hex(wall),
    seed,
    0.55,
    glass ? 1 : 0,
    cell,
    pitch,
    cell * (glass ? 0.88 : 0.72),
    pitch * (glass ? 0.78 : 0.59),
  );
  const trim = paint(tile),
    slab = paint(wall);
  const offset = kind === 'imperial' ? -3.35 : 0;
  k.at(0, base, offset, 0, () => {
    block(k, face, 0, 0, 0, w, h, d);
    cadoganElevation(k, site, w, d, h, pitch, trim);
    for (const side of [-1, 1])
      k.at(0, 0, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
        if (glass) {
          const ribs = kind === 'imperial' ? 4 : bays;
          for (let j = 0; j <= ribs; j++) {
            const x = (j / ribs - 0.5) * w;
            k.box(trim, x, 0, 0.11, j === 0 || j === ribs ? 0.34 : 0.13, h + cap, 0.36);
          }
          const end = w / 2 - cell * 0.55;
          for (const x of [-end, end]) block(k, face, x, 0, 0.32, cell, h, 0.66);
        }
        if (kind === 'bay' || kind === 'rib') {
          const band = kind === 'rib' ? 0.64 : 0.37;
          for (const x of [-1, 1]) {
            const cx = x * (w - cell * 1.2) * 0.5;
            block(k, face, cx, 0, 0.25, cell * 1.19, h, 0.54);
            k.box(trim, cx + x * (cell * 0.57 - band / 2), 0, 0.55, band, h + 0.29, 0.17);
          }
          if (name.startsWith('五福'))
            for (const s of [-1, 1]) k.box(brick, s * w * 0.15, 0, 0.09, 0.33, h + 0.41, 0.22);
        }
        const ledge = open ? 0.97 : glass ? 0.68 : old ? 0.29 : 0.6;
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          if (glass && kind !== 'imperial' && i % 5 !== 0) continue;
          if (open || kind === 'imperial') {
            const n = kind === 'imperial' ? 4 : 2;
            for (let j = 0; j < n; j++) {
              const x = w * ((j + 0.5) / n - 0.5),
                width = w / n - 0.43;
              k.box(slab, x, y, ledge / 2, width, 0.15, ledge + 0.08, 'n');
              solid(k, x, y, ledge / 2, width, 0.15, ledge + 0.08);
              k.box(pane, x, y + 0.15, ledge, width, 0.76, 0.085, 'nb');
              k.box(grey, x, y + 0.92, ledge, width + 0.03, 0.06, 0.09, 'nb');
            }
          } else {
            k.box(i % 4 === 0 ? trim : slab, 0, y + 0.04, ledge / 2, w, old ? 0.18 : 0.23, ledge + 0.07, 'n');
            if (!glass && i < 13) {
              const x = cell * ((i % 3) - 1) * 0.87;
              k.box(pale, x, y + 0.26, 0.26, 0.84, 0.52, 0.51, 'n');
              k.box(steel, x, y + 0.33, 0.524, 0.68, 0.36, 0.03, 'nb');
            }
          }
        }
        if (old) {
          for (const x of [-w / 2 + 0.18, w / 2 - 0.18]) k.box(grey, x, 0, 0.23, 0.13, h, 0.16);
          if (name === '世安樓') for (const x of [-6.3, 0, 6.3]) k.box(trim, x, 0, 0.19, 0.22, h, 0.39);
        }
      });
    if (open || glass)
      for (const s of [-1, 1]) {
        const pier = s * (w / 2 + 0.14);
        block(k, trim, pier, 0, 0, 0.36, h + cap, d * 0.46);
        for (const z of [-d * 0.22, d * 0.22]) k.box(slab, pier, 0, z, 0.52, h + cap, 0.17);
      }
    block(k, trim, 0, h, 0, w + 0.33, cap, d + 0.43);
    const hut = Math.min(4.2, d * 0.77);
    block(k, slab, 0, h + cap, -d * 0.07, w * 0.4, old ? 1.7 : 2.85, hut);
    if (!old) k.box(steel, 0, h + cap + 0.52, -d * 0.07 + hut / 2, w * 0.32, 1.28, 0.11);
  });
}

// Estates have a stone or tiled lobby between shops. Steel gates and vents
// occupy the service bays of the lower walk-ups.
function entry(k: GeometryBuilder, w: number, sign: string | null, tiles: Style) {
  const width = Math.min(w - 0.6, 4.3);
  k.box(tiles, 0, -0.43, 0.04, w, 4.98, 0.18);
  k.box(pane, 0, -0.23, 0.16, width, 3.71, 0.14);
  for (const dx of [-0.5, -0.22, 0, 0.22, 0.5]) k.box(grey, dx * width, 0, 0.25, 0.075, 3.46, 0.09);
  for (const s of [-1, 1]) {
    k.box(bronze, s * 0.125, 0.94, 0.34, 0.053, 0.66, 0.055);
    if (w > 4.5)
      for (let i = 0; i < 5; i++) k.box(bronze, s * (w / 2 - 0.37), 0.84 + i * 0.177, 0.18, 0.44, 0.121, 0.1);
  }
  k.box(warm, 0, 3.09, 0.33, width - 0.12, 0.063, 0.13);
  if (sign) nameBoard(k, sign, 0, 3.23, 0.23, w - 0.26, 1.1);
  else for (let i = 0; i < 9; i++) k.box(steel, 0, 3.35 + 0.121 * i, 0.14, w - 0.28, 0.066, 0.2);
}
// The residential entrance faces Rock Hill Street. The commercial frontage
// across the podium is at 68 Belcher's Street.
function imperialLobby(k: GeometryBuilder, w: number) {
  const basalt = paint('#332f2e');
  const glass = paint('#39565b', 0.25, 0.38);
  const brass = metal('#dbb986');
  entry(k, 6.8, 'IMPERIAL KENNEDY', basalt);
  const span = w / 2 - 3.4;
  for (const s of [-1, 1]) {
    const x = s * (3.4 + span / 2);
    block(k, basalt, x, -0.38, 0.14, span, 5, 0.35);
    k.box(glass, x, 0.45, 0.32, span - 1.49, 3.5, 0.12);
    for (let j = -3; j <= 3; j++) {
      const dx = x + (j * (span - 1.56)) / 6;
      k.box(brass, dx, 0.41, 0.46, 0.07, 3.61, 0.23);
    }
    for (const dx of [-1, 1]) {
      const pier = x + dx * (span / 2 - 0.36);
      block(k, bronze, pier, -0.56, 0.32, 0.68, 5.02, 0.67);
      k.box(warm, pier, 0.31, 0.67, 0.046, 3.88, 0.049);
    }
    k.box(brass, x, 0.34, 0.41, span - 1.42, 0.11, 0.31);
    k.box(brass, x, 3.97, 0.41, span - 1.42, 0.11, 0.31);
    k.box(brass, s * 2.31, 0.01, 0.29, 0.11, 3.22, 0.19);
    k.box(warm, s * 2.6, 0.04, 0.24, 0.056, 3.1, 0.054);
  }
  block(k, basalt, 0, 4.32, 0.98, 8.87, 0.42, 2.03);
  for (let j = -4; j <= 4; j++) k.box(warm, j * 0.8, 4.28, 1.65, 0.136, 0.071, 0.134);
}
const tenants: Record<string, string[]> = {
  bank: ['交通銀行', '大新銀行', '恒生銀行', '南洋商業銀行 南生大廈', '招商永隆銀行', '富邦銀行', '匯豐銀行理財易中心'],
  convenience: ['FUSION'],
  bakery: ['ERIC KAYSER', 'LE GOUTER'],
  pharmacy: ['西環中西大藥房', '金寶大藥房', '富豐大藥房', 'Mannings'],
  coffee: ['% ARABICA', 'THE COFFTEA SHOP', 'STARBUCKS', 'WAFFLING BEANS', 'CRAFT BREW & CO.', '想甜嚐甜'],
  'cha-chaan-teng': ['佳記餐廳'],
  'fast-food': [
    "McDonald's",
    'SUBWAY',
    'DOUGH BROS.',
    '大家樂',
    '紅興港式懷舊小食',
    'FALAFEL HUT',
    'CANADIAN PIZZA',
    '厚興瑜記',
  ],
  'roast-meat': ['旺旺至尊燒鵝冰室', '太興'],
  restaurant: [
    'OOLAA',
    'PICI',
    "Fish 'n' Chick",
    'TEQUILA ON DAVIS',
    'PICCOLO',
    'BISTRONOMIQUE',
    'HARBOUR RESTAURANT',
    'MAMA MALOUM',
    'BRESOLA',
    'KEFI',
    'WAH FUNG',
    'DENTADA',
    'CHICKEN FACTORY',
    'PIZZERIA ITALIA',
    'MANGZANE',
    '42 DAVIS',
    'COMPTOIR',
    "MISSY HO'S",
    'CHILL AND GRILL',
    'KTM BAR KITCHEN',
    'KTOWN BAR & GRILL',
    '新興食家',
    '維記',
    '農場冰室',
    '嚐囍煲仔小菜',
    '元氣壽司',
    '點點心',
    '豪景茶餐廳',
    '香港仔君豪魚蛋王',
    '泰興泰國菜館',
    'THE SEAFOOD KITCHEN',
    '上海姥姥',
    '祥香茶餐廳',
    '阿元來了',
  ],
};
const continental = new Set([
  'PICI',
  'COMPTOIR',
  'KTM BAR KITCHEN',
  'BISTRONOMIQUE',
  'OOLAA',
  'TEQUILA ON DAVIS',
  '42 DAVIS',
  'PIZZERIA ITALIA',
  'KEFI',
  'MAMA MALOUM',
  'DENTADA',
]);
const shades: Partial<Record<string, string>> = {
  PICI: '#80202c',
  OOLAA: '#32483d',
  'FALAFEL HUT': '#27635c',
  COMPTOIR: '#423e39',
  'TEQUILA ON DAVIS': '#964926',
  BISTRONOMIQUE: '#244147',
  FUSION: '#3d5947',
  新興食家: '#c53825',
  祥香茶餐廳: '#186657',
  阿元來了: '#a83832',
  STARBUCKS: '#195448',
  維記: '#36745b',
  'DOUGH BROS.': '#2a564b',
};
function frontage(k: GeometryBuilder, w: number, [side, road, ...names]: Elevation, tiles: Style, podium: number) {
  const span = w / names.length;
  names.forEach((name, i) =>
    k.at((i + 0.5) * span - w / 2, 0, 0.06, 0, () => {
      // Licence 22157. The bay at 177 Belcher's Street faces north
      // from Sai Wan New Apartments. Keep its opening hours and window display.
      if (name === '輝煌遊戲機中心') {
        const [x, y, z] = k.world(0, 0, 0);
        shopBays.push({ x, y, z, ry: SMITHFIELD.ry + Math.PI, width: span, road, side: -1, at: x, paint: '#875440' });
        return;
      }
      if (name === 'IMPERIAL KENNEDY') {
        imperialLobby(k, span);
        return;
      }
      const category = Object.keys(tenants).find((key) => tenants[key].includes(name ?? ''));
      if (!name || !category) {
        entry(k, span, name, tiles);
        return;
      }
      // Close the return between the glass and the podium at exposed corners.
      k.box(tiles, 0, -0.4, -0.058, span, 4.88, 0.094);
      fixedShop(k, span, {
        name,
        category: continental.has(name) ? 'coffee' : name === 'FUSION' ? 'supermarket' : category,
        road,
        side: side === 'S' || side === 'E' ? 1 : -1,
        brand: name === 'STARBUCKS' ? 'Starbucks' : name,
        variant: [
          '農場冰室',
          '大新銀行',
          'OOLAA',
          'BISTRONOMIQUE',
          'PICI',
          'KTM BAR KITCHEN',
          'PIZZERIA ITALIA',
        ].includes(name)
          ? 1
          : i % 2,
        awning: shades[name],
      });
      if (continental.has(name)) {
        // Narrow metal frames and the high glazed transom of the bistros.
        const frame = paint(name === 'PICI' ? '#8e3634' : (shades[name] ?? '#27443e'));
        for (const s of [-1, 1]) {
          for (const t of [0.16, 0.475]) k.box(frame, s * t * span, 0, 0.21, 0.103, 3.18, 0.12);
          k.box(bronze, s * 0.13, 0.83, 0.24, 0.038, 0.62, 0.06);
        }
        for (const y of [0.29, 2.52, 3.11]) k.box(frame, 0, y, 0.21, span, 0.095, 0.14);
        k.box(frame, 0, 0, 0.18, span, 0.29, 0.16);
      }
      if (name === '新興食家' || name === '嚐囍煲仔小菜' || name === '維記') {
        for (let j = 0; j < 4; j++) {
          const x = span * (0.5 - (j + 0.65) / 9);
          k.box(i % 2 ? brick : pale, x, 2.23, 0.22, span * 0.088, 0.82, 0.038);
          for (let m = 0; m < 5; m++)
            k.box(i % 2 ? pale : brick, x, 2.31 + m * 0.134, 0.25, span * 0.068, 0.047, 0.036);
        }
      }
      if (name === 'STARBUCKS' || name === "McDonald's" || category === 'bank') {
        // the tower above the podium stands further back, where the glass would hang in the air
        const tall = Math.min(2.6, podium - 4.86);
        if (tall > 0.6) {
          k.box(pane, 0, 4.82, 0.065, span - 0.16, tall, 0.19);
          for (let j = -2; j <= 2; j++) k.box(grey, j * span * 0.194, 4.82, 0.18, 0.084, tall + 0.04, 0.12);
        }
      }
    }),
  );
  k.box(tiles, 0, 4.48, 0.51, w, 0.28, 1.18);
  solid(k, 0, -0.34, 0.052, w, 4.82, 0.19);
  solid(k, 0, 4.48, 0.51, w, 0.28, 1.18);
  k.box(warm, 0, 4.44, 0.89, w - 0.33, 0.065, 0.088);
}
function lot(k: GeometryBuilder, plots: Footprint[], site: Site) {
  const [, surveyId, h, , u, v, w, d, ry, podium, kind, wall, tile, ...fronts] = site;
  const { x, z } = atSmithfield(u, v);
  const y = terrainY(x, z) + 0.15;
  plots.push({ x, z, ry: SMITHFIELD.ry + ry, w, d, h, surveyId });
  k.at(u, y, v, ry, () => {
    const tiles = paint(tile);
    const base = { mat: 'concrete', c: hex(wall) };
    const arcade = site[0] === '太生大廈';
    const recess = arcade ? 4.6 : 0;
    block(k, base, -recess / 2, -3.5, 0, w - recess, podium + 3.5, d);
    if (arcade) {
      block(k, base, (w - recess) / 2, 3.33, 0, recess, podium - 3.33, d);
      for (const s of [-1, 1]) block(k, base, (w - recess) / 2, -1, s * (d / 2 - 0.16), recess, 4.36, 0.32);
    }
    const directions = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
    for (const key of ['S', 'N', 'E', 'W'] as const) {
      const across = key === 'S' || key === 'N',
        length = across ? w : d,
        half = (across ? d : w) / 2;
      const face = fronts.find(([s]) => s === key);
      k.at(0, 0, 0, directions[key], () =>
        k.at(0, 0, half, 0, () => {
          for (let low = 4.98; low + 1.68 < podium; low += 3.15) {
            k.box(pane, 0, low, 0.042, length - 0.29, 1.78, 0.15);
            for (let dx = 0.3 - length / 2; dx < length / 2; dx += 1.54) k.box(tiles, dx, low, 0.18, 0.11, 1.78, 0.2);
            k.box(tiles, 0, low - 0.21, 0.1, length, 0.21, 0.26);
          }
          let canopyTop = 0;
          if (arcade && key === 'E') {
            const [px, , pz] = k.world(0, 0, 0.06);
            shopBays.push({
              x: px,
              z: pz,
              ry: SMITHFIELD.ry + ry + Math.PI / 2,
              road: 'SAN',
              side: 1,
              at: pz,
              width: length,
              paint: tile,
              y: groundY(px, pz),
            });
          } else if (face) {
            const [px, , pz] = k.world(0, 0, 0.47);
            const floor = groundY(px, pz) - y;
            canopyTop = floor + 4.76;
            k.at(0, floor, 0, 0, () => frontage(k, length, face, tiles, podium - floor));
          } else if (length > 6) {
            const n = Math.ceil(length / 4.8);
            for (let i = 0; i < n; i++) {
              const off = length * ((i + 0.5) / n - 0.5);
              // The side streets climb towards Forbes. Step the service
              // grilles up the podium so their louvres clear the footway.
              const [px, , pz] = k.world(off, 0, 0.3);
              const sill = Math.max(0.28, groundY(px, pz) - y + 0.38);
              const head = Math.min(podium - 0.27, 4.52, sill + 2.91);
              if (head - sill < 0.95) continue;
              k.box(i === 0 ? tiles : pane, off, sill, 0.045, length / n - 0.28, head - sill, 0.11);
              for (let j = 0; j < 6; j++)
                k.box(steel, off, head - 0.74 + j * 0.126, 0.123, length / n - 0.38, 0.054, 0.063);
              k.box(grey, off, sill, 0.118, 0.076, head - 0.71 - sill, 0.042);
            }
          }
          if (kind === 'imperial') {
            const start = Math.max(5, canopyTop);
            for (let i = -length / 2; i < length / 2; i += 1.13)
              k.box(bronze, i, start, 0.31, 0.115, podium - start, 0.65);
            for (const low of [7.38, 10.53, 13.68]) block(k, bronze, 0, low, 0.37, length + 0.34, 0.42, 0.89);
          }
        }),
      );
    }
    tower(k, site);
  });
}
// 71-77 Smithfield. The parking podium turns across the bend. Its upper
// edge is within reach of a minibus at the uphill end. Block D rises from
// the 23.9 m terrace, with 27 floors up to the 96.3 m survey roof.
function smithfieldTerrace(k: GeometryBuilder, plots: Footprint[]) {
  const [x, z, ry] = [-565.42, 180.02, 2.407];
  const limestone = paint('#d8c3aa'),
    ochre = paint('#cf9d42'),
    render = paint('#ede8d9');
  k.at(x, 0, z, ry, () => {
    const [px, , pz] = k.world(0, 0, -8.65);
    plots.push({ x: px, z: pz, ry, w: 16, d: 14.9, h: 82.7, surveyId: '3130815762T20050430' });
    block(k, limestone, 0, 12, -8.65, 16, 11.9, 14.9);
    block(k, limestone, 0, 20.02, -0.6, 14.9, 3.88, 1.2);
    // Ventilated parking deck, stone piers and narrow coping above the entrance.
    for (let i = -2; i <= 0; i++) {
      const dx = i * 2.87;
      k.box(steel, dx, 20.66, 0.026, 2.47, 1.94, 0.09);
      for (let j = 0; j < 8; j++) k.box(grey, dx, 20.71 + j * 0.24, 0.093, 2.46, 0.071, 0.095);
    }
    k.box(render, 0, 23.56, 0.015, 15.18, 0.27, 0.21);
    k.box(bronze, 0, 20.06, 0.018, 14.94, 0.092, 0.052);
    // Set the glazing at the lower end where the incline leaves a full doorway.
    k.box(pane, 4.71, 16.48, -1.162, 4.32, 3.43, 0.16);
    for (let i = -2; i <= 2; i++) k.box(bronze, 4.71 + i * 1.059, 16.47, -1.063, 0.082, 3.44, 0.087);
    for (const s of [-1, 1]) k.box(bronze, 4.71 + s * 0.15, 17.97, -0.988, 0.04, 0.66, 0.062);
    k.box(warm, 4.71, 19.88, -0.72, 4.3, 0.075, 0.093);
    nameBoard(k, '嘉輝花園', 4.34, 20.86, 0.029, 4.88, 1.43);
    for (let i = 0; i < 5; i++) k.box(bronze, -7.58 + 2.28 * i, 16, -1.178, 0.028, 4.01, 0.061);
    const pitch = 72.4 / 27;
    const flats = fac(hex('#eee9dc'), 0.37, 0.57, 0, 2.46, pitch, 1.74, 1.55);
    const stacks = fac(hex('#e2d4b8'), 0.82, 0.51, 0, 2.18, pitch, 1.66, 1.5);
    block(k, flats, 0, 23.9, -7.97, 13.65, 72.4, 10.9);
    for (const s of [-1, 1]) {
      k.at(0, 23.9, -7.97, s > 0 ? 0 : Math.PI, () => {
        block(k, ochre, 0, 0, 5.52, 1.55, 73.1, 0.56);
        for (const side of [-1, 1]) {
          const dx = side * 3.83;
          block(k, stacks, dx, 0, 5.81, 4.36, 72.4, 0.99);
          for (let i = 0; i < 27; i++) {
            const y = i * pitch;
            k.box(render, dx, y, 6.3, 4.43, 0.21, 0.23);
            k.box(ochre, dx - side * 2.12, y, 6.292, 0.165, pitch, 0.19);
            if (i % 3 !== 1) {
              k.box(pale, dx + side * 1.12, y + 0.22, 6.49, 0.81, 0.42, 0.41, 'n');
              k.box(steel, dx + side * 1.12, y + 0.27, 6.704, 0.69, 0.31, 0.024);
            }
          }
        }
      });
      k.box(render, s * 6.8, 23.9, -7.97, 0.32, 73.04, 1.2);
    }
    block(k, limestone, 0, 96.3, -7.97, 5.39, 2.83, 4.4);
  });
}

export function kennedyTown(k: GeometryBuilder, plots: Footprint[]) {
  k.at(SMITHFIELD.x, 0, SMITHFIELD.z, SMITHFIELD.ry, () => {
    for (const site of SITES) {
      if (isCatchickStreetSite(site[0])) catchickStreetLot(k, plots, site);
      else if (isNorthStreetSite(site[0])) northStreetLot(k, plots, site);
      else lot(k, plots, site);
    }
    // OSM 312192551. Keep the east end open to the North Street footway.
    k.at(42.8, 4.86, 30.36, 0, () => {
      for (const s of [-1, 1]) {
        for (const x of [-4.8, 3]) {
          block(k, paint('#bc9078'), x, -0.27, s * 2.52, 2.33, 0.67, 1.28);
          block(k, paint('#49663b'), x, 0.4, s * 2.52, 2.12, 0.08, 1.1);
        }
        k.at(-0.91, 0, s * 2.42, s > 0 ? Math.PI : 0, () => bench(k));
        for (const x of [-5.87, 4.15]) {
          block(k, grey, x, -0.28, s * 2.45, 0.13, 2.82, 0.13);
          k.box(warm, x, 2.54, s * 2.45, 0.34, 0.35, 0.34);
          k.box(steel, x, 2.89, s * 2.45, 0.46, 0.09, 0.46);
        }
      }
      block(k, steel, -5.91, -0.24, 0, 0.18, 1.23, 3.8);
      k.at(5.09, 0, -2.19, Math.PI / 2, () => {
        for (const x of [-0.8, 0.8]) k.box(steel, x, -0.28, 0, 0.06, 1.4, 0.06);
        nameBoard(k, '公眾休憩用地', 0, 0.54, 0, 1.92, 0.71);
      });
    });
    cadoganGarden(k);
    civicBuildings(k, plots);
    streetSigns(k);
  });
  smithfieldTerrace(k, plots);
}
