/** Bespoke Street-View-accurate buildings and ground-floor shopfronts along North Street. */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { solid, triQuad } from '../colliders';
import { groundY, terrainY } from '../layout';
import { atSmithfield, SMITHFIELD } from '../smithfield';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import type { Site } from './kennedy-sites';
import { nameBoard } from './name-board';
import { fixedShop, type FixedShop } from './shopfronts';

type SideKey = 'S' | 'N' | 'E' | 'W';
type RoadId = NonNullable<FixedShop['road']>;

const NORTH_STREET_SITES = new Set([
  '五福大廈Ａ座',
  '錦興大廈',
  '同發大樓',
  '昌裕大廈',
  '18 CATCHICK STREET',
  '采逸軒',
  '世安樓',
  '福安大廈',
  '恒輝大廈',
  '嘉明大廈',
  '建隆樓',
  '鴻利樓',
  '金寶樓',
]);

export function isNorthStreetSite(name: string): boolean {
  return NORTH_STREET_SITES.has(name);
}

const DIRECTION: Record<SideKey, number> = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const SIDE_SIGN: Record<SideKey, number> = { S: 1, E: 1, N: -1, W: -1 };

const grey = metal('#899396');
const bronze = metal('#ae8957');
const brass = metal('#c6a96e');
const steel = metal('#344449');
const charcoal = metal('#242628');
const matteBlack = paint('#1e2022', 0.72, 0.25);
const blackMarble = paint('#242326', 0.28, 0.08);
const plumStone = paint('#4c3840', 0.42, 0.05);
const redMarble = paint('#7d3d35', 0.35, 0.05);
const greyStoneTile = paint('#74777a', 0.52, 0.04);
const taupeStone = paint('#8f8172', 0.62, 0.02);
const darkGlass = paint('#25404c', 0.18, 0.45);
const greenGlass = paint('#365f5a', 0.2, 0.42);
const pane = paint('#2d4a56', 0.22, 0.38);
const warm = paint('#ffdf9c', 0.45, 0, 1.5);
const gold = paint('#ffd57a', 0.45, 0.1, 1.5);
const pale = paint('#e4e0d4');
const offWhite = paint('#eeeae1');
const brick = paint('#8c4334');
const terracotta = paint('#a5543f');
const mintFrame = paint('#5f9b86', 0.5, 0.08);
const concreteGrey = paint('#585a5c', 0.78, 0.02);
const woodPlank = paint('#7b5238', 0.72, 0.02);
const redLantern = paint('#c82e24', 0.5, 0, 1.1);
const plantGreen = paint('#3c7246', 0.85, 0);
const canopyRed = paint('#be4a32', 0.6, 0.05);
const greenRoof = paint('#2d624d', 0.55, 0.12);
const snackGlowA = paint('#f5c96a', 0.4, 0, 1.15);
const snackGlowB = paint('#e96f55', 0.4, 0, 1.15);
const eaveDark = paint('#35393d', 0.65, 0.15);

interface ShopBay {
  kind: 'shop';
  w: number;
  name: string;
  category: string;
  brand?: string;
  variant?: number;
  awning?: string;
  trim?:
    | 'black'
    | 'wood'
    | 'stone-brass'
    | 'brick-mint'
    | 'concrete'
    | 'claypot'
    | 'produce'
    | 'white-brick'
    | 'striped-red';
  lanterns?: boolean;
  planter?: boolean;
  upperBankWindow?: boolean;
}

interface LobbyBay {
  kind: 'lobby';
  w: number;
  sign: string;
  stone: Style;
  diamondGrille?: boolean;
}

interface GlazeBay {
  kind: 'glaze';
  w: number;
  surround: Style;
  frame?: Style;
  panes?: number;
  redAwning?: boolean;
  upperBand?: Style;
}

type BaySpec = ShopBay | LobbyBay | GlazeBay;

interface TowerStyle {
  wall: string;
  trim: string;
  kind: 'rib' | 'bay' | 'walk' | 'balcony' | 'curtain' | 'composite' | 'split';
  secondaryWall?: string;
  secondaryTrim?: string;
  podiumColor?: string;
  podiumBand?: string;
  ribbonPodium?: boolean;
  greenParapet?: boolean;
  louvers?: boolean;
  billboard?: boolean;
  kindergartenCanopy?: boolean;
  terraceLaundry?: boolean;
  tiledEave?: boolean;
  terraceRailing?: Style;
  acDensity?: number;
  oneFCornerAwning?: string;
}

