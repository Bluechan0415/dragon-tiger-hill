/** Real named Lands Department buildings and bespoke waterfront landmarks for
 * Sai Ying Pun between Water Street (x=66) and Eastern Street (x=362), from
 * Connaught Road West (z=-301) south to Queen's Road West (z=-224).
 * Replaces every generic infill building in Zone 1 while preserving
 * Kwan Yick Phase III, Western Police Station, and Ki Ling Lane playground. */
import { Matrix4, SphereGeometry } from 'three/webgpu';

import { type GeometryBuilder, hex } from '../../core/geometry/geometry-builder';
import { along, clearOfStory } from '../../logic/shops';
import { solid, triQuad } from '../colliders';
import { groundY, KERB, roadName, roadsNear, terrainY } from '../layout';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { bays } from './shopfronts';
import { mass } from './western-civic';
import type { Plot } from './western-sites';

const glass = paint('#1f3c4e', 0.2, 0.5);
const blueGlass = paint('#2a5875', 0.16, 0.65);
const rail = metal('#8e9792');
const stoneCap = paint('#a99f8a');
const light = paint('#ffe5b3', 0.45, 0, 1.4);

const LANDMARK_SIGNS: Record<string, string> = {
  中聯辦: '中聯辦',
  香港萬怡酒店: '香港萬怡酒店',
  干諾豪庭第二座: '干諾豪庭',
  港島太平洋酒店: '港島太平洋酒店',
  星光商業中心: '星光商業中心',
  保柏中心: '保柏中心',
  'THE CONNAUGHT': 'THE CONNAUGHT',
  香港華大盛品酒店: '香港華大盛品酒店',
  臻蓺: '臻蓺',
  '藝里坊‧1號': '藝里坊‧1號',
  '藝里坊‧2號': '藝里坊‧2號',
  瑧蓺: '瑧蓺',
  華美達海景酒店: '華美達海景酒店',
};

