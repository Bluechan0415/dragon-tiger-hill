/** Bespoke Street-View-accurate buildings and ground-floor shopfronts along Catchick Street (North St to Sands St). */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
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

const CATCHICK_STREET_SITES = new Set([
  '海怡花園第三座',
  '海怡花園第二座',
  '海怡花園第一座',
  '吉利樓',
  '吉祥樓',
  '華寶大廈',
]);

export function isCatchickStreetSite(name: string): boolean {
  return CATCHICK_STREET_SITES.has(name);
}

const DIRECTION: Record<SideKey, number> = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const SIDE_SIGN: Record<SideKey, number> = { S: 1, E: 1, N: -1, W: -1 };

const grey = metal('#899396');
const bronze = metal('#ae8957');
const steel = metal('#344449');
const charcoal = metal('#232528');
const matteBlack = paint('#1e2022', 0.72, 0.25);
const veinedMarble = paint('#888c8e', 0.36, 0.04);
const darkGlass = paint('#25404c', 0.18, 0.45);
const greenGlass = paint('#426b62', 0.22, 0.4);
const pane = paint('#2d4a56', 0.22, 0.38);
const warm = paint('#ffdf9c', 0.45, 0, 1.5);
const gold = paint('#ffd57a', 0.45, 0.1, 1.5);
const pale = paint('#e5e3dc');
const offWhite = paint('#eeece6');
const ivory = paint('#ede8dc');
const slateBand = paint('#5a6065', 0.55, 0.12);
const carparkVoid = paint('#2b2d30', 0.85, 0.05);
const brownPicket = paint('#5a3b2c', 0.75, 0.05);
const redLantern = paint('#c82e24', 0.5, 0, 1.1);
const plantGreen = paint('#3c7246', 0.85, 0);
const posterRed = paint('#b6352e', 0.45, 0, 0.55);
const posterAmber = paint('#d18a32', 0.45, 0, 0.55);

// Shop accent materials matching Street View façades.
const jhcYellow = paint('#f2c81c', 0.48, 0.06);
const fitTeal = paint('#0c758a', 0.46, 0.08);
const kaFungRed = paint('#9a1e24', 0.5, 0.06);
const lmsGreen = paint('#257a44', 0.52, 0.05);
const knowledgeBlue = paint('#225ca8', 0.5, 0.06);
const virginiaWine = paint('#8a1b38', 0.52, 0.06);
const opticalGreen = paint('#145c38', 0.48, 0.08);
const opticalStep = paint('#1e8a4a', 0.55, 0.04);
const cePink = paint('#c8347a', 0.48, 0.08);
const jadeYellow = paint('#d8a822', 0.52, 0.05);
const kaKingBlack = paint('#1f2124', 0.62, 0.12);
const kaKingYellow = paint('#f2c424', 0.5, 0.05);
const tcmJade = paint('#92b4a6', 0.32, 0.25);
const salonGold = paint('#c9a24c', 0.38, 0.3);
const stoneWarm = paint('#b89668', 0.72, 0.02);
const walnutWood = paint('#4a3224', 0.68, 0.04);
const woKeeGreen = paint('#2f9440', 0.5, 0.06);
const stemBeige = paint('#dfd7c8', 0.66, 0.04);
const gymRed = paint('#d92838', 0.48, 0.08);

// Upper building materials.
const hvgWall = '#d9d2c4';
const hvgTrim = '#a6a094';
const kelleyGreen = '#87b086';
const kelleyLilac = '#cabed0';
const kelleyMauve = '#9e91a8';
const sResWood = '#3b3736';
const cornerCream = '#e4dccb';
const cornerPeach = '#c98c66';
const wahPoBlue = '#89a0c2';
const wahPoWhite = '#e6e8ea';
const wahPoBay = '#424d52';

interface ShopBay {
  kind: 'shop';
  w: number;
  name: string;
  category: string;
  brand?: string;
  variant?: number;
  accent?:
    | 'jhc'
    | 'fit247'
    | 'circlek'
    | 'kafung'
    | 'lms'
    | 'boc'
    | 'knowledge'
    | 'virginia'
    | 'optical'
    | 'laiming'
    | 'ce'
    | 'jade'
    | 'kaking'
    | 'cycling'
    | 'tcm'
    | 'ziwei'
    | 'apex'
    | 'paws'
    | 'apps'
    | 'wokee'
    | 'stem'
    | 'go24';
}

interface CustomBay {
  kind: 'golden-scene-corner' | 'cinema-foyer' | 'hvg-west-lobby' | 'hvg-t1-lobby';
  w: number;
}

interface GlazeBay {
  kind: 'glaze';
  w: number;
  surround: Style;
  frame?: Style;
  panes?: number;
  redStripe?: boolean;
}

type BaySpec = ShopBay | CustomBay | GlazeBay;