const TOWER_STYLES: Record<string, TowerStyle> = {
  五福大廈Ａ座: {
    wall: '#e6d8c9',
    trim: '#a5543f',
    kind: 'rib',
    podiumColor: '#ebe5dc',
    podiumBand: '#dfd7cc',
    acDensity: 1,
  },
  錦興大廈: {
    wall: '#e2d0c0',
    trim: '#7d6658',
    kind: 'bay',
    podiumColor: '#eceae4',
    podiumBand: '#8c9298',
    ribbonPodium: true,
    acDensity: 1,
  },
  同發大樓: {
    wall: '#ded1ba',
    trim: '#547375',
    kind: 'walk',
    podiumColor: '#dbd0bd',
    acDensity: 2,
  },
  昌裕大廈: {
    wall: '#d7cfc5',
    trim: '#944e42',
    kind: 'bay',
    podiumColor: '#eceae3',
    greenParapet: true,
    acDensity: 1,
  },
  '18 CATCHICK STREET': {
    wall: '#edede6',
    trim: '#506373',
    kind: 'balcony',
    podiumColor: '#8f8172',
    podiumBand: '#72665b',
  },
  采逸軒: {
    wall: '#d8cabd',
    trim: '#365f5a',
    kind: 'curtain',
    podiumColor: '#6d7275',
    podiumBand: '#8b6948',
    louvers: true,
  },
  世安樓: {
    wall: '#dcc4be',
    trim: '#a4565a',
    kind: 'walk',
    podiumColor: '#d9c6be',
    tiledEave: true,
    terraceRailing: paint('#2f6e55', 0.5, 0.25),
    acDensity: 1,
  },
  福安大廈: {
    wall: '#d8c2bc',
    trim: '#7a3e42',
    kind: 'rib',
    podiumColor: '#d5c0ba',
    acDensity: 2,
  },
  恒輝大廈: {
    wall: '#dfd1c2',
    trim: '#7b4a42',
    kind: 'walk',
    podiumColor: '#dfd1c2',
    billboard: true,
    acDensity: 1,
  },
  嘉明大廈: {
    wall: '#ded2be',
    trim: '#b4563c',
    kind: 'rib',
    podiumColor: '#e8e2d2',
    kindergartenCanopy: true,
    acDensity: 1,
  },
  建隆樓: {
    wall: '#8f9db3',
    trim: '#e0ddd2',
    kind: 'bay',
    podiumColor: '#d6d4cc',
    terraceLaundry: true,
    acDensity: 2,
  },
  鴻利樓: {
    wall: '#d4d5d2',
    trim: '#767a7d',
    secondaryWall: '#e0c2b4',
    secondaryTrim: '#9e5d52',
    kind: 'composite',
    podiumColor: '#d4d2cc',
    acDensity: 1,
  },
  金寶樓: {
    wall: '#8eb2a5',
    trim: '#e3dfd2',
    secondaryWall: '#69473a',
    secondaryTrim: '#e3d6c2',
    kind: 'split',
    podiumColor: '#e0d6c7',
    oneFCornerAwning: '#2f5d8c',
    acDensity: 1,
  },
};

function block(k: GeometryBuilder, style: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(style, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

function slopedAwning(k: GeometryBuilder, w: number, y: number, reach: number, drop: number, color: string) {
  const half = w / 2 - 0.14;
  const cloth: Style = { mat: 'prop', c: hex(color), a: [0.78, 0, 0.02, 0] };
  k.sheet(cloth, [-half, y, reach], [half, y, reach], [half, y + drop, 0.2], [-half, y + drop, 0.2]);
  triQuad(
    k.world(-half, y, reach),
    k.world(half, y, reach),
    k.world(half, y + drop, 0.2),
    k.world(-half, y + drop, 0.2),
  );
  k.box(cloth, 0, y - 0.16, reach - 0.02, half * 2, 0.18, 0.04, 'n');
}

function lobbyBay(k: GeometryBuilder, w: number, sign: string, stone: Style, diamondGrille = false) {
  const inner = Math.min(w - 0.36, 3.6);
  k.box(stone, 0, -0.42, 0.04, w, 4.9, 0.14);
  k.box(pane, 0, -0.2, 0.14, inner, 3.42, 0.1);
  for (const dx of [-0.5, -0.22, 0, 0.22, 0.5]) k.box(grey, dx * inner, 0, 0.22, 0.065, 3.22, 0.07);
  for (const s of [-1, 1]) k.box(bronze, s * 0.11, 0.94, 0.27, 0.045, 0.62, 0.05);
  if (diamondGrille) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        k.box(grey, s * (inner * 0.25), 0.72 + i * 0.58, 0.245, inner * 0.42, 0.035, 0.03);
      }
      k.box(bronze, s * (inner * 0.42), 1.05, 0.26, 0.14, 0.28, 0.03);
    }
  }
  k.box(warm, 0, 3.04, 0.24, inner - 0.14, 0.055, 0.08);
  nameBoard(k, sign, 0, 3.24, 0.17, Math.max(1.6, w - 0.24), 1.06);
}