// Fitted strictly inside the CRW–DVR, DVR–QRW, WAT–WES, WES–CEN (clear of Ki Ling Lane), and CEN–EAS lots.
// Format: [name, surveyId, h, levels, x, z, w, d, bearing, elevation, wall, trim, road?, side?]
const WATERFRONT_SITES: Plot[] = [
  // === WAT to WES (x=66..178) ===
  // North block (CRW to DVR) — west of Kwan Yick III (x=124..166). Courtyard Marriott & Modern Fast Food built bespoke below.
  ['昌寧大廈', '3240516584T20050430', 71.8, 22, 99.0, -287.5, 9.0, 17.5, Math.PI, 'rib', '#cfc6b6', '#697978'],
  ['天興大廈', '3242116543T20050430', 42.2, 14, 106.8, -287.5, 5.6, 15.0, 0, 'band', '#c8c1b4', '#7b5848', 'DVR', -1],
  ['偉景閣', '3237716559T20050430', 70.0, 22, 99.0, -268.0, 9.0, 6.0, 0, 'bay', '#dbd0bc', '#7b6356', 'DVR', -1],
  ['中聯辦', '3245016562T20050430', 138.2, 35, 117.0, -287, 13.0, 18.5, Math.PI, 'office', '#8fa8ba', '#2c485c'],

  // South block (DVR to QRW) — WAT to Western Police Station (x=148..173)
  [
    '香港華大盛品酒店',
    '3237216495T20050430',
    114.1,
    24,
    84.5,
    -233.2,
    10.6,
    7.4,
    3.01,
    'blade',
    '#cfc7b7',
    '#2f506e',
    'DVR',
    1,
  ],
  ['良基大廈', '3239216498T20050430', 75.1, 26, 97.5, -233.8, 11.8, 7.0, 3.01, 'bay', '#d9d0c0', '#81574c', 'DVR', 1],
  ['美利閣', '3240716496T20050430', 60.5, 21, 109.5, -235.6, 8.8, 7.0, 3.01, 'rib', '#dcd6c9', '#536b6c', 'DVR', 1],
  ['兆祥大廈', '3243716498T20050430', 62.2, 23, 121.0, -236.5, 11.0, 7.0, 3.01, 'band', '#cbbfa9', '#6e5245', 'DVR', 1],
  ['朝光大廈', '3244116463T20050430', 22.3, 9, 133.5, -238.8, 10.4, 7.4, 3.01, 'walk', '#d5c7b4', '#725c53', 'DVR', 1],
  ['麗安大廈', '3237116454T20050430', 70.3, 22, 110.5, -227.5, 9.6, 5.8, -0.32, 'rib', '#cfc7ba', '#5d6b6d'],
  ['臻蓺', '3237916537T20170223', 83.2, 24, 145.5, -238.8, 9.6, 8.4, 3.01, 'blade', '#9f9688', '#3c342e', 'DVR', 1],
  ['亞吉大廈', '3244016452T20181023', 98.1, 21, 123.5, -228.5, 10.6, 5.8, -0.32, 'blade', '#949899', '#383d40'],
  ['永勝樓', '3245216448T20050430', 51.5, 14, 137.0, -230.2, 11.0, 5.6, -0.25, 'walk', '#d8ceba', '#6f5c51'],

  // === WES to CEN (x=192..268) ===
  // CRW–DVR waterfront strip expanded into wider flat CRW–DVR corridor (z=-295.0, d=7.8..9.6).
  ['銀行大廈', '3257116576T20050430', 47.2, 16, 199.5, -295.8, 9.0, 6.2, 0, 'band', '#c8c4b7', '#5d686b', 'DVR', -1],
  [
    '干諾豪庭第一座',
    '3259716613T20050430',
    89.3,
    30,
    211.5,
    -295.8,
    12.2,
    7.2,
    0,
    'bay',
    '#e3d5c0',
    '#8d5b49',
    'DVR',
    -1,
  ],
  ['干諾豪庭第二座', '3263116612T20050430', 89.1, 30, 229.0, -295.2, 17.6, 8.8, Math.PI, 'bay', '#e3d5c0', '#8d5b49'],
  [
    '干諾豪庭第三座',
    '3266816610T20050430',
    89.3,
    30,
    248.0,
    -295.0,
    16.0,
    9.4,
    0,
    'bay',
    '#e3d5c0',
    '#8d5b49',
    'DVR',
    -1,
  ],
  [
    '通用商業大廈',
    '3269016600T20050430',
    54.9,
    22,
    261.5,
    -295.0,
    8.2,
    9.4,
    0,
    'office',
    '#b8bec0',
    '#4d6066',
    'DVR',
    -1,
  ],

  // DVR–QRW block west of Ki Ling Lane (x=192..220)
  [
    '明興大廈',
    '3257916550T20050430',
    35.7,
    12,
    197.5,
    -263.2,
    11.0,
    7.8,
    Math.PI,
    'walk',
    '#d4c9b8',
    '#686e6a',
    'DVR',
    1,
  ],
  [
    '正德大廈',
    '3260316549T20050430',
    50.0,
    17,
    211.0,
    -262.4,
    12.5,
    7.6,
    Math.PI,
    'band',
    '#c8c3b4',
    '#5c6b6d',
    'DVR',
    1,
  ],
  [
    '藝里坊‧1號',
    '3258316511T20190726',
    76.5,
    24,
    199.5,
    -251.5,
    13.0,
    9.2,
    -Math.PI / 2,
    'blade',
    '#5a5f63',
    '#2e3438',
    'WES',
    -1,
  ],
  ['藝里坊‧2號', '3260716498T20210804', 90.7, 23, 212.5, -251.5, 11.5, 9.2, 0, 'blade', '#5c6368', '#333b40'],
  ['金星大廈', '3256216468T20050430', 57.6, 22, 198.0, -240.6, 11.5, 8.2, 0, 'rib', '#d2cabd', '#775a4d', 'QRW', -1],
  ['威源大廈', '3258716466T20050430', 45.1, 16, 211.5, -240.6, 12.5, 8.2, 0, 'band', '#dcd3c3', '#6e7b77', 'QRW', -1],

  // DVR–QRW block east of Ki Ling Lane (x=235..265)
  [
    '東慈商業中心',
    '3263716542T20050430',
    78.9,
    22,
    241.5,
    -260.4,
    11.0,
    7.6,
    Math.PI,
    'office',
    '#aebac0',
    '#485d66',
    'DVR',
    1,
  ],
  [
    '桂昌大廈',
    '3267116546T20050430',
    56.3,
    19,
    255.0,
    -260.0,
    12.0,
    7.6,
    Math.PI,
    'rib',
    '#cbc2b5',
    '#765f52',
    'DVR',
    1,
  ],
  ['瑧蓺', '3264716510T20180830', 100.2, 25, 241.5, -250.2, 11.0, 9.2, 0, 'blade', '#8b7f71', '#3b332c'],
  [
    '啟時中心',
    '3269616521T20050430',
    63.6,
    27,
    256.5,
    -250.2,
    13.0,
    9.2,
    Math.PI / 2,
    'office',
    '#9fb0b8',
    '#3c5360',
    'CEN',
    1,
  ],
  [
    '堅寶商業大廈',
    '3260516470T20050430',
    57.5,
    21,
    228.0,
    -241.2,
    14.5,
    8.0,
    0,
    'office',
    '#b4bcc0',
    '#4a5a60',
    'QRW',
    -1,
  ],
  ['安泰大廈', '3265316466T20050430', 53.3, 18, 243.5, -240.2, 13.0, 8.2, 0, 'band', '#dfd5c6', '#835b4c', 'QRW', -1],
  ['源輝閣', '3267116519T20050430', 46.8, 14, 257.5, -239.5, 12.0, 8.5, 0, 'bay', '#d2c9b8', '#687670', 'QRW', -1],

  // === CEN to EAS (x=283..353) ===
  // CRW–DVR full-depth waterfront landmarks (d=10.2 strictly inside gap=11.9, CRW_S=-300.8..DVR_N=-288.9)
  // Facing south (+z) onto DVR so shopfronts are active on DVR while bespoke CRW lobbies face north (-z).
  [
    '港島太平洋酒店',
    '3272416605T20050430',
    100.4,
    28,
    290.5,
    -294.8,
    13.0,
    10.2,
    0,
    'office',
    '#89a7b3',
    '#274d5c',
    'DVR',
    -1,
  ],
  [
    '星光商業中心',
    '3275816595T20050430',
    117.5,
    38,
    305.5,
    -294.8,
    13.8,
    10.2,
    0,
    'blade',
    '#7d929c',
    '#2b3e4c',
    'DVR',
    -1,
  ],
  [
    '保柏中心',
    '3279016613T20050430',
    72.9,
    24,
    321.5,
    -294.8,
    14.0,
    10.2,
    0,
    'office',
    '#9db3be',
    '#1c537e',
    'DVR',
    -1,
  ],
  [
    'THE CONNAUGHT',
    '3281016605T20090602',
    95.6,
    26,
    336.0,
    -294.8,
    11.4,
    10.2,
    0,
    'blade',
    '#6f6c66',
    '#2e2925',
    'DVR',
    -1,
  ],
  ['錦群大廈', '3281516569T20050430', 70.2, 21, 348.5, -294.8, 10.2, 10.2, 0, 'band', '#cbc2b5', '#68594f', 'DVR', -1],

  // DVR–QRW block (x=284..352) shifted cleanly south of DVR_S = -264.1
  [
    '福星大廈',
    '3273016540T20140423',
    38.7,
    12,
    290.5,
    -258.6,
    11.5,
    9.0,
    -Math.PI / 2,
    'walk',
    '#d4c9b8',
    '#686e6a',
    'CEN',
    -1,
  ],
  [
    '光輝商業大廈',
    '3274716544T20050430',
    42.0,
    13,
    304.0,
    -258.6,
    12.0,
    9.0,
    Math.PI,
    'office',
    '#b3bcc0',
    '#485a62',
    'DVR',
    1,
  ],
  [
    '202中心',
    '3276616537T20050430',
    61.5,
    21,
    318.0,
    -258.6,
    12.5,
    9.0,
    Math.PI,
    'office',
    '#a4b2ba',
    '#384c56',
    'DVR',
    1,
  ],
  [
    '偉德大廈',
    '3278416542T20050430',
    51.7,
    17,
    332.5,
    -258.6,
    13.0,
    9.0,
    Math.PI,
    'band',
    '#dcd3c4',
    '#725d52',
    'DVR',
    1,
  ],
  [
    '帝國大廈',
    '3284416539T20050430',
    33.5,
    10,
    347.0,
    -258.6,
    12.5,
    9.0,
    Math.PI,
    'walk',
    '#d0c6b5',
    '#5e6561',
    'DVR',
    1,
  ],

  [
    '寶豐大廈',
    '3272316521T20050430',
    68.1,
    22,
    290.5,
    -248.2,
    11.5,
    9.0,
    -Math.PI / 2,
    'rib',
    '#e0d6c6',
    '#8a5d4b',
    'CEN',
    -1,
  ],
  ['永利大廈', '3276016518T20050430', 55.6, 21, 304.0, -248.2, 12.0, 9.0, 0, 'band', '#d3c8b8', '#687470'],
  ['薈臻', '3278516488T20141230', 84.4, 26, 318.0, -248.2, 12.5, 9.0, 0, 'blade', '#7f898f', '#323c42'],
  ['海安商業大廈', '3280116489T20050430', 52.4, 20, 332.5, -248.2, 13.0, 9.0, 0, 'office', '#aeb7ba', '#495a61'],
  ['WE酒店', '3284016495T20161114', 88.4, 26, 347.0, -248.2, 12.5, 9.0, 0, 'blade', '#768894', '#2e3e4a'],

  ['梅芳大廈', '3280116541T20050430', 42.7, 14, 290.5, -237.8, 11.5, 9.0, 0, 'walk', '#ddd2bf', '#755e50', 'QRW', -1],
  ['聯德大廈', '3282716540T20050430', 42.0, 14, 304.0, -237.8, 12.0, 9.0, 0, 'band', '#ccc3b4', '#5c6b69', 'QRW', -1],
  ['昌桂大廈', '3277016475T20050430', 23.0, 6, 318.0, -237.8, 12.5, 9.0, 0, 'walk', '#e1d6c5', '#7f5e4e', 'QRW', -1],
  ['和益大廈', '3279116461T20050430', 72.8, 25, 332.5, -237.8, 13.0, 9.0, 0, 'bay', '#d6cdc0', '#5e7272', 'QRW', -1],
  [
    '華美達海景酒店',
    '3283116456T20120220',
    117.6,
    30,
    347.0,
    -237.8,
    12.5,
    9.0,
    0,
    'blade',
    '#b8aba0',
    '#7a2c2b',
    'QRW',
    -1,
  ],
];