function block(k: GeometryBuilder, style: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(style, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

function acUnit(k: GeometryBuilder, x: number, y: number, z: number) {
  k.box(pale, x, y, z, 0.72, 0.48, 0.44, 'n');
  k.box(steel, x, y + 0.06, z + 0.225, 0.56, 0.34, 0.03, 'nb');
}

function twinLanterns(k: GeometryBuilder, x: number, y: number, z: number, spread = 0.28) {
  for (const s of [-1, 1]) {
    const lx = x + s * spread;
    k.box(charcoal, lx, y + 0.3, z, 0.025, 0.5, 0.025);
    k.box(redLantern, lx, y, z, 0.24, 0.32, 0.24);
    k.box(gold, lx, y - 0.03, z, 0.13, 0.04, 0.13);
  }
}

function lobbyShell(k: GeometryBuilder, w: number, sign: string, stone: Style) {
  const inner = Math.min(w - 0.36, 3.6);
  k.box(stone, 0, -0.42, 0.04, w, 4.9, 0.14);
  k.box(pane, 0, -0.2, 0.14, inner, 3.42, 0.1);
  for (const dx of [-0.5, -0.22, 0, 0.22, 0.5]) k.box(grey, dx * inner, 0, 0.22, 0.065, 3.22, 0.07);
  for (const s of [-1, 1]) k.box(bronze, s * 0.11, 0.94, 0.27, 0.045, 0.62, 0.05);
  k.box(warm, 0, 3.04, 0.24, inner - 0.14, 0.055, 0.08);
  nameBoard(k, sign, 0, 3.24, 0.17, Math.max(1.6, w - 0.24), 1.06);
}

/** Catchick Street corner entrance of Golden Scene Cinema (West end of Tower 3 N face). */
function goldenSceneCornerBay(k: GeometryBuilder, w: number) {
  k.box(charcoal, 0, -0.4, 0.04, w, 4.88, 0.14);
  // Dual dark recessed walkways flanking a central slatted entrance feature.
  const slatW = w * 0.26;
  for (const s of [-1, 1]) {
    const px = s * (w / 2 - 0.24);
    k.box(matteBlack, px, -0.2, 0.16, 0.42, 4.5, 0.28);
    k.box(darkGlass, s * (w * 0.26), 0, 0.11, w * 0.26, 3.08, 0.08);
    k.box(warm, s * (w * 0.26), 3.02, 0.2, w * 0.24, 0.06, 0.1);
  }
  k.box(matteBlack, 0, 0, 0.16, slatW, 3.12, 0.22);
  for (let i = -3; i <= 3; i++) k.box(grey, i * (slatW / 8), 0.12, 0.28, 0.04, 2.9, 0.05);
  // Cream horizontal-lined marquee fascia with bold dark lettering.
  nameBoard(k, 'GOLDEN SCENE', 0, 3.26, 0.2, Math.max(2.0, w - 0.28), 1.06);
  // Front cantilevered extension beyond the shared 0.95 m canopy (bay frame sits at z = +0.06).
  block(k, offWhite, 0, 4.48, 1.06, w + 0.06, 0.28, 0.32);
  k.box(charcoal, 0, 4.42, 1.22, w + 0.06, 0.06, 0.05);
  for (let i = -2; i <= 2; i++) k.box(warm, i * (w * 0.18), 4.43, 1.06, 0.12, 0.05, 0.12);
}

/** North Street entrance foyer of Golden Scene Cinema (North end of Tower 3 W face). */
function cinemaFoyerBay(k: GeometryBuilder, w: number) {
  lobbyShell(k, w, '高先電影院', matteBlack);
  block(k, charcoal, 0, 4.49, 0.78, w + 0.06, 0.46, 1.54);
  for (let i = 0; i < 3; i++) k.box(gold, 0, 4.55 + i * 0.13, 1.56, w + 0.02, 0.044, 0.04);
  for (let i = 0; i < 10; i++) k.box(warm, w * ((i + 0.5) / 10 - 0.5), 4.45, 1.28, 0.072, 0.055, 0.072);
  const posters = [posterRed, posterAmber];
  for (const [idx, s] of ([-1, 1] as const).entries()) {
    const px = s * (w / 3);
    k.box(bronze, px, 0.92, 0.23, 0.92, 1.62, 0.09);
    k.box(posters[idx], px, 1.0, 0.28, 0.78, 1.46, 0.03);
    k.box(pale, px, 1.12, 0.305, 0.58, 0.05, 0.02);
    k.box(gold, px, 1.22, 0.305, 0.48, 0.04, 0.02);
  }
  k.box(matteBlack, 0, 5.02, 0.18, w, 7.6, 0.08);
  for (let x = 0.16 - w / 2; x < w / 2; x += 0.34) k.box(bronze, x, 5.02, 0.27, 0.11, 7.6, 0.16);
}

/** Harbour View Garden residential lobby facing North Street (Tower 3 W face). */
function hvgWestLobbyBay(k: GeometryBuilder, w: number) {
  lobbyShell(k, w, '海怡花園', veinedMarble);
  for (const s of [-1, 1]) block(k, offWhite, s * (w / 2 - 0.34), -0.2, 0.18, 0.32, 4.65, 0.32);
  block(k, offWhite, 0, 4.46, 0.6, w + 0.1, 0.36, 1.15);
  k.box(pale, 0, 4.82, 0.48, w * 0.86, 0.18, 0.86);
  for (let i = -2; i <= 2; i++) k.box(warm, i * w * 0.18, 4.42, 0.92, 0.12, 0.05, 0.12);
}

/** Harbour View Garden Tower 1 cream residential entrance facing Sands Street (E face). */
function hvgTower1LobbyBay(k: GeometryBuilder, w: number) {
  k.box(ivory, 0, -0.42, 0.04, w, 4.9, 0.14);
  const inner = Math.min(w - 0.8, 2.5);
  k.box(carparkVoid, 0, -0.2, 0.13, inner, 3.08, 0.1);
  k.box(pane, 0, 0.1, 0.19, inner - 0.5, 2.6, 0.06);
  for (const s of [-1, 1]) k.box(ivory, s * (w / 2 - 0.28), -0.2, 0.16, 0.52, 4.65, 0.22);
  twinLanterns(k, 0, 2.45, 0.26, 0.34);
  nameBoard(k, '海怡花園第一座', 0, 3.24, 0.17, Math.max(1.8, w - 0.28), 1.04);
}

function glazeBay(k: GeometryBuilder, spec: GlazeBay) {
  const { w, surround, frame = grey, panes = 3, redStripe } = spec;
  k.box(surround, 0, -0.4, 0.02, w, 4.88, 0.1);
  k.box(darkGlass, 0, 0.52, 0.09, Math.max(0.7, w - 0.32), 2.82, 0.08);
  const cols = Math.max(1, panes);
  for (let i = 0; i <= cols; i++) {
    const dx = (i / cols - 0.5) * (w - 0.32);
    k.box(frame, dx, 0.5, 0.14, 0.065, 2.86, 0.08);
  }
  k.box(frame, 0, 0.48, 0.14, w - 0.28, 0.08, 0.09);
  k.box(frame, 0, 3.32, 0.14, w - 0.28, 0.09, 0.09);
  if (redStripe) k.box(gymRed, w / 2 - 0.22, 0.5, 0.15, 0.22, 3.85, 0.08);
}

function dressShopAccent(k: GeometryBuilder, w: number, spec: ShopBay) {
  switch (spec.accent) {
    case 'jhc':
      for (const s of [-1, 1]) k.box(jhcYellow, s * (w / 2 - 0.12), 0, 0.12, 0.22, 3.32, 0.16);
      k.box(jhcYellow, 0, 3.24, 0.14, w - 0.08, 0.12, 0.16);
      break;
    case 'fit247':
      for (const s of [-1, 1]) k.box(charcoal, s * (w / 2 - 0.1), 0, 0.11, 0.18, 4.44, 0.16);
      k.box(fitTeal, -w / 2 + 0.16, 0.18, 0.16, 0.18, 3.1, 0.09);
      for (let i = 0; i < 4; i++) k.box(steel, 0, 3.35 + i * 0.24, 0.12, w - 0.26, 0.06, 0.12);
      break;
    case 'circlek':
      for (const s of [-1, 1]) k.box(pale, s * (w / 2 - 0.16), 0, 0.13, 0.3, 4.44, 0.2);
      for (let i = 0; i < 5; i++) k.box(steel, 0, 3.34 + i * 0.2, 0.12, w - 0.58, 0.06, 0.12);
      break;
    case 'kafung':
      for (const s of [-1, 1]) k.box(kaFungRed, s * (w / 2 - 0.11), 0, 0.12, 0.2, 4.42, 0.16);
      break;
    case 'lms':
      k.box(lmsGreen, 0, 3.16, 0.17, w - 0.16, 0.14, 0.14);
      break;
    case 'boc':
      // Recessed dark doorway niche with twin red lanterns on the west edge (local +x on an N face).
      k.box(carparkVoid, w / 2 - 0.32, 0, 0.08, 0.58, 3.25, 0.14);
      twinLanterns(k, w / 2 - 0.32, 2.55, 0.22, 0.16);
      break;
    case 'knowledge':
      // Bright blue vertical display pillar on the east edge (local -x on an N face).
      k.box(knowledgeBlue, -w / 2 + 0.18, 0, 0.16, 0.3, 3.34, 0.16);
      break;
    case 'virginia':
      for (const s of [-1, 1]) k.box(virginiaWine, s * (w / 2 - 0.1), 0, 0.12, 0.18, 4.42, 0.16);
      break;
    case 'optical':
      // Dark green left vertical bar (east edge, local -x on N face) + bright green threshold step clear of pavement.
      k.box(opticalGreen, -w / 2 + 0.13, 0, 0.15, 0.22, 3.34, 0.15);
      k.box(opticalStep, 0, 0.02, 0.14, w - 0.16, 0.2, 0.16, 'bn');
      break;
    case 'laiming':
      for (const s of [-1, 1]) k.box(charcoal, s * (w / 2 - 0.08), 0, 0.11, 0.14, 3.3, 0.14);
      k.box(offWhite, 0, 3.2, 0.14, w - 0.1, 0.12, 0.14);
      break;
    case 'ce':
      for (const s of [-1, 1]) k.box(cePink, s * (w / 2 - 0.09), 0, 0.13, 0.16, 4.44, 0.16);
      break;
    case 'jade':
      k.box(jadeYellow, -w / 2 + 0.14, 0, 0.15, 0.26, 4.44, 0.18);
      break;
    case 'kaking':
      for (const s of [-1, 1]) k.box(kaKingBlack, s * (w / 2 - 0.1), 0, 0.12, 0.18, 4.42, 0.16);
      k.box(kaKingYellow, 0, 3.18, 0.16, w - 0.16, 0.12, 0.14);
      break;
    case 'cycling':
      for (const s of [-1, 1]) k.box(offWhite, s * (w / 2 - 0.09), 0, 0.12, 0.16, 3.32, 0.14);
      k.box(charcoal, 0, 3.22, 0.15, w - 0.1, 0.14, 0.15);
      break;
    case 'tcm':
      for (const s of [-1, 1]) k.box(matteBlack, s * (w / 2 - 0.09), 0, 0.12, 0.16, 3.32, 0.15);
      k.box(tcmJade, 0, 0.04, 0.12, w - 0.36, 1.55, 0.08);
      break;
    case 'ziwei':
      for (const s of [-1, 1]) k.box(matteBlack, s * (w / 2 - 0.09), 0, 0.12, 0.16, 4.42, 0.16);
      k.box(salonGold, 0, 3.2, 0.17, w - 0.14, 0.08, 0.13);
      break;
    case 'apex':
      k.box(charcoal, 0, 3.22, 0.16, w - 0.1, 0.16, 0.15);
      k.box(grey, w / 2 - 0.12, 0, 0.14, 0.14, 3.24, 0.14);
      break;
    case 'paws':
      for (const s of [-1, 1]) k.box(stoneWarm, s * (w / 2 - 0.1), 0, 0.13, 0.2, 3.3, 0.16);
      k.box(charcoal, 0, 3.22, 0.15, w - 0.08, 0.14, 0.16);
      break;
    case 'apps':
      for (const s of [-1, 1]) k.box(walnutWood, s * (w / 2 - 0.09), 0, 0.12, 0.18, 3.32, 0.15);
      k.box(walnutWood, 0, 3.2, 0.15, w - 0.1, 0.14, 0.15);
      break;
    case 'wokee':
      k.box(woKeeGreen, 0, 3.2, 0.15, w - 0.1, 0.16, 0.16);
      break;
    case 'stem':
      for (const s of [-1, 1]) block(k, stemBeige, s * (w / 2 - 0.12), 0, 0.14, 0.22, 4.44, 0.18);
      break;
    case 'go24':
      for (const s of [-1, 1]) k.box(offWhite, s * (w / 2 - 0.14), 0, 0.12, 0.26, 4.44, 0.18);
      k.box(gymRed, 0, 3.22, 0.16, w - 0.28, 0.1, 0.12);
      break;
    case undefined:
      break;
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
  canopy?: { style: Style; reach: number },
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
      switch (spec.kind) {
        case 'shop':
          k.box(tiles, 0, -0.4, -0.058, spec.w, 4.88, 0.094);
          fixedShop(k, spec.w, {
            name: spec.name,
            category: spec.category,
            road,
            side: sideNum,
            brand: spec.brand ?? spec.name,
            variant: spec.variant ?? 0,
          });
          dressShopAccent(k, spec.w, spec);
          break;
        case 'golden-scene-corner':
          goldenSceneCornerBay(k, spec.w);
          break;
        case 'cinema-foyer':
          cinemaFoyerBay(k, spec.w);
          break;
        case 'hvg-west-lobby':
          hvgWestLobbyBay(k, spec.w);
          break;
        case 'hvg-t1-lobby':
          hvgTower1LobbyBay(k, spec.w);
          break;
        case 'glaze':
          glazeBay(k, spec);
          break;
      }
    });
  }
  if (canopy && maxFloor > -Infinity) {
    k.box(canopy.style, 0, maxFloor + 4.48, canopy.reach / 2, length + 0.06, 0.28, canopy.reach);
    solid(k, 0, maxFloor + 4.48, canopy.reach / 2, length + 0.06, 0.28, canopy.reach);
    k.box(warm, 0, maxFloor + 4.43, canopy.reach * 0.72, length - 0.36, 0.055, 0.08);
  }
}