function glazeBay(k: GeometryBuilder, spec: GlazeBay) {
  const { w, surround, frame = grey, panes = 3, redAwning, upperBand } = spec;
  block(k, surround, 0, -0.4, 0.02, w, 4.88, 0.1);
  block(k, darkGlass, 0, 0.58, 0.09, Math.max(0.8, w - 0.32), 2.75, 0.08);
  const cols = Math.max(1, panes);
  for (let i = 0; i <= cols; i++) {
    const dx = (i / cols - 0.5) * (w - 0.32);
    block(k, frame, dx, 0.56, 0.14, 0.065, 2.8, 0.08);
  }
  k.box(frame, 0, 0.54, 0.14, w - 0.28, 0.08, 0.09);
  k.box(frame, 0, 3.3, 0.14, w - 0.28, 0.09, 0.09);
  if (upperBand) k.box(upperBand, 0, 3.55, 0.14, w - 0.16, 0.72, 0.12);
  if (redAwning) slopedAwning(k, w, 2.88, 1.05, 0.36, '#be4a32');
}

function dressShopTrim(k: GeometryBuilder, w: number, spec: ShopBay) {
  if (spec.trim === 'black') {
    for (const s of [-1, 1]) k.box(matteBlack, s * (w / 2 - 0.1), 0, 0.11, 0.18, 4.42, 0.16);
    k.box(matteBlack, 0, 4.22, 0.16, w, 0.22, 0.2);
  } else if (spec.trim === 'wood') {
    k.box(woodPlank, 0, 3.32, 0.16, w - 0.08, 1.04, 0.18);
    for (const s of [-1, 1]) k.box(woodPlank, s * (w / 2 - 0.12), 0, 0.11, 0.18, 3.3, 0.14);
  } else if (spec.trim === 'stone-brass') {
    for (const s of [-1, 1]) k.box(greyStoneTile, s * (w / 2 - 0.12), 0, 0.12, 0.24, 4.45, 0.18);
    k.box(brass, 0, 3.24, 0.19, w - 0.18, 0.08, 0.14);
    for (const s of [-1, 1]) k.box(brass, s * (w / 2 - 0.26), 0.1, 0.18, 0.06, 3.16, 0.12);
  } else if (spec.trim === 'brick-mint') {
    // 阿元來了: exposed red-brown brick wainscot, mint-green 4-pane frame & 4 glowing upper snack lightboxes.
    for (const s of [-1, 1]) k.box(brick, s * (w / 2 - 0.16), 0, 0.12, 0.3, 3.28, 0.16);
    k.box(brick, 0, 0, 0.12, w - 0.12, 0.92, 0.16);
    k.box(mintFrame, 0, 0.92, 0.16, w - 0.44, 0.07, 0.1);
    k.box(mintFrame, 0, 3.18, 0.16, w - 0.44, 0.07, 0.1);
    for (let i = 0; i <= 4; i++) {
      const mx = (i / 4 - 0.5) * (w - 0.48);
      k.box(mintFrame, mx, 0.92, 0.16, 0.06, 2.3, 0.1);
    }
    const boxW = Math.min(0.95, (w - 0.6) / 4 - 0.1);
    for (let i = 0; i < 4; i++) {
      const bx = ((i + 0.5) / 4 - 0.5) * (w - 0.48);
      k.box(charcoal, bx, 4.92, 0.14, boxW + 0.08, 0.86, 0.14);
      k.box(i % 2 === 0 ? snackGlowA : snackGlowB, bx, 4.98, 0.22, boxW, 0.74, 0.04);
    }
  } else if (spec.trim === 'concrete') {
    for (const s of [-1, 1]) k.box(concreteGrey, s * (w / 2 - 0.14), 0, 0.12, 0.24, 4.44, 0.18);
    k.box(concreteGrey, 0, 3.26, 0.14, w, 0.18, 0.16);
  } else if (spec.trim === 'claypot') {
    for (let j = 0; j < 4; j++) {
      const x = w * (0.5 - (j + 0.62) / 9);
      k.box(j % 2 ? brick : pale, x, 2.18, 0.2, w * 0.082, 0.8, 0.04);
      for (let m = 0; m < 4; m++) k.box(j % 2 ? pale : brick, x, 2.26 + m * 0.15, 0.23, w * 0.062, 0.045, 0.03);
    }
  } else if (spec.trim === 'produce') {
    const sx = -w / 2 + 0.42;
    block(k, paint('#2b5c3b'), sx, 0.06, 0.15, 0.68, 0.72, 0.24);
    block(k, paint('#df9f32'), sx, 0.78, 0.15, 0.62, 0.12, 0.22);
  } else if (spec.trim === 'white-brick') {
    k.box(offWhite, 0, 0, 0.11, w - 0.1, 0.96, 0.14);
    k.box(paint('#254d3b'), 0, 3.24, 0.16, w - 0.08, 0.16, 0.14);
  } else if (spec.trim === 'striped-red') {
    k.box(paint('#b8322c'), w / 2 - 0.1, 0, 0.13, 0.18, 4.44, 0.18);
  }
  if (spec.lanterns) {
    for (const s of [-1, 1]) {
      k.box(charcoal, s * (w * 0.26), 3.74, 0.56, 0.025, 0.72, 0.025);
      k.box(redLantern, s * (w * 0.26), 3.44, 0.56, 0.26, 0.34, 0.26);
      k.box(gold, s * (w * 0.26), 3.41, 0.56, 0.14, 0.05, 0.14);
    }
  }
  if (spec.planter) {
    k.box(brick, -w / 2 + 0.62, 0.04, 0.13, 1.05, 0.54, 0.22);
    k.box(plantGreen, -w / 2 + 0.62, 0.58, 0.13, 0.94, 0.26, 0.2);
  }
  if (spec.upperBankWindow) {
    k.box(pane, 0, 4.86, 0.06, w - 0.24, 2.35, 0.14);
    for (let j = -2; j <= 2; j++) k.box(grey, j * w * 0.18, 4.86, 0.15, 0.075, 2.38, 0.09);
  }
}