/** Bespoke Liaison Office rooftop sphere crown, echoing its iconic waterfront silhouette. */
function liaisonCrown(k: GeometryBuilder, w: number, d: number, h: number) {
  const crown = paint('#b9cad6', 0.3, 0.55);
  const darkBlue = metal('#27475e', 0.25, 0.65);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mass(k, crown, sx * (w * 0.34), h, sz * (d * 0.32), 2.1, 7.2, 2.1);
    }
  }
  mass(k, darkBlue, 0, h + 2.8, 0, w * 0.72, 1.4, d * 0.66);
  const r = 3.2;
  k.add(paint('#5887a8', 0.22, 0.72), new SphereGeometry(r, 16, 12), new Matrix4().makeTranslation(0, h + 6.4, 0));
  solid(k, 0, h + 3.6, 0, 4.5, 5.7, 4.5);
}

/** Colorful geometric street-art mural podium panels for One/Two ArtLane (藝里坊). */
function artLaneMural(k: GeometryBuilder, w: number, d: number) {
  const palette = ['#d9613c', '#2e8b7d', '#e8b339', '#4f73a8', '#c8506e', '#e8d8bd'];
  const n = Math.max(4, Math.floor(w / 2.2));
  const cw = (w - 0.8) / n;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + 0.4 + (i + 0.5) * cw;
      k.box(
        paint(palette[(i + (s > 0 ? 0 : 2)) % palette.length], 0.7, 0.05),
        px,
        0.6,
        s * (d / 2 + 0.08),
        cw - 0.08,
        3.6,
        0.14,
      );
      k.box(paint(palette[(i + 3) % palette.length], 0.7, 0.05), px, 4.2, s * (d / 2 + 0.08), cw - 0.08, 2.1, 0.14);
    }
  }
}