/** Harbour View Garden bay-window residential tower in warm cream/beige & grey-taupe. */
function hvgTower(k: GeometryBuilder, site: Site) {
  const [, id, top, levels, , , span, depth, , base] = site;
  const cap = 1.24;
  const floors = Math.max(4, levels - Math.round(base / 3.7));
  const h = top - base - cap;
  const pitch = h / floors;
  const w = span * 0.94;
  const d = depth * 0.89;
  const bays = Math.max(4, Math.round(w / 2.35));
  const cell = w / bays;
  const seed = (Number.parseInt(id, 10) % 997) / 997;
  const slab = paint(hvgWall);
  const trim = paint(hvgTrim);
  const face = fac(hex(hvgWall), seed, 0.52, 0, cell, pitch, cell * 0.74, pitch * 0.58);
  k.at(0, base, 0, 0, () => {
    block(k, face, 0, 0, 0, w, h, d);
    for (const side of [-1, 1]) {
      k.at(0, 0, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
        for (const s of [-1, 1]) {
          const cx = s * (w - cell * 1.18) * 0.5;
          block(k, face, cx, 0, 0.24, cell * 1.16, h, 0.48);
          k.box(trim, cx + s * (cell * 0.55 - 0.18), 0, 0.49, 0.34, h + 0.24, 0.16);
        }
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          k.box(i % 4 === 0 ? trim : slab, 0, y + 0.04, 0.28, w, 0.2, 0.58, 'n');
          if (i < 16 && i % 3 === 0) acUnit(k, cell * (((i / 3) % 3) - 1) * 0.85, y + 0.24, 0.26);
        }
      });
    }
    block(k, trim, 0, h, 0, w + 0.3, cap, d + 0.36);
    const hut = Math.min(4.0, d * 0.74);
    block(k, slab, 0, h + cap, -d * 0.06, w * 0.38, 2.75, hut);
    k.box(steel, 0, h + cap + 0.5, -d * 0.06 + hut / 2, w * 0.3, 1.2, 0.1);
  });
}