function buildFaceBays(
  k: GeometryBuilder,
  length: number,
  road: RoadId,
  side: SideKey,
  baseY: number,
  specs: readonly BaySpec[],
  tiles: Style,
  hasCanopy: boolean,
  canopyColor: Style,
  canopyReach: number,
) {
  let cursor = -length / 2;
  let maxFloor = -Infinity;
  const sideNum = SIDE_SIGN[side];
  for (const spec of specs) {
    const cx = cursor + spec.w / 2;
    cursor += spec.w;
    const [px, , pz] = k.world(cx, 0, 0.47);
    const floor = groundY(px, pz) - baseY;
    maxFloor = Math.max(maxFloor, floor);
    k.at(cx, floor, 0.06, 0, () => {
      if (spec.kind === 'shop') {
        block(k, tiles, 0, -0.4, -0.058, spec.w, 4.88, 0.094);
        fixedShop(k, spec.w, {
          name: spec.name,
          category: spec.category,
          road,
          side: sideNum,
          brand: spec.brand ?? spec.name,
          variant: spec.variant ?? 0,
          awning: spec.awning,
        });
        dressShopTrim(k, spec.w, spec);
      } else if (spec.kind === 'lobby') {
        lobbyBay(k, spec.w, spec.sign, spec.stone, spec.diamondGrille);
      } else {
        glazeBay(k, spec);
      }
    });
  }
  if (hasCanopy && maxFloor > -Infinity) {
    k.box(canopyColor, 0, maxFloor + 4.48, canopyReach / 2, length + 0.06, 0.28, canopyReach);
    solid(k, 0, maxFloor + 4.48, canopyReach / 2, length + 0.06, 0.28, canopyReach);
    k.box(warm, 0, maxFloor + 4.43, canopyReach * 0.72, length - 0.36, 0.055, 0.08);
  }
}

function podiumDecoration(k: GeometryBuilder, w: number, podium: number, style: TowerStyle) {
  const trim = paint(style.podiumBand ?? style.trim);
  const body = paint(style.podiumColor ?? style.wall);
  if (style.ribbonPodium) {
    k.box(body, 0, 4.78, 0.05, w - 0.1, 0.32, 0.12);
    k.box(pane, 0, 5.1, 0.06, w - 0.28, 1.35, 0.1);
    for (let dx = 0.6 - w / 2; dx < w / 2; dx += 1.45) k.box(trim, dx, 5.1, 0.13, 0.09, 1.38, 0.09);
  }
  if (style.greenParapet) {
    k.box(body, 0, podium - 0.45, 0.08, w + 0.06, 0.45, 0.22);
    k.box(plantGreen, 0, podium, 0.12, w - 0.2, 0.34, 0.28);
  }
  if (style.louvers) {
    for (let y = 4.9; y + 0.18 < podium; y += 0.42) k.box(trim, 0, y, 0.11, w - 0.2, 0.11, 0.16);
  }
  if (style.billboard) {
    k.box(charcoal, 0, 4.92, 0.12, Math.min(w - 0.8, 5.2), 1.38, 0.12);
    k.box(pale, 0, 5.02, 0.2, Math.min(w - 1.0, 5.0), 1.18, 0.04);
  }
  if (style.kindergartenCanopy) {
    block(k, canopyRed, 0, 4.46, 0.58, w + 0.14, 0.3, 1.12);
    for (let y = 4.9; y + 1.4 < podium; y += 2.2) {
      k.box(pane, 0, y, 0.05, w - 0.35, 1.25, 0.1);
    }
  }
  if (style.terraceLaundry) {
    k.box(grey, 0, 4.82, 0.16, w - 0.12, 0.08, 0.22);
    for (let x = 0.8 - w / 2; x < w / 2 - 0.5; x += 2.6) {
      k.box(greenRoof, x, 5.38, 0.42, 1.85, 0.12, 0.72);
      k.box(grey, x, 5.02, 0.34, 1.45, 0.04, 0.04);
    }
  }
  if (style.tiledEave) {
    block(k, eaveDark, 0, 4.42, 0.52, w + 0.12, 0.34, 1.04);
    if (style.terraceRailing) {
      k.box(style.terraceRailing, 0, 4.78, 0.22, w - 0.1, 0.86, 0.08);
    }
  }
  if (style.oneFCornerAwning) {
    slopedAwning(k, Math.min(w, 4.8), 4.82, 0.88, 0.28, style.oneFCornerAwning);
  }
}