function groundBays(k: GeometryBuilder, site: Plot, rise: number, skipSign = false) {
  const [name, , , , sx, , w, , ry, , , tile, street, side] = site;
  const trim = paint(tile);
  const sign = skipSign ? undefined : LANDMARK_SIGNS[name];
  const liveShops = sx >= 278 && sx <= 360;
  const count = street ? Math.max(1, Math.round(w / 4.2)) : 1;
  const span = w / count;
  let canopyY = 4.53;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * span - w / 2;
    const left = k.world(u - span * 0.45, 0, 0.12);
    const mid = k.world(u, 0, 0.12);
    const right = k.world(u + span * 0.45, 0, 0.12);
    const floor = Math.max(groundY(left[0], left[2]), groundY(mid[0], mid[2]), groundY(right[0], right[2])) - mid[1];
    canopyY = Math.max(canopyY, floor + 4.42);
    const n = street && roadsNear(mid[0], mid[2], 22).find((p) => roadName(p.road, p.i).id === street);
    if (street && n && side && n.side === side && clearOfStory(mid[0], mid[2]) && Math.abs(floor) < 1.5) {
      bays.push({
        road: street,
        side,
        at: along(street, mid[0], mid[2]),
        x: mid[0],
        y: mid[1] + floor,
        z: mid[2],
        ry,
        width: span,
        paint: tile,
        surveyOnly: !liveShops,
        awning: i % 2 ? tile : undefined,
      });
    } else {
      const width = Math.max(1.2, Math.min(4.8, span - 0.34));
      mass(k, glass, u, floor - 0.25, 0.068, width, 3.65, 0.14);
      for (const j of [-0.46, -0.22, 0, 0.22, 0.46]) k.box(rail, u + width * j, floor, 0.14, 0.072, 3.45, 0.08);
      mass(k, trim, u, floor + 3.35, 0.16, width, 0.75, 0.24);
      k.box(light, u, floor + 3.28, 0.19, Math.max(0.8, width - 0.14), 0.055, 0.11);
    }
  }
  if (rise > 6.5) {
    k.box(blueGlass, 0, canopyY + 0.3, 0.08, Math.max(1.0, w - 0.44), Math.max(0.2, rise - canopyY - 0.47), 0.18);
    for (let x = 0.65 - w / 2; x < w / 2; x += 1.45)
      k.box(rail, x, canopyY + 0.27, 0.22, 0.09, Math.max(0.2, rise - canopyY - 0.27), 0.18);
  }
  mass(k, trim, 0, canopyY, 0.42, w, 0.27, 0.94);
  k.box(light, 0, canopyY - 0.06, 0.68, Math.max(0.8, w - 0.46), 0.075, 0.12);
  if (sign) {
    const bw = Math.max(2.6, Math.min(w - 0.4, 8.6));
    nameBoard(k, sign, 0, canopyY + 0.62, 0.56, bw, 1.05);
  }
}

/** Bespoke dual-front CRW lobby & porte-cochère on the north side of CEN–EAS waterfront towers. */
function crwLobbyFront(k: GeometryBuilder, name: string, w: number, d: number, tile: string) {
  const trim = paint(tile);
  const bronze = metal('#3d362e', 0.38, 0.58);
  const silver = metal('#adb8bd', 0.32, 0.68);
  k.at(0, 0, -d / 2, Math.PI, () => {
    const hotel = name === '港島太平洋酒店' || name === 'THE CONNAUGHT';
    const canopyMat = name === 'THE CONNAUGHT' ? bronze : name === '星光商業中心' ? silver : trim;
    k.box(name === '保柏中心' ? blueGlass : glass, 0, 0.1, 0.06, w - 1.4, hotel ? 7.6 : 4.2, 0.14);
    for (let mx = -w / 2 + 1.6; mx <= w / 2 - 1.6; mx += 2.4) {
      k.box(canopyMat, mx, 0.1, 0.13, 0.14, hotel ? 7.6 : 4.2, 0.16);
    }
    const cw = hotel ? Math.min(w - 0.8, 9.6) : w - 0.4;
    const cd = hotel ? 1.8 : 1.1;
    mass(k, canopyMat, 0, 4.35, cd / 2, cw, 0.32, cd);
    if (hotel) {
      for (const sx of [-cw * 0.38, cw * 0.38]) mass(k, canopyMat, sx, 0, cd - 0.25, 0.28, 4.35, 0.28);
    }
    k.box(light, 0, 4.28, cd * 0.65, cw - 0.8, 0.07, 0.14);
    const sign = LANDMARK_SIGNS[name];
    if (sign) nameBoard(k, sign, 0, 5.15, cd * 0.72, Math.min(w - 0.6, 8.2), 1.05);
  });
}