/** Harbour View Garden podium details facing Catchick Street (protrusions kept < 0.7 m for sign lightbox clearance). */
function hvgPodiumFace(k: GeometryBuilder, name: string, w: number, podium: number) {
  if (name === '海怡花園第三座') {
    // 2C TWO CATCHICK podium: slate horizontal bands, grooved white piers, X-pattern grilles, rooftop planter.
    for (const bandY of [6.0, 7.6]) k.box(slateBand, 0, bandY, 0.08, w + 0.06, 0.62, 0.14);
    const count = Math.max(3, Math.floor(w / 3.4));
    for (let i = 0; i < count; i++) {
      const gx = w * ((i + 0.5) / count - 0.5);
      k.box(pane, gx, 8.9, 0.08, 2.4, 2.9, 0.1);
      k.box(offWhite, gx, 10.35, 0.16, 2.34, 0.1, 0.07);
      k.box(offWhite, gx, 8.95, 0.16, 0.1, 2.85, 0.07);
      k.box(offWhite, gx - 0.62, 8.95, 0.16, 0.07, 2.85, 0.06);
      k.box(offWhite, gx + 0.62, 8.95, 0.16, 0.07, 2.85, 0.06);
    }
    k.box(charcoal, 0, podium - 0.42, 0.1, w + 0.08, 0.42, 0.22);
    k.box(plantGreen, 0, podium, 0.14, w - 0.3, 0.36, 0.3);
    // Stepped white portal arch framing Circle K bay ([-1.4, +3.0], centered at local x = +0.8).
    const archX = 0.8;
    const archW = 4.6;
    for (const s of [-1, 1]) k.box(offWhite, archX + s * (archW / 2 - 0.2), 4.5, 0.24, 0.38, 2.55, 0.44);
    k.box(offWhite, archX, 6.72, 0.24, archW + 0.12, 0.46, 0.46);
    // Brown picket railing and AC boxes strictly above the eastern JHC bay ([-7.8, -4.6]).
    for (let x = 0.3 - w / 2; x < -4.6; x += 0.22) k.box(brownPicket, x, 4.78, 0.62, 0.06, 0.72, 0.05);
    k.box(brownPicket, -6.1, 5.42, 0.62, 3.0, 0.06, 0.06);
    for (const ax of [-7.0, -5.6]) acUnit(k, ax, 4.78, 0.36);
  } else if (name === '海怡花園第二座') {
    // Exposed multi-level concrete carpark ramp parapets bridged by three monumental white columns.
    k.box(carparkVoid, 0, 4.8, 0.03, w - 0.16, podium - 5.1, 0.06);
    for (const ry of [5.5, 7.3, 9.1, 10.9]) {
      k.box(pale, 0, ry, 0.24, w + 0.08, 0.88, 0.38);
    }
    for (const cx of [-3.8, 0, 3.8]) {
      k.box(offWhite, cx, 4.5, 0.3, 0.78, podium - 4.5, 0.5);
    }
    // Mechanical horizontal louver screen on the east half (local -x on N face, above 求知文具 / BOC).
    k.box(carparkVoid, -3.2, 4.85, 0.12, 3.2, 2.2, 0.14);
    for (let ly = 4.98; ly < 6.95; ly += 0.26) k.box(offWhite, -3.2, ly, 0.22, 3.26, 0.09, 0.09);
    // Brown vertical picket railing and AC units on the west half (local +x, above LMS / 家豐地產).
    for (let x = 0.6; x < w / 2 - 0.2; x += 0.22) k.box(brownPicket, x, 4.78, 0.66, 0.06, 0.72, 0.05);
    k.box(brownPicket, 3.0, 5.42, 0.66, 4.8, 0.06, 0.06);
    for (const ax of [1.2, 2.6, 4.0]) acUnit(k, ax, 4.78, 0.4);
  } else {
    // Tower 1: 1/F multi-pane commercial windows + AC units, 2/F–3/F stepped carpark parapet bands.
    k.box(offWhite, 0, 4.78, 0.06, w + 0.06, 3.0, 0.12);
    for (let i = 0; i < 3; i++) {
      const wx = w * ((i + 0.5) / 3 - 0.5);
      k.box(pane, wx, 5.2, 0.14, 2.8, 1.95, 0.08);
      k.box(grey, wx, 5.2, 0.2, 0.07, 1.95, 0.05);
    }
    for (const ax of [-3.6, -1.2, 1.8, 3.8]) acUnit(k, ax, 4.78, 0.38);
    k.box(carparkVoid, 0, 7.8, 0.03, w - 0.16, podium - 8.1, 0.06);
    for (const ry of [8.2, 10.1, 12.0]) k.box(pale, 0, ry, 0.24, w + 0.08, 0.88, 0.38);
    for (const cx of [-3.6, 0, 3.6]) k.box(offWhite, cx, 7.8, 0.3, 0.66, podium - 7.8, 0.46);
  }
}