function towerElevation(k: GeometryBuilder, site: Site, style: TowerStyle) {
  const [, id, top, levels, , , span, depth, , base] = site;
  const old = style.kind === 'walk' || style.kind === 'composite' || style.kind === 'split';
  const open = style.kind === 'balcony' || style.kind === 'curtain';
  const cap = old ? 0.48 : 1.24;
  const floors = Math.max(2, levels - Math.round(base / 3.7));
  const h = top - base - cap;
  const pitch = h / floors;
  const w = span * (open ? 0.89 : 0.96);
  const d = depth * (open ? 0.82 : 0.91);
  const bays = Math.max(3, Math.round(w / (old ? 2.25 : 2.42)));
  const cell = w / bays;
  const seed = (Number.parseInt(id, 10) % 997) / 997;
  const trim = paint(style.trim);
  const slab = paint(style.wall);
  const face = fac(
    hex(style.wall),
    seed,
    0.55,
    style.kind === 'curtain' ? 1 : 0,
    cell,
    pitch,
    cell * 0.72,
    pitch * 0.58,
  );

  k.at(0, base, 0, 0, () => {
    if (style.kind === 'composite' && style.secondaryWall && style.secondaryTrim) {
      // 鴻利樓: grey-white No. 29 north half + salmon-pink/cream No. 31 south half.
      const halfD = d / 2;
      const faceA = fac(hex(style.wall), seed, 0.5, 0, cell, pitch, cell * 0.72, pitch * 0.58);
      const faceB = fac(hex(style.secondaryWall), (seed + 0.37) % 1, 0.55, 0, cell, pitch, cell * 0.72, pitch * 0.58);
      block(k, faceA, 0, 0, -halfD / 2, w, h, halfD);
      block(k, faceB, 0, 0, halfD / 2, w, h, halfD);
      k.box(grey, -w / 2 - 0.14, 0.65, -halfD / 2, 0.24, 0.82, halfD - 0.4);
      block(k, paint(style.secondaryTrim), 0, h, halfD / 2, w + 0.2, cap, halfD + 0.2);
      block(k, trim, 0, h, -halfD / 2, w + 0.2, cap, halfD + 0.2);
      return;
    }
    if (style.kind === 'split' && style.secondaryWall && style.secondaryTrim) {
      // 金寶樓: mint-teal Kam Po Mansion (north) + chocolate-brown/cream 37-41 corner tong lau (south).
      const halfD = d / 2;
      const faceA = fac(hex(style.wall), seed, 0.52, 0, cell, pitch, cell * 0.7, pitch * 0.58);
      const faceB = fac(hex(style.secondaryWall), (seed + 0.51) % 1, 0.58, 0, cell, pitch, cell * 0.68, pitch * 0.56);
      block(k, faceA, 0, 0, -halfD / 2, w, h, halfD);
      block(k, faceB, 0, 0, halfD / 2, w, h, halfD);
      block(k, paint(style.trim), 0, h, -halfD / 2, w + 0.24, cap, halfD + 0.2);
      block(k, paint(style.secondaryTrim), 0, h, halfD / 2, w + 0.24, cap, halfD + 0.2);
      for (let i = 0; i < floors; i++) {
        k.box(paint(style.secondaryTrim), -w / 2 - 0.1, i * pitch + 0.08, halfD / 2, 0.18, 0.16, halfD);
      }
      return;
    }

    block(k, face, 0, 0, 0, w, h, d);
    for (const side of [-1, 1]) {
      k.at(0, 0, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
        if (style.kind === 'rib' || style.kind === 'bay') {
          const band = style.kind === 'rib' ? 0.58 : 0.36;
          for (const s of [-1, 1]) {
            const cx = s * (w - cell * 1.16) * 0.5;
            block(k, face, cx, 0, 0.22, cell * 1.14, h, 0.44);
            k.box(trim, cx + s * (cell * 0.55 - band / 2), 0, 0.47, band, h + 0.24, 0.16);
          }
          if (site[0].startsWith('五福')) {
            for (const s of [-1, 1]) k.box(terracotta, s * w * 0.16, 0, 0.08, 0.34, h + 0.38, 0.2);
          }
        }
        const ledge = open ? 0.9 : old ? 0.28 : 0.56;
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          if (open) {
            for (let j = 0; j < 2; j++) {
              const bx = w * ((j + 0.5) / 2 - 0.5);
              const bw = w / 2 - 0.42;
              k.box(slab, bx, y, ledge / 2, bw, 0.15, ledge + 0.06, 'n');
              k.box(style.kind === 'curtain' ? greenGlass : darkGlass, bx, y + 0.15, ledge, bw, 0.78, 0.08, 'nb');
              k.box(style.kind === 'curtain' ? mintFrame : grey, bx, y + 0.93, ledge, bw + 0.04, 0.06, 0.09, 'nb');
            }
          } else {
            k.box(i % 3 === 0 ? trim : slab, 0, y + 0.04, ledge / 2, w, old ? 0.18 : 0.22, ledge + 0.06, 'n');
            const acCount = style.acDensity ?? 0;
            if (acCount > 0 && i < 12 && i % 2 === 0) {
              for (let m = 0; m < acCount; m++) {
                const ax = cell * (((i + m) % 3) - 1) * 0.85;
                k.box(pale, ax, y + 0.24, 0.26, 0.78, 0.48, 0.46, 'n');
                k.box(steel, ax, y + 0.3, 0.5, 0.62, 0.34, 0.03, 'nb');
              }
            }
          }
        }
        if (old) {
          for (const x of [-w / 2 + 0.18, w / 2 - 0.18]) k.box(grey, x, 0, 0.2, 0.12, h, 0.15);
        }
      });
    }
    block(k, trim, 0, h, 0, w + 0.3, cap, d + 0.38);
    const hut = Math.min(4.0, d * 0.74);
    block(k, slab, 0, h + cap, -d * 0.06, w * 0.38, old ? 1.6 : 2.75, hut);
    if (!old) k.box(steel, 0, h + cap + 0.5, -d * 0.06 + hut / 2, w * 0.3, 1.2, 0.1);
  });
}