function buildWaterfrontSite(k: GeometryBuilder, site: Plot, plots: Footprint[]) {
  const [name, surveyId, h, levels, x, z, w, d, ry, kind, wall, tile] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const isCenEasWaterfront =
    name === '港島太平洋酒店' ||
    name === '星光商業中心' ||
    name === '保柏中心' ||
    name === 'THE CONNAUGHT' ||
    name === '錦群大廈';
  plots.push({ x, z, w, d, ry, h, surveyId });
  k.at(x, base, z, ry, () => {
    const stone = paint(wall);
    const trim = paint(tile);
    const office = kind === 'office' || kind === 'blade';
    const old = kind === 'walk' || kind === 'band';
    const plinth = name === '中聯辦' ? 14.0 : office ? 8.8 : 4.85;
    let lift = Math.max(0, terrainY(x, z) - base);
    for (const dx of [-w / 2, w / 2])
      for (const dz of [-d / 2, d / 2]) {
        const [a, , b] = k.world(dx, 0, dz);
        lift = Math.max(lift, terrainY(a, b) - base);
      }
    const rise = Math.min(h - 3.6, Math.max(plinth, lift + 1));
    const floors = Math.max(1, levels - Math.round(rise / Math.max(2.6, h / levels)));
    const pitch = (h - rise) / floors;

    mass(k, { mat: 'concrete', c: hex(wall) }, 0, -14, 0, w, rise + 14, d);
    k.at(0, 0, d / 2, 0, () => groundBays(k, site, rise, isCenEasWaterfront));
    if (isCenEasWaterfront) crwLobbyFront(k, name, w, d, tile);

    // Side-wall ground glazing on corner & landmark towers so side alleys never show blank grey walls.
    if (
      name === '202中心' ||
      name === '華美達海景酒店' ||
      name === 'WE酒店' ||
      name === '薈臻' ||
      name === '錦群大廈'
    ) {
      for (const s of [-1, 1]) {
        k.box(glass, s * (w / 2 + 0.04), 0.25, 0, 0.12, 3.8, Math.max(2.4, d - 2.6));
        mass(k, trim, s * (w / 2 + 0.14), 4.2, 0, 0.28, 0.28, d - 1.2);
      }
    }

    const columns = Math.max(2, Math.round(w / (office ? 1.65 : old ? 2.35 : 2.75)));
    const cell = w / columns;
    mass(
      k,
      fac(
        hex(wall),
        0.22,
        0.68,
        0,
        cell,
        pitch,
        cell * (office ? 0.93 : old ? 0.8 : 0.68),
        pitch * (office ? 0.76 : 0.52),
      ),
      0,
      rise,
      0,
      w,
      h - rise,
      d,
    );

    if (name === '藝里坊‧1號' || name === '藝里坊‧2號') {
      artLaneMural(k, w, d);
    }

    // Architectural mullions / bay projections kept flush on slim lots so pavements stay clear.
    const slim = d < 4.5;
    for (const side of [-1, 1]) {
      k.at(0, rise, (side * d) / 2, side < 0 ? Math.PI : 0, () => {
        if (office || kind === 'rib') {
          for (let j = 0; j <= columns; j++) {
            k.box(
              trim,
              ((j - columns / 2) * (w - 0.24)) / columns,
              0,
              slim ? 0.04 : 0.08,
              office ? 0.11 : 0.2,
              h - rise,
              slim ? 0.09 : 0.2,
            );
          }
        }
        if (kind === 'bay' && !slim) {
          for (const s of [-1, 1]) {
            const dx = s * w * 0.26;
            const span = w * 0.28;
            mass(
              k,
              fac(hex(wall), 0.26, 0.64, 0, span / 2, pitch, span * 0.42, pitch * 0.6),
              dx,
              0,
              0.18,
              span,
              h - rise,
              0.42,
            );
          }
        }
        if (old || name === '保柏中心' || name === '星光商業中心') {
          for (let i = 0; i < floors; i += name === '保柏中心' ? 1 : 3) {
            k.box(trim, 0, i * pitch, 0.07, w, name === '保柏中心' ? 0.26 : 0.18, slim ? 0.1 : 0.22, 'n');
          }
        }
      });
    }

    mass(k, trim, 0, h, 0, w + (slim ? 0.1 : 0.3), 0.48, d + (slim ? 0.1 : 0.3));
    if (name === '中聯辦') {
      liaisonCrown(k, w, d, h);
    } else if (name === '港島太平洋酒店') {
      mass(k, paint('#d8d2c7'), 0, h + 0.48, 0, w * 0.88, 2.2, d * 0.72);
      mass(k, blueGlass, 0, h + 2.68, 0, w * 0.64, 1.8, d * 0.56);
    } else if (name === 'THE CONNAUGHT') {
      const gold = metal('#b89a64', 0.35, 0.65);
      mass(k, paint('#2e2925'), 0, h + 0.48, 0, w + 0.2, 1.6, d + 0.2);
      mass(k, gold, 0, h + 2.08, 0, w * 0.82, 0.32, d * 0.82);
    } else if (name === '202中心' || name === 'WE酒店' || name === '薈臻') {
      mass(k, metal('#8fa1aa', 0.35, 0.55), 0, h + 0.48, 0, w * 0.78, 1.8, d * 0.68);
      mass(k, trim, 0, h + 2.28, 0, w * 0.5, 1.4, d * 0.48);
    } else {
      mass(k, stone, 0, h + 0.48, 0, Math.min(6.4, w * 0.38), old ? 1.8 : 2.8, Math.min(d * 0.65, 5.2));
    }
    if (name === '華美達海景酒店' || name === '星光商業中心') {
      mass(k, stoneCap, 0, h + 0.48, 0, w * 0.85, 1.4, d * 0.72);
    }
  });
}