/** 吉利樓 (Kelley Court): 6-storey sage-green west wing + 9-storey lilac/mauve main block. */
function kelleyTower(k: GeometryBuilder, site: Site) {
  const [, id, top, , , , w, d, , base] = site;
  const seed = (Number.parseInt(id, 10) % 997) / 997;
  const greenW = 2.7;
  const lilacW = w - greenW;
  const greenH = 20.5 - base;
  const lilacH = top - base - 0.42;
  const pitch = 2.65;
  const greenFace = fac(hex(kelleyGreen), seed, 0.52, 0, 2.4, pitch, 1.65, 1.45);
  const lilacFace = fac(hex(kelleyLilac), (seed + 0.31) % 1, 0.5, 0, 2.0, pitch, 1.4, 1.45);
  const greenLedge = paint('#eceae2');
  const mauveBand = paint(kelleyMauve);
  k.at(0, base, 0, 0, () => {
    block(k, greenFace, -w / 2 + greenW / 2, 0, 0, greenW, greenH, d);
    block(k, lilacFace, -w / 2 + greenW + lilacW / 2, 0, 0, lilacW, lilacH, d);
    block(k, paint(kelleyLilac), -w / 2 + greenW + lilacW / 2, lilacH, 0, lilacW + 0.16, 0.42, d + 0.16);
    block(k, greenLedge, -w / 2 + greenW / 2, greenH, 0, greenW + 0.14, 0.38, d + 0.14);
    for (const side of [-1, 1]) {
      k.at(0, 0, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
        for (let y = 0; y + 1.8 < greenH; y += pitch) {
          k.box(greenLedge, -w / 2 + greenW / 2, y + 0.08, 0.14, greenW + 0.06, 0.16, 0.24, 'n');
          if (Math.round(y / pitch) % 2 === 0) acUnit(k, -w / 2 + greenW * 0.5, y + 0.26, 0.24);
        }
        k.box(steel, -w / 2 + greenW, 0, 0.14, 0.09, lilacH, 0.1);
        for (let y = 0; y + 1.8 < lilacH; y += pitch) {
          k.box(mauveBand, -w / 2 + greenW + lilacW / 2, y + 0.06, 0.12, lilacW + 0.06, 0.18, 0.2, 'n');
          if (Math.round(y / pitch) % 2 === 1) acUnit(k, -w / 2 + greenW + lilacW * 0.35, y + 0.26, 0.24);
          if (Math.round(y / pitch) % 3 === 0) acUnit(k, -w / 2 + greenW + lilacW * 0.72, y + 0.26, 0.24);
        }
      });
    }
  });
}