function facesForSite(
  site: Site,
): Partial<Record<SideKey, { road: RoadId; bays: BaySpec[]; canopy?: Style; reach?: number }>> {
  const [name, , , , , , w, d] = site;
  switch (name) {
    case '五福大廈Ａ座':
      return {
        E: {
          road: 'NTH',
          canopy: offWhite,
          reach: 1.05,
          bays: [
            { kind: 'shop', w: 3.4, name: 'DOUGH BROS.', category: 'fast-food', awning: '#1f2224', trim: 'black' },
            { kind: 'shop', w: 3.2, name: '五福地產', category: 'estate-agent' },
            { kind: 'lobby', w: 3.2, sign: '五福大廈Ａ座', stone: blackMarble },
            { kind: 'shop', w: d - 9.8, name: 'WAFFLING BEANS', category: 'coffee', trim: 'black', lanterns: true },
          ],
        },
      };
    case '錦興大廈':
      return {
        E: {
          road: 'NTH',
          canopy: offWhite,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 2.8, name: '利百嘉', category: 'clothes', awning: '#27754f', trim: 'striped-red' },
            { kind: 'shop', w: d - 2.8, name: '文博教育', category: 'stationer' },
          ],
        },
        S: {
          road: 'CAT',
          canopy: offWhite,
          reach: 0.95,
          bays: [
            { kind: 'glaze', w: 4.4, surround: pale, panes: 2 },
            { kind: 'lobby', w: 3.6, sign: '錦興大廈', stone: taupeStone },
            { kind: 'shop', w: w - 8.0, name: 'CRAFT BREW & CO.', category: 'coffee', variant: 1 },
          ],
        },
      };
    case '同發大樓':
      return {
        W: {
          road: 'NTH',
          canopy: pale,
          reach: 0.9,
          bays: [
            { kind: 'shop', w: 3.1, name: '華泰電器行', category: 'electronics' },
            { kind: 'shop', w: 3.0, name: '金鷹乾洗', category: 'laundry' },
            { kind: 'shop', w: d - 6.1, name: 'JUNELS', category: 'clothes', variant: 1, trim: 'wood' },
          ],
        },
      };
    case '昌裕大廈':
      return {
        W: {
          road: 'NTH',
          canopy: offWhite,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 4.4, name: '梧桐館', category: 'restaurant', trim: 'white-brick' },
            { kind: 'shop', w: 4.4, name: '愛心寵物醫院', category: 'clinic', variant: 1 },
            { kind: 'shop', w: d - 8.8, name: 'HKDR', category: 'pet', variant: 1, awning: '#267e82' },
          ],
        },
        S: {
          road: 'CAT',
          canopy: offWhite,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 3.8, name: '禮頓琴行', category: 'electronics', variant: 1 },
            { kind: 'shop', w: 3.2, name: "SMASH'D BURGERS", category: 'fast-food', trim: 'black' },
            { kind: 'shop', w: w - 7.0, name: 'OASIS', category: 'coffee', trim: 'white-brick' },
          ],
        },
      };
    case '18 CATCHICK STREET':
      return {
        N: {
          road: 'CAT',
          canopy: grey,
          reach: 1.0,
          bays: [
            { kind: 'lobby', w: 4.4, sign: '吉席街18號', stone: taupeStone },
            { kind: 'shop', w: w - 4.4, name: 'THE SEAFOOD KITCHEN', category: 'restaurant' },
          ],
        },
        E: {
          road: 'NTH',
          canopy: grey,
          reach: 0.95,
          bays: [
            { kind: 'glaze', w: d * 0.52, surround: taupeStone, frame: charcoal, panes: 3 },
            { kind: 'glaze', w: d * 0.48, surround: taupeStone, frame: grey, panes: 2 },
          ],
        },
      };
    case '采逸軒':
      return {
        E: {
          road: 'NTH',
          canopy: greyStoneTile,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 3.69, name: '恩悅綜合家庭服務中心', category: 'clinic', planter: true },
            { kind: 'lobby', w: d - 3.69, sign: '采逸軒', stone: plumStone },
          ],
        },
      };
    case '世安樓':
      return {
        E: {
          road: 'NTH',
          bays: [
            { kind: 'shop', w: 3.2, name: '家農優質果菜', category: 'fruit', awning: '#1f7a3f' },
            { kind: 'shop', w: d - 3.2, name: '正斗滷鵝', category: 'roast-meat', trim: 'wood' },
          ],
        },
        S: {
          road: 'BEL',
          bays: [
            { kind: 'shop', w: 6.4, name: '金寶大藥房', category: 'pharmacy' },
            { kind: 'glaze', w: (w - 6.4) / 3, surround: pale, panes: 2 },
            { kind: 'glaze', w: (w - 6.4) / 3, surround: pale, panes: 2 },
            { kind: 'glaze', w: (w - 6.4) / 3, surround: pale, panes: 2 },
          ],
        },
      };
    case '福安大廈':
      return {
        W: {
          road: 'NTH',
          canopy: pale,
          reach: 1.0,
          bays: [
            { kind: 'shop', w: 2.6, name: '嚐囍煲仔小菜', category: 'restaurant', trim: 'claypot' },
            { kind: 'shop', w: 2.3, name: '悅點居', category: 'restaurant', variant: 1 },
            { kind: 'lobby', w: d - 4.9, sign: '福安大廈', stone: redMarble },
          ],
        },
      };
    case '恒輝大廈':
      return {
        W: {
          road: 'NTH',
          canopy: pale,
          reach: 0.9,
          bays: [{ kind: 'shop', w: d, name: '優鮮時光', category: 'supermarket', awning: '#2367a8', trim: 'produce' }],
        },
        S: {
          road: 'BEL',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'glaze', w: 4.2, surround: pale, panes: 2 },
            {
              kind: 'shop',
              w: 8.5,
              name: '恒生銀行',
              category: 'bank',
              brand: 'Hang Seng Bank',
              upperBankWindow: true,
            },
            { kind: 'glaze', w: w - 12.7, surround: taupeStone, frame: bronze, panes: 2 },
          ],
        },
      };
    case '嘉明大廈':
      return {
        E: {
          road: 'NTS',
          canopy: canopyRed,
          reach: 1.05,
          bays: [
            { kind: 'shop', w: 2.7, name: '專誠物業', category: 'estate-agent', variant: 1 },
            { kind: 'lobby', w: 2.5, sign: '嘉明大廈', stone: blackMarble, diamondGrille: true },
            { kind: 'shop', w: 2.7, name: '陳永泰', category: 'chinese-medicine' },
            {
              kind: 'shop',
              w: d - 7.9,
              name: '中原地產 北街分行',
              category: 'estate-agent',
              brand: 'Centaline Property',
            },
          ],
        },
        N: {
          road: 'BEL',
          bays: [
            {
              kind: 'glaze',
              w: w * 0.55,
              surround: offWhite,
              frame: charcoal,
              panes: 3,
              redAwning: true,
              upperBand: paint('#ba2226'),
            },
            { kind: 'glaze', w: w * 0.45, surround: offWhite, panes: 2, redAwning: true },
          ],
        },
      };
    case '建隆樓':
      return {
        E: {
          road: 'NTS',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 3.1, name: '上海姥姥', category: 'restaurant', variant: 1, trim: 'stone-brass' },
            { kind: 'lobby', w: 2.1, sign: '建隆樓', stone: redMarble },
            { kind: 'shop', w: 2.7, name: '粉麵世家', category: 'restaurant' },
            { kind: 'shop', w: 2.8, name: '營多市場', category: 'supermarket', variant: 1 },
            { kind: 'shop', w: d - 10.7, name: '萍姐花店', category: 'fruit', variant: 1, awning: '#b8323e' },
          ],
        },
        S: {
          road: 'ROK',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 5.6, name: '大家樂', category: 'fast-food' },
            { kind: 'glaze', w: w - 5.6, surround: greyStoneTile, frame: brass, panes: 2 },
          ],
        },
      };
    case '鴻利樓':
      return {
        W: {
          road: 'NTS',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 3.8, name: '卓記', category: 'roast-meat', variant: 1, awning: '#1f6a47' },
            { kind: 'shop', w: 3.8, name: 'SOFT THUNDER', category: 'bakery', trim: 'concrete' },
            { kind: 'lobby', w: 2.2, sign: '鴻利樓', stone: charcoal },
            { kind: 'shop', w: d - 9.8, name: '阿元來了', category: 'restaurant', trim: 'brick-mint' },
          ],
        },
        N: {
          road: 'BEL',
          canopy: pale,
          reach: 0.9,
          bays: [
            { kind: 'glaze', w: 3.6, surround: paint('#1f6a47'), frame: brass, panes: 2 },
            { kind: 'shop', w: w - 3.6, name: '富豐大藥房', category: 'pharmacy' },
          ],
        },
      };
    case '金寶樓':
      return {
        W: {
          road: 'NTS',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: 3.2, name: '冠豐參茸藥業', category: 'chinese-medicine', variant: 1, awning: '#b82c26' },
            { kind: 'shop', w: 3.1, name: '東興食品', category: 'convenience', awning: '#cc352c' },
            { kind: 'shop', w: d - 6.3, name: '美聯物業', category: 'estate-agent' },
          ],
        },
        S: {
          road: 'ROK',
          canopy: pale,
          reach: 0.95,
          bays: [
            { kind: 'shop', w: w / 2, name: '麥蛋糕', category: 'bakery', variant: 1 },
            { kind: 'shop', w: w / 2, name: '功夫茶', category: 'coffee' },
          ],
        },
      };
    default:
      return {};
  }
}