/** Bespoke Courtyard by Marriott Hong Kong (香港萬怡酒店, 167 Connaught Rd W)
 * at the SE corner of Water Street × Connaught Road West (x=62.5..83.5, z=-297..-279). */
function courtyardMarriott(k: GeometryBuilder, plots: Footprint[]) {
  const x = 73.0;
  const z = -288.0;
  const w = 21.0;
  const d = 18.0;
  const h = 92.5;
  const base = groundY(x, z);
  const champagne = paint('#dfd3bf', 0.65, 0.08);
  const bronze = metal('#473b33', 0.38, 0.55);
  const curtain = paint('#2a4658', 0.14, 0.72);
  const lobbyGlass = paint('#365a6c', 0.18, 0.5);
  const stonePlinth = paint('#c7baa4', 0.78, 0.04);
  plots.push({ x, z, w, d, ry: 0, h, surveyId: '3234916561T20050430' });
  k.at(x, base, z, 0, () => {
    // 3-storey stone & dark-bronze podium (11.2 m).
    mass(k, stonePlinth, 0, -4, 0, w, 15.2, d);
    mass(k, bronze, 0, 11.2, 0, w + 0.5, 0.65, d + 0.5);
    // Double-height harbour-facing entrance & porte-cochère canopy facing CRW (-z).
    k.at(0, 0, -d / 2, Math.PI, () => {
      k.box(lobbyGlass, 0, 0, 0.06, w - 2.6, 8.8, 0.16);
      for (let mx = -8.4; mx <= 8.4; mx += 2.8) k.box(bronze, mx, 0, 0.14, 0.16, 9.0, 0.18);
      // Porte-cochère canopy.
      mass(k, bronze, 0, 4.35, 1.35, 12.6, 0.34, 2.7);
      for (const sx of [-5.2, 5.2]) mass(k, bronze, sx, 0, 2.35, 0.32, 4.35, 0.32);
      for (let lx = -4.2; lx <= 4.2; lx += 2.1) k.box(light, lx, 4.28, 1.35, 0.45, 0.07, 0.45);
      nameBoard(k, '香港萬怡酒店', 0, 5.15, 2.68, 9.2, 1.15);
    });
    // Corner glazing & side lobby windows facing Water St (-x) and Chiu Kwong St (+x) with bronze mullions.
    for (const s of [-1, 1]) {
      k.box(lobbyGlass, s * (w / 2 + 0.05), 0.2, 0, 0.12, 8.4, d - 3.6);
      for (const hy of [4.4, 7.6]) k.box(bronze, s * (w / 2 + 0.12), hy, 0, 0.18, 0.24, d - 2.0);
      for (let mz = -(d / 2 - 2.4); mz <= d / 2 - 2.4; mz += 2.4) {
        k.box(bronze, s * (w / 2 + 0.12), 0.2, mz, 0.18, 8.4, 0.14);
      }
    }
    // Stepped 25-storey modern curtain-wall glass & champagne-stone tower.
    const tw = w - 1.6;
    const td = d - 2.0;
    const towerH = h - 11.85;
    mass(k, fac(hex('#dcd0bc'), 0.18, 0.72, 0, 1.85, 3.25, 1.55, 2.55), 0, 11.85, 0, tw, towerH, td);
    // Broad vertical harbour-facing blue-grey glass curtain bays & champagne stone fins.
    for (const s of [-1, 1]) {
      k.box(curtain, 0, 12.0, s * (td / 2 + 0.05), tw - 5.4, towerH - 2.2, 0.14);
      for (let fx = -6.0; fx <= 6.0; fx += 2.4) {
        k.box(bronze, fx, 12.0, s * (td / 2 + 0.12), 0.14, towerH - 2.2, 0.18);
      }
      for (let fy = 15.25; fy < h - 2; fy += 3.25) {
        k.box(bronze, 0, fy, s * (td / 2 + 0.11), tw - 5.4, 0.16, 0.14);
      }
      for (const sx of [-1, 1]) {
        mass(k, champagne, sx * (tw / 2 - 1.35), 11.85, s * (td / 2 - 0.1), 2.7, towerH, 0.55);
      }
      // Transfer floor band halfway up the tower.
      mass(k, bronze, 0, 48.0, s * (td / 2 + 0.08), tw + 0.2, 0.75, 0.3);
    }
    // Architectural stepped rooftop crown + penthouse plant room.
    mass(k, bronze, 0, h, 0, tw + 0.4, 1.15, td + 0.4);
    mass(k, champagne, 0, h + 1.15, 0, tw * 0.62, 3.2, td * 0.58);
  });
}