/** 吉祥樓 (1–7 Catchick St): dark slate/wood S·RESIDENCE west half + curved cream/peach 1–3 Catchick corner east half. */
function kutCheungTower(k: GeometryBuilder, site: Site) {
  const [, id, top, , , , w, d, , base] = site;
  const seed = (Number.parseInt(id, 10) % 997) / 997;
  const westW = 4.3;
  const eastW = w - westW;
  const h = top - base - 0.38;
  const pitch = 2.68;
  const westFace = fac(hex(sResWood), seed, 0.55, 0, 2.15, pitch, 1.55, 1.45);
  const eastFace = fac(hex(cornerCream), (seed + 0.47) % 1, 0.5, 0, 2.15, pitch, 1.65, 1.45);
  const peach = paint(cornerPeach);
  const cream = paint(cornerCream);
  const soffit = paint('#585450');
  k.at(0, base, 0, 0, () => {
    block(k, westFace, -w / 2 + westW / 2, 0, 0, westW, h, d);
    block(k, eastFace, -w / 2 + westW + eastW / 2, 0, 0, eastW, h, d);
    // Overhanging 1/F soffit across S·RESIDENCE west half, clear of the ground-floor canopy.
    block(k, soffit, -w / 2 + westW / 2, 0, 0.22, westW + 0.08, 0.36, d + 0.44);
    // Curved/stepped chamfered SE corner strips on 1–3 Catchick St (cream + peach bands + green glass).
    const cornerX = w / 2;
    const cornerZ = d / 2;
    for (let step = 0; step < 3; step++) {
      const inset = step * 0.16;
      block(k, cream, cornerX - inset, 0, cornerZ - inset, 0.22, h, 0.22);
    }
    for (let y = 0; y + 1.4 < h; y += pitch) {
      // Peach horizontal drip bands wrapping S and E faces of the curved corner tenement.
      k.box(peach, -w / 2 + westW + eastW / 2, y + 0.08, d / 2 + 0.12, eastW + 0.14, 0.22, 0.22, 'n');
      k.box(peach, w / 2 + 0.12, y + 0.08, 0, 0.22, 0.22, d + 0.14, 'n');
      k.box(peach, -w / 2 + westW + eastW / 2, y + 0.08, -d / 2 - 0.12, eastW + 0.14, 0.22, 0.22, 'n');
      // Continuous green-tinted ribbon glazing strips with vertical aluminium mullions.
      const sSpan = eastW - 0.26;
      const eSpan = d - 0.4;
      const sCx = -w / 2 + westW + eastW / 2;
      k.box(greenGlass, sCx, y + 0.72, d / 2 + 0.06, sSpan, 1.18, 0.08, 'n');
      for (let i = 0; i <= 4; i++) {
        k.box(grey, sCx + (i / 4 - 0.5) * sSpan, y + 0.72, d / 2 + 0.11, 0.06, 1.18, 0.05, 'n');
      }
      k.box(grey, sCx, y + 0.72, d / 2 + 0.11, sSpan + 0.04, 0.06, 0.05, 'n');
      k.box(grey, sCx, y + 1.88, d / 2 + 0.11, sSpan + 0.04, 0.06, 0.05, 'n');
      k.box(greenGlass, w / 2 + 0.06, y + 0.72, 0, 0.08, 1.18, eSpan, 'n');
      for (let i = 0; i <= 5; i++) {
        k.box(grey, w / 2 + 0.11, y + 0.72, (i / 5 - 0.5) * eSpan, 0.05, 1.18, 0.06, 'n');
      }
      k.box(grey, w / 2 + 0.11, y + 0.72, 0, 0.05, 0.06, eSpan + 0.04, 'n');
      k.box(grey, w / 2 + 0.11, y + 1.88, 0, 0.05, 0.06, eSpan + 0.04, 'n');
      if (Math.round(y / pitch) % 2 === 0) acUnit(k, -w / 2 + westW + eastW * 0.35, y + 0.3, d / 2 + 0.24);
    }
    block(k, cream, -w / 2 + westW + eastW / 2, h, 0, eastW + 0.22, 0.38, d + 0.22);
    block(k, soffit, -w / 2 + westW / 2, h, 0, westW + 0.12, 0.38, d + 0.12);
  });
}