function defaultNonStreetFace(k: GeometryBuilder, length: number, podium: number, tiles: Style) {
  const count = Math.max(1, Math.ceil(length / 4.2));
  const bay = length / count;
  for (let i = 0; i < count; i++) {
    const ox = length * ((i + 0.5) / count - 0.5);
    k.box(i === 0 ? tiles : darkGlass, ox, 0.45, 0.04, bay - 0.28, 2.75, 0.09);
    k.box(grey, ox, 0.45, 0.1, 0.07, 2.75, 0.04);
    if (podium > 5.4) k.box(pane, ox, 4.9, 0.05, bay - 0.4, 1.5, 0.08);
  }
}

export function northStreetLot(k: GeometryBuilder, plots: Footprint[], site: Site): void {
  const [name, surveyId, h, , u, v, w, d, ry, podium, , wall, tile] = site;
  const { x, z } = atSmithfield(u, v);
  const y = terrainY(x, z) + 0.15;
  plots.push({ x, z, ry: SMITHFIELD.ry + ry, w, d, h, surveyId });
  const style = TOWER_STYLES[name];
  const faces = facesForSite(site);
  k.at(u, y, v, ry, () => {
    const tiles = paint(tile);
    const podiumMat: Style = { mat: 'concrete', c: hex(style?.podiumColor ?? wall) };
    block(k, podiumMat, 0, -3.5, 0, w, podium + 3.5, d);
    for (const key of ['S', 'N', 'E', 'W'] as const) {
      const across = key === 'S' || key === 'N';
      const length = across ? w : d;
      const half = (across ? d : w) / 2;
      const spec = faces[key];
      k.at(0, 0, 0, DIRECTION[key], () =>
        k.at(0, 0, half, 0, () => {
          if (spec) {
            if (style) podiumDecoration(k, length, podium, style);
            buildFaceBays(
              k,
              length,
              spec.road,
              key,
              y,
              spec.bays,
              tiles,
              Boolean(spec.canopy && spec.reach),
              spec.canopy ?? offWhite,
              spec.reach ?? 0.95,
            );
          } else {
            defaultNonStreetFace(k, length, podium, tiles);
          }
        }),
      );
    }
    if (style) towerElevation(k, site, style);
  });
}