/** Realistic 1970s HK tenement block housing Modern Fast Food Restaurant (摩登快餐廳,
 * 168–170 Connaught Rd W) strictly between Kwan Yick II and Water Street west walk. */
function modernFastFoodBlock(k: GeometryBuilder, plots: Footprint[]) {
  const x = 40.2;
  const z = -283.5;
  const w = 6.2;
  const d = 19.0;
  const h = 42.0;
  const ry = 0.26;
  const base = groundY(x, z);
  const creamTile = paint('#e4dcc9', 0.8, 0.04);
  const jadeTrim = paint('#2f6d5c', 0.65, 0.06);
  const retroRed = paint('#96281f', 0.55, 0.08);
  plots.push({ x, z, w, d, ry, h });
  k.at(x, base, z, ry, () => {
    // 14-storey composite residential block above tiled podium.
    mass(k, creamTile, 0, -4, 0, w, 8.8, d);
    mass(k, fac(hex('#e3dac6'), 0.24, 0.66, 0, 2.05, 2.85, 1.38, 1.58), 0, 4.8, 0, w, h - 4.8, d);
    for (let fy = 7.6; fy < h; fy += 5.7) {
      mass(k, jadeTrim, 0, fy, 0, w + 0.16, 0.24, d + 0.16);
    }
    // Retro ground-floor cha chaan teng storefront facing Water St (+x) & CRW (-z) (tenant sign mounted by shopfronts).
    k.at(w / 2, 0, -1.5, Math.PI / 2, () => {
      k.box(retroRed, 0, 0, 0.05, 10.6, 1.1, 0.12);
      k.box(light, 0, 1.1, 0.05, 10.2, 2.1, 0.12);
      for (let mx = -4.8; mx <= 4.8; mx += 2.4) k.box(rail, mx, 0.1, 0.13, 0.09, 3.15, 0.1);
      mass(k, jadeTrim, 0, 3.25, 0.42, 11.4, 0.26, 0.92);
    });
    k.at(0, 0, -d / 2, Math.PI, () => {
      k.box(retroRed, 0, 0, 0.05, w - 0.6, 1.1, 0.12);
      k.box(light, 0, 1.1, 0.05, w - 0.8, 2.0, 0.12);
      mass(k, jadeTrim, 0, 3.2, 0.36, w + 0.1, 0.24, 0.78);
    });
    mass(k, jadeTrim, 0, h, 0, w + 0.24, 0.42, d + 0.24);
    mass(k, creamTile, 0, h + 0.42, -2.5, 3.4, 2.1, 4.6);
  });
}

/** 311–329 Des Voeux Road West shophouses including corner NOC Coffee at Chiu Kwong St. */
function dvrWaterfrontRow(k: GeometryBuilder, plots: Footprint[]) {
  const z = -267.8;
  const d = 5.4;
  // 325–329 DVR: 8-storey HK tong lau with tiled ground shopfronts.
  plots.push({ x: 72.0, z, w: 10.0, d, ry: 0, h: 28.0 });
  k.at(72.0, groundY(72.0, z + d / 2), z, 0, () => {
    const stone = paint('#ddd2bf', 0.82, 0.03);
    const trim = paint('#5d6e68', 0.7, 0.05);
    mass(k, stone, 0, -4, 0, 10.0, 8.6, d);
    mass(k, fac(hex('#ddd2bf'), 0.28, 0.64, 0, 2.5, 2.9, 1.68, 1.62), 0, 4.6, 0, 10.0, 23.4, d);
    k.at(0, 0, d / 2, 0, () => {
      for (const sx of [-2.4, 2.4]) {
        k.box(glass, sx, 0.1, 0.05, 4.2, 3.4, 0.12);
        k.box(light, sx, 3.55, 0.45, 4.0, 0.08, 0.1);
      }
      mass(k, trim, 0, 3.65, 0.45, 10.0, 0.24, 0.96);
    });
    mass(k, trim, 0, 28.0, 0, 10.2, 0.4, d + 0.2);
  });

  // 311–321 DVR corner shophouse: minimalist white concrete & timber NOC Coffee cafe.
  plots.push({ x: 81.4, z, w: 7.4, d, ry: 0, h: 26.0 });
  k.at(81.4, groundY(81.4, z + d / 2), z, 0, () => {
    const white = paint('#e8e6e0', 0.78, 0.02);
    const charcoal = paint('#2a2d30', 0.6, 0.12);
    const oak = paint('#b28356', 0.8, 0.02);
    mass(k, white, 0, -4, 0, 7.4, 8.5, d);
    mass(k, fac(hex('#e3dfd7'), 0.22, 0.68, 0, 2.45, 2.85, 1.65, 1.55), 0, 4.5, 0, 7.4, 21.5, d);
    k.at(0, 0, d / 2, 0, () => {
      k.box(glass, 0, 0.1, 0.05, 6.6, 3.4, 0.12);
      k.box(oak, -2.1, 0.1, 0.1, 0.22, 3.4, 0.14);
      k.box(oak, 2.1, 0.1, 0.1, 0.22, 3.4, 0.14);
      mass(k, charcoal, 0, 3.55, 0.42, 7.5, 0.28, 0.88);
      nameBoard(k, 'NOC COFFEE', 0, 4.18, 0.46, 5.2, 0.82);
    });
    k.at(7.4 / 2, 0, 0, Math.PI / 2, () => {
      k.box(glass, 0, 0.1, 0.05, d - 1.2, 3.4, 0.12);
      mass(k, charcoal, 0, 3.55, 0.36, d + 0.1, 0.26, 0.74);
    });
    mass(k, charcoal, 0, 26.0, 0, 7.6, 0.38, d + 0.2);
  });
}