/** 華寶大廈 (Wah Po Building): 25-storey powder-blue & white residential tower with recessed slate channels. */
function wahPoTower(k: GeometryBuilder, site: Site) {
  const [, id, top, levels, , , span, depth, , base] = site;
  const cap = 1.18;
  const floors = Math.max(8, levels - Math.round(base / 3.7));
  const h = top - base - cap;
  const pitch = h / floors;
  const w = span * 0.92;
  const d = depth * 0.88;
  const seed = (Number.parseInt(id, 10) % 997) / 997;
  const blueFace = fac(hex(wahPoBlue), seed, 0.52, 0, 2.3, pitch, 1.62, 1.48);
  const whitePilaster = paint(wahPoWhite);
  const slateChannel = paint(wahPoBay);
  k.at(0, base, 0, 0, () => {
    block(k, blueFace, 0, 0, 0, w, h, d);
    for (const side of [-1, 1]) {
      k.at(0, 0, (side * d) / 2, side === 1 ? 0 : Math.PI, () => {
        for (const px of [-w * 0.46, -w * 0.16, w * 0.16, w * 0.46]) {
          k.box(whitePilaster, px, 0, 0.14, 0.46, h + 0.2, 0.26);
        }
        k.box(slateChannel, 0, 0, 0.08, 1.55, h, 0.16);
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          k.box(whitePilaster, 0, y + 0.04, 0.12, w + 0.08, 0.18, 0.2, 'n');
          if (i % 3 === 0 && i < 18) acUnit(k, ((i / 3) % 2 === 0 ? -1 : 1) * w * 0.3, y + 0.22, 0.22);
        }
      });
      k.at((side * w) / 2, 0, 0, (side * Math.PI) / 2, () => {
        for (const px of [-d * 0.44, -d * 0.12, d * 0.12, d * 0.44]) {
          k.box(whitePilaster, px, 0, 0.14, 0.44, h + 0.2, 0.26);
        }
        k.box(slateChannel, 0, 0, 0.08, 1.35, h, 0.16);
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          k.box(whitePilaster, 0, y + 0.04, 0.12, d + 0.08, 0.18, 0.2, 'n');
          if (i % 4 === 1 && i < 18) acUnit(k, ((i / 4) % 2 === 0 ? -1 : 1) * d * 0.28, y + 0.22, 0.22);
        }
      });
    }
    block(k, whitePilaster, 0, h, 0, w + 0.34, cap, d + 0.34);
    block(k, whitePilaster, 0, h + cap, 0, w * 0.42, 2.8, d * 0.42);
    k.box(slateChannel, 0, h + cap + 0.5, d * 0.215, w * 0.28, 1.25, 0.1);
  });
}

function facesForSite(
  site: Site,
): Partial<Record<SideKey, { road: RoadId; bays: BaySpec[]; canopy?: { style: Style; reach: number } }>> {
  const [name, , , , , , w, d] = site;
  switch (name) {
    case '海怡花園第三座':
      return {
        // N face cursor runs East -> West so shops appear West -> East looking south from Catchick St.
        N: {
          road: 'CAT',
          canopy: { style: offWhite, reach: 0.95 },
          bays: [
            { kind: 'shop', w: 3.2, name: '日本城 JHC', category: 'hardware', variant: 0, accent: 'jhc' },
            { kind: 'shop', w: 3.2, name: '24/7 FITNESS', category: 'clinic', variant: 0, accent: 'fit247' },
            {
              kind: 'shop',
              w: 4.4,
              name: 'OK便利店',
              category: 'convenience',
              brand: 'Circle K',
              variant: 0,
              accent: 'circlek',
            },
            { kind: 'golden-scene-corner', w: w - 10.8 },
          ],
        },
        W: {
          road: 'NTH',
          bays: [
            { kind: 'cinema-foyer', w: 6.2 },
            { kind: 'hvg-west-lobby', w: d - 6.2 },
          ],
        },
      };
    case '海怡花園第二座':
      return {
        N: {
          road: 'CAT',
          canopy: { style: offWhite, reach: 1.0 },
          bays: [
            { kind: 'shop', w: 2.8, name: '求知文具', category: 'stationer', variant: 0, accent: 'knowledge' },
            {
              kind: 'shop',
              w: 3.4,
              name: '中國銀行(香港)',
              category: 'bank',
              brand: 'Bank of China (Hong Kong)',
              variant: 0,
              accent: 'boc',
            },
            { kind: 'shop', w: 2.6, name: 'LMS 僱傭中心', category: 'estate-agent', variant: 1, accent: 'lms' },
            { kind: 'shop', w: w - 8.8, name: '家豐地產', category: 'estate-agent', variant: 0, accent: 'kafung' },
          ],
        },
      };
    case '海怡花園第一座':
      return {
        N: {
          road: 'CAT',
          canopy: { style: offWhite, reach: 0.95 },
          bays: [
            { kind: 'shop', w: 2.5, name: '靚靚玉器水晶店', category: 'general', variant: 1, accent: 'jade' },
            { kind: 'shop', w: 2.2, name: 'CE boutique', category: 'clothes', variant: 0, accent: 'ce' },
            { kind: 'shop', w: 2.4, name: '麗明手袋皮具公司', category: 'clothes', variant: 1, accent: 'laiming' },
            { kind: 'shop', w: 2.0, name: '青目眼鏡', category: 'pharmacy', variant: 0, accent: 'optical' },
            { kind: 'shop', w: w - 9.1, name: '維珍時尚坊', category: 'clothes', variant: 0, accent: 'virginia' },
          ],
        },
        E: {
          road: 'SAN',
          bays: [
            { kind: 'hvg-t1-lobby', w: 3.8 },
            { kind: 'shop', w: 3.5, name: '佳景物業', category: 'estate-agent', variant: 0, accent: 'kaking' },
            { kind: 'glaze', w: d - 7.3, surround: jadeYellow, frame: charcoal, panes: 2 },
          ],
        },
      };
    case '吉利樓':
      return {
        S: {
          road: 'CAT',
          canopy: { style: pale, reach: 0.85 },
          bays: [
            { kind: 'shop', w: 2.2, name: 'cyclingtown', category: 'hardware', variant: 1, accent: 'cycling' },
            { kind: 'shop', w: 2.2, name: '何國偉中醫', category: 'chinese-medicine', variant: 0, accent: 'tcm' },
            { kind: 'shop', w: 2.1, name: 'Salon Ziwei', category: 'hair', variant: 0, accent: 'ziwei' },
            { kind: 'shop', w: w - 6.5, name: 'APEX hair', category: 'hair', variant: 1, accent: 'apex' },
          ],
        },
      };
    case '吉祥樓':
      return {
        S: {
          road: 'CAT',
          canopy: { style: pale, reach: 0.55 },
          bays: [
            { kind: 'shop', w: 2.2, name: 'pawsbuddy', category: 'pet', variant: 0, accent: 'paws' },
            { kind: 'shop', w: 2.1, name: 'APPS', category: 'clothes', variant: 0, accent: 'apps' },
            { kind: 'shop', w: 2.2, name: '和記玻璃鏡業公司', category: 'hardware', variant: 0, accent: 'wokee' },
            { kind: 'shop', w: w - 6.5, name: '學研社', category: 'stationer', variant: 1, accent: 'stem' },
          ],
        },
        E: {
          road: 'SAN',
          bays: [
            { kind: 'glaze', w: d / 2, surround: stemBeige, frame: charcoal, panes: 2 },
            { kind: 'glaze', w: d / 2, surround: stemBeige, frame: charcoal, panes: 2 },
          ],
        },
      };
    case '華寶大廈':
      return {
        E: {
          road: 'SAN',
          bays: [
            { kind: 'glaze', w: 3.4, surround: offWhite, frame: charcoal, panes: 3, redStripe: true },
            { kind: 'shop', w: 4.6, name: 'GO24 FITNESS', category: 'clinic', variant: 0, accent: 'go24' },
            { kind: 'glaze', w: d - 8.0, surround: offWhite, frame: charcoal, panes: 3 },
          ],
        },
      };
    default:
      return {};
  }
}