/** Chiu Kwong Street (朝光街, x=89.5) connecting CRW to DVR cleanly between Courtyard
 * Marriott / NOC Coffee and Cheung Ling Mansion, plus the rear service lane (z=-274.5). */
function chiuKwongStreet(k: GeometryBuilder) {
  const tarmac = paint('#363b3e', 0.9, 0.02);
  const kerb = paint('#b9b6ac', 0.86, 0.02);
  const dash = paint('#ebe9df', 0.8, 0);
  const darkMetal = metal('#24282b', 0.5, 0.5);
  const redLamp = paint('#ff2e1f', 0.4, 0, 4.5);
  const amberLamp = paint('#ffa51e', 0.4, 0, 4.0);
  const greenLamp = paint('#2be06c', 0.4, 0, 4.0);

  const z0 = -300.8;
  const y0 = 3.6 + KERB + 0.016;
  const z1 = -263.4;
  const y1 = 4.4 + KERB + 0.016;
  const cx = 89.5;
  const hw = 2.6;
  const sw = 1.4;

  // Flush sloped asphalt carriageway with matching upward collision quad.
  k.sheet(tarmac, [cx - hw, y0, z0], [cx + hw, y0, z0], [cx + hw, y1, z1], [cx - hw, y1, z1]);
  triQuad([cx - hw, y0, z0], [cx + hw, y0, z0], [cx + hw, y1, z1], [cx - hw, y1, z1]);
  // Solid skirt underneath edges down to seabed level so zero floating edge is visible.
  k.sheet(
    kerb,
    [cx - hw - sw, y0 - 0.6, z0],
    [cx - hw - sw, y1 - 0.6, z1],
    [cx - hw - sw, y1 + 0.04, z1],
    [cx - hw - sw, y0 + 0.04, z0],
  );
  k.sheet(
    kerb,
    [cx + hw + sw, y1 - 0.6, z1],
    [cx + hw + sw, y0 - 0.6, z0],
    [cx + hw + sw, y0 + 0.04, z0],
    [cx + hw + sw, y1 + 0.04, z1],
  );
  // Flanking sidewalks.
  for (const s of [-1, 1]) {
    const a = s < 0 ? cx - hw - sw : cx + hw;
    const b = s < 0 ? cx - hw : cx + hw + sw;
    k.sheet(kerb, [a, y0 + 0.04, z0], [b, y0 + 0.04, z0], [b, y1 + 0.04, z1], [a, y1 + 0.04, z1]);
    triQuad([a, y0 + 0.04, z0], [b, y0 + 0.04, z0], [b, y1 + 0.04, z1], [a, y1 + 0.04, z1]);
  }
  // Centre dashes & stop bars.
  for (let i = 0; i < 6; i++) {
    const t0 = (i + 0.2) / 6;
    const t1 = (i + 0.65) / 6;
    const az = z0 + (z1 - z0) * t0;
    const bz = z0 + (z1 - z0) * t1;
    const ay = y0 + (y1 - y0) * t0 + 0.008;
    const by = y0 + (y1 - y0) * t1 + 0.008;
    k.sheet(dash, [cx - 0.08, ay, az], [cx + 0.08, ay, az], [cx + 0.08, by, bz], [cx - 0.08, by, bz]);
  }
  // Rear service lane connecting Water St east kerb (62.5) to Chiu Kwong St (86.9) at z=-274.5.
  const tLane = (-274.5 - z0) / (z1 - z0);
  const yLane = y0 + (y1 - y0) * tLane;
  k.sheet(tarmac, [62.5, yLane, -276.3], [86.9, yLane, -276.3], [86.9, yLane, -272.7], [62.5, yLane, -272.7]);
  triQuad([62.5, yLane, -276.3], [86.9, yLane, -276.3], [86.9, yLane, -272.7], [62.5, yLane, -272.7]);

  // Traffic signals at both ends of Chiu Kwong Street (CRW & DVR).
  for (const [tx, ty, tz, ry] of [
    [86.1, y0, -300.2, Math.PI],
    [92.9, y1, -264.0, 0],
  ] as const) {
    k.at(tx, ty, tz, ry, () => {
      mass(k, darkMetal, 0, 0, 0, 0.16, 4.4, 0.16);
      k.box(darkMetal, 0, 3.25, 0.12, 0.34, 1.0, 0.2);
      k.box(redLamp, 0, 4.0, 0.23, 0.16, 0.16, 0.04);
      k.box(amberLamp, 0, 3.74, 0.23, 0.16, 0.16, 0.04);
      k.box(greenLamp, 0, 3.48, 0.23, 0.16, 0.16, 0.04);
    });
  }
}

export function saiYingPunWaterfront(k: GeometryBuilder, plots: Footprint[]) {
  for (const site of WATERFRONT_SITES) buildWaterfrontSite(k, site, plots);
  courtyardMarriott(k, plots);
  modernFastFoodBlock(k, plots);
  dvrWaterfrontRow(k, plots);
  chiuKwongStreet(k);
}