function defaultSideFace(k: GeometryBuilder, length: number, podium: number, tiles: Style) {
  const count = Math.max(1, Math.ceil(length / 4.2));
  const bay = length / count;
  for (let i = 0; i < count; i++) {
    const ox = length * ((i + 0.5) / count - 0.5);
    k.box(i === 0 ? tiles : darkGlass, ox, 0.45, 0.04, bay - 0.28, 2.75, 0.09);
    k.box(grey, ox, 0.45, 0.1, 0.07, 2.75, 0.04);
    if (podium > 5.4) k.box(pane, ox, 4.9, 0.05, bay - 0.4, 1.5, 0.08);
  }
}

export function catchickStreetLot(k: GeometryBuilder, plots: Footprint[], site: Site): void {
  const [name, surveyId, h, , u, v, w, d, ry, podium, , wall, tile] = site;
  const { x, z } = atSmithfield(u, v);
  const y = terrainY(x, z) + 0.15;
  plots.push({ x, z, ry: SMITHFIELD.ry + ry, w, d, h, surveyId });
  const isHvg = name.startsWith('海怡花園');
  const podiumColor = isHvg ? '#e5e4df' : name === '華寶大廈' ? '#eae9e5' : wall;
  const faces = facesForSite(site);
  k.at(u, y, v, ry, () => {
    const tiles = paint(tile);
    block(k, { mat: 'concrete', c: hex(podiumColor) }, 0, -3.5, 0, w, podium + 3.5, d);
    if (name === '華寶大廈') {
      // Crisp 1-storey white concrete cornice rim & south wire rooftop fence clear of GO24 FITNESS fascia.
      k.box(offWhite, 0, 4.48, 0, w + 0.44, 0.36, d + 0.44);
      k.box(grey, 0, 4.86, d / 2 - 0.08, w - 0.4, 0.65, 0.05);
    }
    for (const key of ['S', 'N', 'E', 'W'] as const) {
      const across = key === 'S' || key === 'N';
      const length = across ? w : d;
      const half = (across ? d : w) / 2;
      const spec = faces[key];
      k.at(0, 0, 0, DIRECTION[key], () =>
        k.at(0, 0, half, 0, () => {
          if (isHvg && key === 'N') hvgPodiumFace(k, name, length, podium);
          if (spec) {
            buildFaceBays(k, length, spec.road, key, y, spec.bays, tiles, spec.canopy);
          } else if (name === '華寶大廈' && key === 'S') {
            // South service-alley wall of GO24 Fitness white podium: meter cabinet, conduit pipes, clerestory vents.
            k.box(offWhite, 0, -0.4, 0.02, length, 4.88, 0.1);
            k.box(grey, length * 0.26, 0.35, 0.14, 1.1, 1.65, 0.2);
            k.box(grey, -length * 0.1, 3.6, 0.1, length * 0.72, 0.08, 0.08);
            k.box(grey, -length * 0.1, 3.82, 0.1, length * 0.72, 0.06, 0.06);
            for (const vx of [-length * 0.28, 0, length * 0.26]) {
              k.box(pane, vx, 2.75, 0.08, 2.2, 0.72, 0.07);
              k.box(grey, vx, 2.75, 0.13, 0.06, 0.72, 0.04);
            }
          } else {
            defaultSideFace(k, length, podium, tiles);
          }
        }),
      );
    }
    if (isHvg) hvgTower(k, site);
    else if (name === '吉利樓') kelleyTower(k, site);
    else if (name === '吉祥樓') kutCheungTower(k, site);
    else if (name === '華寶大廈') wahPoTower(k, site);
  });
}
