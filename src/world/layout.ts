import KDBush from 'kdbush';
import { createNoise2D } from 'simplex-noise';
/**
 * The "survey" of the game world: streets, campus terraces and terrain.
 *
 * It is a compressed but faithful cross-section of the real place. North is -Z.
 * Walk south from Victoria Harbour and you cross Connaught Road West, the tram
 * lines on Des Voeux Road West, Queen's Road West, the ladder streets of Sai
 * Ying Pun, Pok Fu Lam / Bonham Road, the HKU terraces, and finally climb
 * Hatton Road to Pinewood Battery on Lung Fu Shan (Dragon Tiger Hill).
 */
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';

import { clamp, lerp, rng, smooth } from '../core/rng';
import { fromPraya } from './praya';
import { fromSmithfield, KET_EXITS, smithfieldPoint } from './smithfield';

// Add 123 terrain cells at the original pitch so the school terraces and steps
// stay on their surveyed triangles when the eastern boundary moves.
export const BOUNDS = { minX: -764, maxX: 520 + 123 * (1284 / 395), minZ: -342, maxZ: 460 };
export const SIZE = { x: BOUNDS.maxX - BOUNDS.minX, z: BOUNDS.maxZ - BOUNDS.minZ };
export const SEA_Y = 0.6;
/** Where the playable map stops: at the road closures, and a little way out over the harbour. The drawn ground goes on. */
export const EDGE = { minX: -728, maxX: 864, minZ: -510, maxZ: 444 };
/** Metres outside the playable map, negative inside it. */
export const beyond = (x: number, z: number) => Math.max(EDGE.minX - x, x - EDGE.maxX, EDGE.minZ - z, z - EDGE.maxZ);

// Number, centre x, width and reach north of the wholesale market.
export const MARKET_PIERS = [
  [1, -154, 12, 22],
  [2, -52, 13, 25],
  [3, 28, 14, 24],
  [4, 64, 12, 24],
] as const;
/** K-Farm's raised beds run parallel to the timber boardwalk. */
export const K_FARM = {
  x: -438,
  angle: Math.atan(0.986),
  rows: [-45, -32, -19, -6, 7, 20, 33, 46],
  inset: 15.62,
} as const;
const COASTLINE: [number, number][] = [
  [-764, -20],
  [-730, -25],
  [-700, -30],
  [-660, -34],
  [-622, -36],
  [-608, -42],
  [-567, -82],
  [-530, -115],
  [-466, -179],
  [-423, -221],
  [-382, -261],
  [-334, -308],
  [-270, -330],
  [-200, -342],
];
/** Northern seawall coordinate (north is negative z) curving along Belcher Bay and the WHC/Sun Yat Sen headland. */
export function coastZ(x: number) {
  if (x <= COASTLINE[0][0]) return COASTLINE[0][1];
  if (x < -200) {
    for (let i = 0; i < COASTLINE.length - 1; i++) {
      const [x0, z0] = COASTLINE[i];
      const [x1, z1] = COASTLINE[i + 1];
      if (x <= x1) return lerp(z0, z1, (x - x0) / (x1 - x0));
    }
  }
  if (x <= -180) return lerp(-342, -398, (x + 200) / 20);
  if (x <= 136) return lerp(-398, -450, (x + 180) / 316);
  if (x <= 467) return -450;
  if (x <= 675) return lerp(-450, -405, (x - 467) / 208);
  if (x < 695) return lerp(-405, -342, (x - 675) / 20);
  return -342;
}
/** Foot of the hillside south of the flat Kennedy Town coastal basin. */
const TOE_LINE: [number, number][] = [
  [-660, 145],
  [-580, 135],
  [-520, 110],
  [-446, 72],
  [-401, 0],
  [-355, -65],
  [-325, -135],
  [-295, -195],
];
export function toeZ(x: number) {
  if (x <= TOE_LINE[0][0]) return TOE_LINE[0][1];
  for (let i = 0; i < TOE_LINE.length - 1; i++) {
    const [x0, z0] = TOE_LINE[i];
    const [x1, z1] = TOE_LINE[i + 1];
    if (x <= x1) return lerp(z0, z1, (x - x0) / (x1 - x0));
  }
  return TOE_LINE[TOE_LINE.length - 1][1];
}
/** Belcher Bay Park sits between Shing Sai Road, Praya Kennedy Town, Sai Cheung Street North and Sands Street. */
export function inBelcherBayPark(x: number, z: number) {
  const { u, v } = fromPraya(x, z);
  if (u < -79 || u > 63 || v < -49 || v > -11) return false;
  // Both side streets run inland. The park is east of Sands and west of Sai Cheung.
  return roadsNear(x, z, 18).every(
    ({ road: r, d, side }) => d > verge(r) && (r.id !== 'SAN' || side < 0) && (r.id !== 'SCH' || side > 0),
  );
}

type P = [x: number, z: number, y: number];
interface RoadDef {
  id: string;
  name: string;
  zh: string;
  hw: number;
  walk: number;
  lanes: 1 | 2 | 4;
  pts: P[];
  elevated?: boolean;
  oneWay?: boolean;
  tram?: boolean;
  hill?: boolean;
}

const WHITTY_TRAM_Z = -215.5;
const DEFS: RoadDef[] = [
  {
    id: 'CRW',
    name: 'Connaught Road West',
    zh: '干諾道西',
    hw: 8,
    walk: 3.2,
    lanes: 4,
    pts: [
      smithfieldPoint(-153, -43, 3.6),
      smithfieldPoint(-111, -43, 3.6),
      smithfieldPoint(-60, -43, 3.6),
      [-599, -25, 3.6],
      [-545, -40, 3.6],
      [-521, -55, 3.6],
      [-505, -82, 3.6],
      [-465, -120, 3.6],
      [-426, -156, 3.6],
      [-396, -186, 3.6],
      [-361, -225, 3.6],
      [-318, -276, 3.6],
      [-293, -290, 3.6],
      [-251, -301, 3.6],
      [-207, -301, 3.6],
      [-175, -293, 3.6],
      [-157, -289, 3.6],
      [-131, -289.9, 3.6],
      [-87, -296, 3.6],
      [-44, -303, 3.6],
      [-30, -307, 3.6],
      [0, -312, 3.6],
      [46, -312, 3.6],
      [335, -312, 3.6],
      [429, -312, 3.6],
      [491, -312, 3.6],
      [573, -317.5, 3.6],
      [622, -330, 3.6],
      [682, -321, 3.6],
      [758, -301.8, 3.6],
      [792, -291.7, 3.6],
      [836, -274.5, 3.6],
      [880, -255.5, 3.6],
    ],
  },
  {
    id: 'DVR',
    name: 'Des Voeux Road West',
    zh: '德輔道西',
    hw: 9,
    walk: 3.4,
    lanes: 4,
    tram: true,
    pts: [
      smithfieldPoint(-111, 0, 4.4),
      smithfieldPoint(-60, 0, 4.4),
      [-591, 17, 4.4],
      [-554, 10, 4.4],
      [-520, 3, 4.4],
      [-495, -15, 4.4],
      [-462, -46, 4.4],
      [-434, -70, 4.4],
      [-385, -113, 4.4],
      [-358, -156, 4.4],
      [-331, -208, 4.4],
      [-312, -238, 4.4],
      [-282, -249, 4.4],
      [-236, -248, 4.4],
      [-200, -238, 4.4],
      [-170, -225, 4.4],
      [-144, -216, 4.4],
      [-106, -208, 4.4],
      [-77, -216, 4.4],
      [-35, -234, 4.4],
      [0, -250, 4.4],
      [62, -252, 4.4],
      [88, -251, 4.4],
      [128, -256, 4.4],
      [150, -259, 4.4],
      [166.8, -262, 4.4],
      [184, -282, 4.4],
      [228, -279.0, 3.8],
      [255, -276.8, 3.6],
      [275, -276.5, 3.6],
      [362, -276.5, 3.6],
      // Tram reservation bends north at Queen Street to run beside
      // Connaught Road. The turn along Morrison skirts the east end of the market.
      [428, -276.5, 3.6],
      [457, -276.0, 3.6],
      [488, -274.5, 3.6],
      [534, -273.5, 3.6],
      [559, -273.2, 3.6],
      [571, -273.0, 3.6],
      [592, -286, 3.6],
      [616, -302, 3.6],
      [635, -304, 3.6],
      [684, -293, 3.6],
      [748, -276, 3.6],
      [772, -268, 3.6],
      [782.1, -258, 3.6],
      [780.5, -245, 3.6],
      [782, -233, 3.6],
      [790, -223, 3.6],
      [805, -219, 3.6],
      [822, -215, 3.6],
      [858, -205, 3.6],
      [882, -199, 3.6],
    ],
  },
  {
    id: 'QRW',
    name: "Queen's Road West",
    zh: '皇后大道西',
    hw: 5.5,
    walk: 3,
    lanes: 2,
    pts: [
      [-331, -208, 4.4],
      [-302, -201, 5.2],
      [-258, -190, 7.5],
      [-228, -184, 9.5],
      [-190, -175, 11.2],
      [-156, -168, 12],
      [-100, -153, 12],
      [-64, -146, 12],
      [-38, -163, 12],
      [0, -187, 12],
      [20, -192, 12],
      [60, -192, 12],
      [82, -192, 12],
      [125, -210, 9.5],
      [180, -226, 7.4],
      [273, -224, 7.4],
      [360, -222, 7.4],
      [381, -220, 7.4],
      [399, -226, 7.4],
      [425, -233, 7.4],
      [435, -232, 7.4],
      [454, -213, 7.4],
      [477, -193, 7.8],
      [501, -183, 8],
      [524, -181, 8.1],
      [552, -182, 8.8],
      [567, -193, 7.5],
      [593, -214, 6.2],
      [614, -217, 6.25],
      [639, -196, 6.52],
      [665, -177, 6.8],
      [698, -163, 6.93],
      [730, -147, 7.1],
      [747, -126, 8.8],
      [780, -86, 11.6],
      [801, -71, 12.3],
      [847, -82, 11.4],
      [880, -95, 10.6],
    ],
  },
  {
    id: 'PFL',
    name: 'Pok Fu Lam Road',
    zh: '薄扶林道',
    hw: 6.5,
    walk: 3,
    lanes: 2,
    pts: [
      [593, -4, 49.7],
      [567, -11, 48.6],
      [533, -9, 47.7],
      [507, -25, 44.7],
      [498, -68, 37.6],
      [490, -83, 36.1],
      [468, -89, 36.15],
      [445, -91, 36.2],
      [416, -84, 36.6],
      [395, -64, 37.2],
      [378, -61, 37.5],
      [352, -66, 38],
      [303, -63, 38],
      [269, -69, 39],
      [238, -81, 39.5],
      // Bonham Road rounds the southwest corner of Western Street at the
      // school. Keep the bend clear of the university's retaining terrace.
      [216, -77, 39.91],
      [206, -73, 40.12],
      [197, -63, 40.38],
      [190, -54, 40.68],
      [174, -45, 41],
      [158, -39, 41.7],
      [147, -39, 42],
      [126, -47, 42.5],
      [110, -56, 43],
      [99, -62, 43.31],
      [86, -63, 43.6],
      // Bonham follows the north side of Hung Hing Ying, then rounds the west end of Main.
      [68, -62, 44],
      [54, -66, 44.3],
      [34, -81, 44.6],
      [21, -85.1, 44.16],
      [7, -85.96, 42.93],
      [-11, -86, 39.2],
      [-18, -85.8, 39.05],
      [-30.3, -81.57, 39.05],
      [-36, -68, 39.11],
      [-46, -57.5, 44.38],
      [-61, -54, 46.5],
      [-97, -51, 47.05],
      [-156, -46.5, 48],

      [-240, -26, 49],
      [-300, 8, 50],
      [-326, 76, 52.8],
      [-349, 132, 56],
      [-364, 260, 61],
      [-380, 452, 68],
    ],
  },
  {
    id: 'UD',
    name: 'University Drive',
    zh: '大學道',
    hw: 4,
    walk: 2,
    lanes: 2,
    pts: [
      [238, -81, 39.5],
      [247, -60, 44],
      [262, -20, 51.5],
      [250, 40, 61],
      [215, 96, 69],
      [150, 136, 75],
      [114, 144, 76.5],
      [60, 150, 78],
      [-40, 148, 79],
      [-140, 152, 77],
      [-230, 151, 72],
      [-300, 142, 63],
      [-349, 132, 56],
    ],
  },
  {
    id: 'HAT',
    name: 'Hatton Road',
    zh: '克頓道',
    hw: 3.6,
    walk: 0,
    lanes: 2,
    hill: true,
    pts: [
      [114.4, 143, 76.5],
      [101, 176, 83.5],
      [76, 207, 92.2],
      [56, 237, 100],
      [60, 276, 110],
      [44, 318, 121],
      [13, 325, 128],
      [-21, 294, 139],
      [-52, 286, 145.5],
      [-92, 289, 151.5],
      [-118, 310, 157],
      [-117, 363, 162],
    ],
  },
  {
    id: 'FLY',
    name: 'Hill Road Flyover',
    zh: '山道天橋',
    hw: 4.2,
    walk: 0,
    lanes: 1,
    oneWay: true,
    elevated: true,
    // 85320837. The upper viaduct turns onto the market block,
    // then follows the double bend above the two pavement shop rows.
    pts: [
      [-141, -47.65, 47.8],
      [-128, -53, 46.85],
      [-120, -63, 45.7],
      [-119, -78, 44.3],
      [-119, -98, 41.9],
      [-119, -116, 39.2],
      [-123, -132, 36.6],
      [-134, -143, 34],
      [-147, -152, 31.7],
      [-156, -168, 29],
      [-146, -216, 20],
      [-143, -248, 14.5],
      [-138, -264, 9.3],
      [-120, -277, 5.5],
      [-94, -291, 3.68],
      [-66, -299.9, 3.6],
    ],
  },
  {
    // OSM 24210441, 40959879, 249579855. Above St Anthony's,
    // the eastbound lane bridges the downhill fork, then follows
    // the outside of the westbound bend past the university.
    id: 'BOF',
    name: 'Bonham Road Flyover',
    zh: '般咸道天橋',
    hw: 2.49,
    walk: 0,
    lanes: 1,
    elevated: true,
    oneWay: true,
    pts: [
      [-72, -53.1, 46.67],
      [-66, -59.2, 46.81],
      [-59, -65.4, 47.06],
      [-48, -71.8, 47.23],
      [-38, -78.6, 47.22],
      [-30, -83.55, 47.1],
      [-18, -89.45, 46.68],
      [-5, -95.4, 46.2],
      [5, -96.15, 45.92],
      [14, -93.65, 45.0],
      [22, -88.85, 44.16],
      [34, -81, 44.6],
    ],
  },
  {
    id: 'HIL',
    name: 'Hill Road',
    zh: '山道',
    hw: 4.5,
    walk: 3,
    lanes: 2,
    pts: [
      [-144, -216, 4.4],
      [-156, -168, 12],
    ],
  },
  {
    // The hillside approach to the market. Keep the
    // separate turns on Queen's Road West at the foot of the slope.
    id: 'HUP',
    name: 'Hill Road',
    zh: '山道',
    hw: 3.45,
    walk: 2.1,
    lanes: 2,
    oneWay: true,
    pts: [
      [-30.3, -81.57, 39.05],
      [-44, -80.4, 38.9],
      [-59, -71.2, 35.58],
      [-72, -69.55, 33.5],
      [-95, -73.2, 31.25],
      [-108, -75, 29.86],
      [-116, -81.3, 29],
      [-120, -92, 28.2],
      [-121, -108, 25.75],
      [-121, -123, 22.4],
      [-126, -134, 20],
      [-136, -143, 17.6],
      [-150, -153, 14.2],
      [-156, -168, 12],
    ],
  },
  {
    id: 'WAT',
    name: 'Water Street',
    zh: '水街',
    hw: 4.5,
    walk: 3,
    lanes: 2,
    pts: [
      [45, -312, 3.6],
      [62, -252, 4.4],
      [77, -211, 11.6],
      [82, -192, 12],
      [81, -181, 12.5],
      [74, -154, 23.5],
      [73, -145, 24],
      [74, -136, 24.35],
      [82, -96, 37],
      [85, -78, 42.9],
      [86, -63, 43.6],
    ],
  },
  {
    id: 'WES',
    name: 'Western Street',
    zh: '西邊街',
    hw: 4.5,
    walk: 2.6,
    lanes: 2,
    oneWay: true,
    pts: [
      [188, -312, 3.6],
      [184, -282, 4.4],
      [180, -226, 7.4],
      [180, -201, 11],
      [179, -177, 17],
      [178, -143, 24],
      [176, -112, 32],
      [174, -45, 41],
    ],
  },
  {
    id: 'CEN',
    name: 'Centre Street',
    zh: '正街',
    hw: 4.5,
    walk: 2.6,
    lanes: 2,
    pts: [
      [276, -312, 3.6],
      [275, -276.5, 3.6],
      [273, -224, 7.4],
      [272, -199, 11],
      [271, -173, 17],
      [270, -140, 24],
      [268, -109, 32],
      [269, -69, 39],
    ],
  },
  {
    // OSM 155738234, 84809529, 1205891496 and 492875718.
    // The lower route continues through to High Street by way of
    // the school. Third Street peels off in front of the two towers.
    id: 'PFN',
    name: 'Pok Fu Lam Road',
    zh: '薄扶林道',
    hw: 4.25,
    walk: 2.35,
    lanes: 2,
    pts: [
      [-30.3, -81.57, 38.51],
      [-25, -96, 36.5],
      [-21, -109, 35],
      [-7, -116, 34.78],
      [13, -117, 34.62],
      [27, -114, 34.8],
      [48, -106, 35.56],
      [67, -99, 36.37],
      [82, -96, 37],
    ],
  },
  {
    id: 'THI',
    name: 'Third Street',
    zh: '第三街',
    hw: 4.2,
    walk: 2.4,
    lanes: 2,
    oneWay: true,
    pts: [
      [-21, -109, 35],
      [-19, -123, 32.2],
      [-17, -136, 28],
      [-14, -145, 24.5],
      [-8, -154, 24],
      [2, -158, 24],
      [29, -156, 24],
      [56, -145, 24],
      [73, -145, 24],
      [178, -143, 24],
      [270, -140, 24],
      [356, -138, 24],
    ],
  },
  {
    id: 'EAS',
    name: 'Eastern Street',
    zh: '東邊街',
    hw: 4,
    walk: 2.4,
    lanes: 2,
    pts: [
      [364, -312, 3.6],
      [362, -276.5, 3.6],
      [360, -222, 7.4],
      [359, -195, 11],
      [358, -171, 17],
      [356, -138, 24],
      [354, -105, 32],
      [352, -66, 38],
    ],
  },
  {
    id: 'FIR',
    name: 'First Street',
    zh: '第一街',
    hw: 3.2,
    walk: 1.8,
    lanes: 2,
    pts: [
      [180, -201, 11],
      [272, -199, 11],
      [359, -195, 11],
    ],
  },
  {
    id: 'SEC',
    name: 'Second Street',
    zh: '第二街',
    hw: 3.2,
    walk: 1.8,
    lanes: 2,
    pts: [
      [179, -177, 17],
      [271, -173, 17],
      [358, -171, 17],
    ],
  },
  {
    id: 'HIG',
    name: 'High Street',
    zh: '高街',
    hw: 3.5,
    walk: 2,
    lanes: 2,
    pts: [
      // Upper Water Street meets the bend west of the former stub (OSM 23396788).
      [82, -96, 37],
      [94, -103, 35],
      [100, -108, 33.8],
      [110, -112, 32.4],
      [117, -112, 32.3],
      [176, -112, 32],
      [268, -109, 32],
      [354, -105, 32],
      [402, -103, 32],
      [436, -102, 32],
      [452, -101, 32.5],
      [475, -99, 34],
      [490, -83, 36.1],
    ],
  },
  {
    id: 'SMI',
    name: 'Smithfield',
    zh: '士美菲路',
    hw: 4.5,
    walk: 2.6,
    lanes: 2,
    pts: [
      [-599, -25, 3.6],
      [-591, 17, 4.4],
      [-582, 64, 5.4],
      [-577, 94, 6.5],
      [-575, 103, 6.5],
      [-573, 112, 6.5],
      [-568, 142, 11],
      [-562, 174, 17],
      [-538, 184, 21],
      [-522, 206, 26],
      [-517, 215, 26],
      [-512, 224, 26],
      [-494, 264, 34],
      [-470, 306, 44],
      [-448, 336, 52],
      [-422, 378, 59],
      [-395, 398, 63],
      [-376.8, 412.1, 66.57],
    ],
  },
  {
    id: 'BEL',
    name: "Belcher's Street",
    zh: '卑路乍街',
    oneWay: true,
    hw: 4,
    walk: 2.6,
    lanes: 2,
    pts: [
      [-302, -201, 5.2],
      [-307.5, -194, 4.85],
      [-314, -174, 4.6],
      [-320, -155, 4.6],
      [-325.5, -139, 4.6],
      [-335, -111, 4.75],
      [-337, -106, 4.85],
      [-349, -89, 5.0],
      [-355, -80, 5.0],
      [-366.92, -66.32, 5.0],
      [-379.41, -48.71, 5.0],
      [-396.14, -31.38, 5.0],
      [-419.26, -13.76, 5.0],
      [-443.7, 2.35, 5.0],
      [-465, 21, 5.0],
      [-507, 48, 5.0],
      [-545, 57, 5.2],
      [-582, 64, 5.4],
      smithfieldPoint(-60, 48, 5.4),
      smithfieldPoint(-111, 48, 5.4),
      smithfieldPoint(-162, 50, 5.7),
    ],
  },
  {
    id: 'PKF',
    name: 'Pokfield Road',
    zh: '蒲飛路',
    hw: 4.5,
    walk: 2.6,
    lanes: 2,
    pts: [
      [-517, 215, 26],
      [-509, 212, 26],
      [-498, 204, 28.5],
      [-491, 192, 32],
      [-487, 175, 36],
      [-470, 128, 46],
      [-460, 115, 49],
      [-449, 115, 50.5],
      [-432, 130, 53.5],
      [-415, 144, 55.2],
      [-378, 132, 55.8],
      [-363, 127, 56],
      [-349, 132, 56],
    ],
  },
  {
    id: 'COL',
    name: 'Collinson Street',
    zh: '歌連臣街',
    hw: 2.45,
    walk: 1.85,
    lanes: 1,
    oneWay: true,
    pts: [
      [-358, -156, 4.4],
      [-341.75, -147.5, 4.5],
      [-325.5, -139, 4.6],
    ],
  },
  {
    id: 'SCH',
    name: 'Sai Cheung Street',
    zh: '西祥街',
    hw: 3.6,
    walk: 2.2,
    lanes: 2,
    pts: [
      [-426, -156, 3.6],
      [-404, -132, 4.0],
      [-385, -113, 4.4],
      [-370, -96, 4.7],
      [-355, -80, 5.0],
    ],
  },
  {
    id: 'HOL',
    name: 'Holland Street',
    zh: '荷蘭街',
    hw: 3.45,
    walk: 2.25,
    lanes: 2,
    oneWay: true,
    pts: [
      [-396.14, -31.38, 5.0],
      [-413.94, -51.68, 4.7],
      [-431.74, -71.98, 4.4],
    ],
  },
  {
    id: 'SAN',
    name: 'Sands Street',
    zh: '山市街',
    hw: 3.6,
    walk: 2.2,
    lanes: 2,
    oneWay: true,
    pts: [
      [-521, -55, 3.6],
      [-507, -34, 4.0],
      [-495, -15, 4.4],
      [-465, 21, 5.0],
      [-446, 48, 6.2],
      [-443, 52, 6.2],
    ],
  },
  {
    id: 'ROK',
    name: 'Rock Hill Street',
    zh: '石山街',
    hw: 3.6,
    walk: 2.2,
    lanes: 2,
    oneWay: true,
    pts: [
      [-446, 48, 6.2],
      [-481, 81, 6.5],
      [-523, 93, 6.5],
      [-575, 103, 6.5],
    ],
  },
  {
    id: 'EGD',
    name: 'East Gate',
    zh: '東閘',
    hw: 3.6,
    walk: 1.6,
    lanes: 2,
    pts: [
      [68, -62, 44],
      [66, -49, 44.25],
      [56, -43, 47.25],
      [47, -47, 50.1],
      [36, -60, 54.7],
      [28, -61, 54.9],
    ],
  },
  {
    // Whitty Street, OSM 26409145 and 24210563. Both one-lane arms
    // run away from the tramway. The north arm ends at the service yard.
    id: 'WHI',
    name: 'Whitty Street',
    zh: '屈地街',
    hw: 2.05,
    walk: 1.9,
    lanes: 1,
    pts: [
      [-90, -255, 3.8],
      [-84.8, -238.2, 4.4],
      [-78.5, WHITTY_TRAM_Z, 4.4],
      [-73.8, -201, 4.4],
      [-68.4, -183, 7.8],
      [-62.4, -163, 12],
      [-57.5, -148.5, 12],
    ],
  },
  // Traffic leaves Belcher's Street on both arms of North Street.
  {
    id: 'NTH',
    name: 'North Street',
    zh: '北街',
    hw: 2.45,
    walk: 2,
    lanes: 1,
    oneWay: true,
    pts: [
      smithfieldPoint(54, 48, 5.24),
      smithfieldPoint(54, 24, 4.8),
      smithfieldPoint(54, 0.5, 4.4),
      smithfieldPoint(54, -22, 4),
      smithfieldPoint(54, -47, 3.6),
    ],
  },
  {
    id: 'NTS',
    name: 'North Street',
    zh: '北街',
    hw: 2.45,
    walk: 2,
    lanes: 1,
    oneWay: true,
    pts: [smithfieldPoint(54, 48, 5.24), smithfieldPoint(54, 68, 5.92), smithfieldPoint(54, 87.3, 6.5)],
  },
  {
    // OSM 26723834/35/40. From Forbes to Belcher's Street the traffic
    // approaches from uphill. The two lower arms lead away from Catchick.
    id: 'DVN',
    name: 'Davis Street',
    zh: '爹核士街',
    hw: 2.32,
    walk: 2.13,
    lanes: 1,
    oneWay: true,
    pts: [smithfieldPoint(-60, 0, 4.4), smithfieldPoint(-60, -43, 3.6)],
  },
  {
    id: 'DVS',
    name: 'Davis Street',
    zh: '爹核士街',
    hw: 3.74,
    walk: 2.31,
    lanes: 2,
    oneWay: true,
    pts: [smithfieldPoint(-60, 0, 4.4), smithfieldPoint(-60, 48, 5.4)],
  },
  {
    id: 'DVT',
    name: 'Davis Street',
    zh: '爹核士街',
    hw: 3.74,
    walk: 2.31,
    lanes: 2,
    oneWay: true,
    pts: [smithfieldPoint(-60, 119, 9.8), smithfieldPoint(-60, 86, 7.2), smithfieldPoint(-60, 48, 5.4)],
  },
  {
    // OSM 26723817, 84721659, 1413971563. Only the pedestrian
    // connection continues from the tram terminus to New Praya.
    id: 'CAD',
    name: 'Cadogan Street',
    zh: '加多近街',
    hw: 4.68,
    walk: 2.55,
    lanes: 2,
    oneWay: true,
    pts: [
      smithfieldPoint(-111, 119, 10.1),
      smithfieldPoint(-111, 86, 7.67),
      smithfieldPoint(-111, 48, 5.4),
      smithfieldPoint(-111, 0, 4.4),
    ],
  },
  {
    // The dried seafood district, Hospital Road and the Sheung Wan tram loop.
    id: 'HIN',
    name: 'Connaught Road West',
    zh: '干諾道西',
    hw: 3.35,
    walk: 1.85,
    lanes: 2,
    oneWay: true,
    pts: [
      [-151, -218.4, 4.4],
      [-155, -239, 4.15],
      [-157, -259, 3.8],
      [-157, -289, 3.6],
    ],
  },
  {
    id: 'KON',
    name: 'Ka On Street',
    zh: '嘉安街',
    hw: 2.28,
    walk: 1.82,
    lanes: 1,
    oneWay: true,
    pts: [
      [-30, -307, 3.6],
      [-28, -275, 3.9],
      [-18, -241.9, 4.4],
    ],
  },
  {
    id: 'WIL',
    name: 'Wilmer Street',
    zh: '威利麻街',
    hw: 2.61,
    walk: 1.86,
    lanes: 2,
    pts: [
      [425, -233, 7.4],
      [427, -258, 5.2],
      [428, -276.5, 3.6],
      [429, -312, 3.6],
    ],
  },
  {
    id: 'SUT',
    name: 'Sutherland Street',
    zh: '修打蘭街',
    hw: 2.21,
    walk: 1.78,
    lanes: 1,
    oneWay: true,
    pts: [
      [491, -312, 3.6],
      [488, -274.5, 3.6],
      [484, -247, 5.05],
    ],
  },
  {
    id: 'QST',
    name: 'Queen Street',
    zh: '皇后街',
    hw: 3.25,
    walk: 2,
    lanes: 2,
    oneWay: true,
    pts: [
      [573, -317.5, 3.6],
      [571, -273.0, 3.6],
      [570, -258, 4.2],
      [584, -231, 5.6],
      [593, -214, 6.2],
    ],
  },
  {
    id: 'KOS',
    name: 'Ko Shing Street',
    zh: '高陞街',
    hw: 2.08,
    walk: 1.87,
    lanes: 1,
    oneWay: true,
    pts: [
      [570, -258, 4.2],
      [546, -247, 4.8],
      [516, -235, 5.5],
      [502, -235.1, 5.6],
      [484, -247, 5.05],
      [465, -264, 4.2],
      [457, -276.0, 3.6],
    ],
  },
  {
    id: 'WOF',
    name: 'Wo Fung Street',
    zh: '和風街',
    hw: 2.2,
    walk: 1.5,
    lanes: 2,
    pts: [
      [526, -239, 5.3],
      [531, -198, 7.2],
      [529, -181, 8.1],
    ],
  },
  {
    id: 'HOS',
    name: 'Hospital Road',
    zh: '醫院道',
    hw: 3.51,
    walk: 2.02,
    lanes: 2,
    pts: [
      [358, -171, 17],
      [394, -170, 18.3],
      [423, -168, 20.2],
      [447, -164, 22.5],
      [483, -145, 24.1],
      [508, -113, 28.7],
      [517, -76, 35],
      [540, -35, 42.6],
      [593, -4, 49.7],
    ],
  },
  {
    id: 'HOLLY',
    name: 'Hollywood Road',
    zh: '荷李活道',
    hw: 2.92,
    walk: 1.93,
    lanes: 1,
    oneWay: true,
    pts: [
      [552, -182, 8.8],
      [576, -161, 12.3],
      [596, -144, 14.8],
      [619, -126, 17],
      [651, -124, 17.6],
      [683, -103, 19.2],
      [701, -87, 20.5],
      [747, -48, 26.5],
      [806, -29, 27.1],
      [875, -16, 29],
    ],
  },
  {
    id: 'BSW',
    name: 'Bonham Strand West',
    zh: '文咸西街',
    hw: 2.24,
    walk: 1.57,
    lanes: 1,
    oneWay: true,
    pts: [
      [694, -195, 6],
      [654, -229, 5.3],
      [620, -257, 4.3],
      [592, -286, 3.6],
    ],
  },
  {
    id: 'BSE',
    name: 'Bonham Strand',
    zh: '文咸東街',
    hw: 3.1,
    walk: 1.96,
    lanes: 2,
    pts: [
      [875, -143, 6.8],
      [847, -152, 6.5],
      [809, -163, 5.8],
      [756, -186, 5.3],
      [728, -203, 5],
      [694, -195, 6],
      [665, -177, 6.8],
    ],
  },
  {
    id: 'WILK',
    name: 'Wing Lok Street',
    zh: '永樂街',
    hw: 2.31,
    walk: 1.62,
    lanes: 1,
    oneWay: true,
    pts: [
      [616, -302, 3.6],
      [660, -262, 4.2],
      [703, -222, 4.77],
      [728, -203, 5],
    ],
  },
  {
    id: 'MOR',
    name: 'Morrison Street',
    zh: '摩利臣街',
    hw: 3.19,
    walk: 1.86,
    lanes: 2,
    oneWay: true,
    pts: [
      [756, -186, 5.3],
      [768, -204, 4.4],
      [782, -233, 3.6],
    ],
  },
  {
    id: 'MORS',
    name: 'Morrison Street',
    zh: '摩利臣街',
    hw: 3.14,
    walk: 1.89,
    lanes: 2,
    pts: [
      [730, -147, 7.1],
      [756, -186, 5.3],
    ],
  },
  {
    id: 'CLE',
    name: 'Cleverly Street',
    zh: '急庇利街',
    hw: 2.55,
    walk: 1.87,
    lanes: 1,
    oneWay: true,
    pts: [
      [836, -274.5, 3.6],
      [822, -215, 3.6],
      [815, -187, 5.2],
      [809, -163, 5.8],
    ],
  },
  {
    id: 'WLE',
    name: 'Wing Lok Street',
    zh: '永樂街',
    hw: 2.24,
    walk: 1.73,
    lanes: 1,
    oneWay: true,
    pts: [
      [875, -170, 5.2],
      [815, -187, 5.2],
      [768, -204, 4.4],
    ],
  },
  {
    id: 'PYN',
    name: 'Po Yan Street',
    zh: '普仁街',
    hw: 2.91,
    walk: 1.82,
    lanes: 2,
    pts: [
      [548, -88, 25.6],
      [571, -113, 21.5],
      [581, -126, 19.2],
      [596, -144, 14.8],
    ],
  },
  {
    id: 'NEW',
    name: 'New Street',
    zh: '新街',
    hw: 2.04,
    walk: 1.63,
    lanes: 1,
    oneWay: true,
    pts: [
      [581, -126, 19.2],
      [549, -152, 14],
      [519, -160, 12],
      [521, -181, 8.1],
    ],
  },
  {
    id: 'POS',
    name: 'Possession Street',
    zh: '水坑口街',
    hw: 2.25,
    walk: 1.65,
    lanes: 1,
    oneWay: true,
    pts: [
      [665, -177, 6.8],
      [627, -145, 13.5],
      [617, -127, 17],
    ],
  },
  {
    id: 'TPT',
    name: 'Tai Ping Shan Street',
    zh: '太平山街',
    hw: 2.26,
    walk: 1.58,
    lanes: 1,
    oneWay: true,
    pts: [
      [581, -126, 19.2],
      [600, -112, 21],
      [612, -104, 22.7],
    ],
  },
  {
    id: 'FOR',
    name: 'Forbes Street',
    zh: '科士街',
    hw: 3.4,
    walk: 2.6,
    lanes: 2,
    oneWay: true,
    pts: [
      smithfieldPoint(-0.7, 116.5, 9.67),
      smithfieldPoint(-12, 117.25, 9.7),
      smithfieldPoint(-29, 119, 9.8),
      smithfieldPoint(-60, 119, 9.8),
      smithfieldPoint(-111, 119, 10.1),
    ],
  },
];

export interface Road extends RoadDef {
  n: number;
  x: Float32Array;
  z: Float32Array;
  y: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
  s: Float32Array;
  len: number;
  index: number;
}
/** Queen's Road West is the last junction cars can use on Centre Street. */
export const CENTRE_MARKET = -224;
export const STEP = 2;
/** The chase stays on one road. On the surface route Bonham ends by
 * Kadoorie at OSM node 499019105, west of the Main Building. */
export function roadName(r: Road, i: number) {
  const midX = (r.x[i] + (r.x[i + 1] ?? r.x[i])) / 2;
  const midZ = (r.z[i] + (r.z[i + 1] ?? r.z[i])) / 2;
  if (r.id === 'QRW' && midX > 665) return { id: 'QRC', name: "Queen's Road Central", zh: '皇后大道中' };
  if (r.id === 'PFL' && midX > -30.3) return { id: 'BON', name: 'Bonham Road', zh: '般咸道' };
  if (r.id === 'BEL' && midX < -691) return { id: 'VIC', name: 'Victoria Road', zh: '域多利道' };
  if (r.id === 'DVR') {
    if (midX >= 781) return { id: 'DVC', name: 'Des Voeux Road Central', zh: '德輔道中' };
    if (midX > 774 && midZ > -264) return { id: 'MOR', name: 'Morrison Street', zh: '摩利臣街' };
    if (midX > 615) return { id: 'CRW', name: 'Connaught Road West', zh: '干諾道西' };
    if (midX > -331) return { id: 'DVR', name: r.name, zh: r.zh };
    if (midX > -495) return { id: 'PKT', name: 'Praya, Kennedy Town', zh: '堅彌地城海旁' };
    return { id: 'CAT', name: 'Catchick Street', zh: '吉席街' };
  }
  if (r.id === 'CRW') {
    if (midX > 779) return { id: 'CRC', name: 'Connaught Road Central', zh: '干諾道中' };
    if (midX > -158) return { id: 'CRW', name: r.name, zh: r.zh };
    if (midX > -521) return { id: 'SSR', name: 'Shing Sai Road', zh: '城西道' };
    return { id: 'NPK', name: 'New Praya, Kennedy Town', zh: '堅彌地城新海旁' };
  }
  if (r.id === 'SCH' && midZ < -113) return { id: 'SCN', name: 'Sai Cheung Street North', zh: '西祥街北' };
  return { id: r.id, name: r.name, zh: r.zh };
}

/** Follow the survey axis except on the westbound section of Queen's Road. */
export function reverseFlow(r: Road, i: number) {
  return (
    ['HIL', 'QRW', 'FIR', 'SEC'].includes(r.id) ||
    (r.id === 'WAT' && r.z[i] < -145) ||
    (r.id === 'CEN' && r.z[i] <= CENTRE_MARKET) ||
    (r.id === 'WHI' && r.z[i] < WHITTY_TRAM_Z) ||
    (r.id === 'WIL' && r.z[i] < -285) ||
    (r.id === 'EAS' && r.z[i] > -171 && r.z[i] < -105) ||
    (r.id === 'HIG' && r.x[i] < 176) ||
    (r.id === 'DVR' && r.x[i] > 774 && r.z[i] > -264 && r.z[i] < -228)
  );
}
export function oneWayAt(r: Road, i: number) {
  // The westbound surface lane follows the university wall beside the eastbound viaduct.
  return (
    reverseFlow(r, i) ||
    !!r.oneWay ||
    (r.id === 'WHI' && r.z[i] >= WHITTY_TRAM_Z) ||
    (r.id === 'EAS' && r.z[i] <= -171) ||
    (r.id === 'HIG' && r.x[i] >= 176) ||
    (r.id === 'BSE' && (r.x[i] < 728 || r.x[i] > 757)) ||
    (r.id === 'SMI' && r.z[i] < 63.8) ||
    (r.id === 'CRW' && r.x[i] < -599) ||
    (r.id === 'DVR' && r.x[i] < -397) ||
    (r.id === 'SCH' && roadName(r, i).id === 'SCH') ||
    (r.id === 'PFL' && r.x[i] <= 34 && r.x[i] > -30.3)
  );
}

function build(def: RoadDef, index: number): Road {
  const curve = new CatmullRomCurve3(
    def.pts.map((p) => new Vector3(p[0], 0, p[1])),
    false,
    'centripetal',
  );
  curve.arcLengthDivisions = 800;
  const len = curve.getLength(),
    n = Math.max(3, Math.round(len / STEP) + 1);
  const mk = () => new Float32Array(n);
  const r: Road = { ...def, index, n, len, x: mk(), z: mk(), y: mk(), tx: mk(), tz: mk(), s: mk() };
  // Heights are interpolated linearly along arc length between control points, then smoothed,
  // which avoids Catmull-Rom overshoot on the steep ladder streets.
  const marks = def.pts.map((_, i) => i / (def.pts.length - 1));
  const lengths = curve.getLengths(800);
  const sAt = marks.map((t) => lengths[Math.round(t * 800)]);
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1),
      s = u * len;
    curve.getPointAt(u, v);
    r.x[i] = v.x;
    r.z[i] = v.z;
    r.s[i] = s;
    curve.getTangentAt(u, v);
    r.tx[i] = v.x;
    r.tz[i] = v.z;
    let k = 0;
    while (k < sAt.length - 2 && s > sAt[k + 1]) k++;
    r.y[i] = lerp(def.pts[k][2], def.pts[k + 1][2], clamp((s - sAt[k]) / (sAt[k + 1] - sAt[k])));
  }
  const src = r.y.slice(),
    W = def.hill || def.id === 'UD' || def.id === 'PFL' || def.elevated ? 9 : 2;
  for (let i = 0; i < n; i++) {
    let a = 0,
      c = 0;
    const w = Math.min(def.id === 'PFL' && r.x[i] > -95 && r.x[i] < 38 ? 4 : W, i, n - 1 - i);
    for (let k = -w; k <= w; k++) {
      a += src[i + k];
      c++;
    }
    r.y[i] = a / c;
  }
  return r;
}
export const ROADS: Road[] = DEFS.map(build);
export function road(id: string): Road {
  const r = ROADS.find((q) => q.id === id);
  if (!r) throw new Error(`Unknown road ${id}`);
  return r;
}

/** How far inside the edge of the map the barriers of a closure stand. */
const CLEAR = 0.3;
/**
 * The barriers of every street that leads off the map. They stand square across the street and its pavements, at the
 * last place where the whole row fits inside the edge. `x`, `z` is the middle of the row, `tx`, `tz` the way out past
 * it, `half` the length of the row either side of the middle, and `i` the last sample before it.
 */
export const CLOSURES = ROADS.flatMap((r) =>
  (
    [
      [0, 1],
      [r.n - 1, -1],
    ] as const
  ).flatMap(([end, way]) => {
    if (beyond(r.x[end], r.z[end]) <= 0) return [];
    const half = r.hw + r.walk;
    let i: number = end;
    // the middle and both ends of the row, moved back along the street until all are inside
    const out = (x: number, z: number) =>
      [-half, 0, half].some((o) => beyond(x - r.tz[i] * o, z + r.tx[i] * o) > -CLEAR);
    while (out(r.x[i], r.z[i])) i += way;
    const [tx, tz] = [-way * r.tx[i], -way * r.tz[i]];
    let [x, z] = [r.x[i], r.z[i]];
    while (!out(x + tx * 0.25, z + tz * 0.25)) [x, z] = [x + tx * 0.25, z + tz * 0.25];
    return [{ road: r, way, i, half, x, z, tx, tz }];
  }),
);
/** Metres into what is shut off, by the edge of the map or by the barriers of a closure; negative where you can be. */
export const closed = (x: number, z: number) =>
  Math.max(
    beyond(x, z),
    ...CLOSURES.map((c) => {
      const along = (x - c.x) * c.tx + (z - c.z) * c.tz;
      const across = Math.abs((z - c.z) * c.tx - (x - c.x) * c.tz);
      return across < c.half && along < 40 ? along : -Infinity;
    }),
  );
/** The first and last sample open to traffic. A street that leads off the map stops ten metres short of its barrier. */
export const openEnds = (r: Road): readonly [number, number] => {
  const at = (way: 1 | -1) => CLOSURES.find((c) => c.road === r && c.way === way);
  const [a, b] = [at(1), at(-1)];
  return [a ? a.i + 5 : 0, b ? b.i - 5 : r.n - 1];
};

// Spatial index over road samples
const makeIndex = (roads: Road[]) => {
  const ids: [Road, number][] = roads.flatMap((r) => Array.from({ length: r.n }, (_, i): [Road, number] => [r, i]));
  const tree = new KDBush(ids.length, 32, Float32Array);
  for (const [r, i] of ids) tree.add(r.x[i], r.z[i]);
  tree.finish();
  return { ids, tree };
};
const groundIndex = makeIndex(ROADS.filter((r) => !r.elevated));
const flyoverIndex = makeIndex(ROADS.filter((r) => r.elevated));

/** On a tight bend the opposite arc can cut through a retaining wall. */
export function foldedEdge(r: Road, i: number, x: number, z: number, d: number) {
  const { tree, ids } = groundIndex;
  return tree.within(x, z, d).some((k) => ids[k][0] === r && Math.abs(ids[k][1] - i) > 1);
}
export interface Near {
  road: Road;
  i: number;
  /** Distance from the centre line, metres. */
  d: number;
  side: number;
  y: number;
  /** Distance to the side of the centre line, as if the road went on for ever. */
  across: number;
  /** Metres beyond the end of the road, negative anywhere along it. */
  past: number;
}
/** Closest point on every road within `max` metres, nearest first. */
export function roadsNear(x: number, z: number, max: number, elevated = false): Near[] {
  const { ids, tree } = elevated ? flyoverIndex : groundIndex;
  const best = new Map<Road, { d: number; i: number }>();
  for (const k of tree.within(x, z, max)) {
    const [r, i] = ids[k];
    const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2;
    const prev = best.get(r);
    if (!prev || d < prev.d) best.set(r, { d, i });
  }
  return Array.from(best, ([r, { i }]) => {
    const dx = x - r.x[i];
    const dz = z - r.z[i];
    const along = clamp(dx * r.tx[i] + dz * r.tz[i], i === 0 ? 0 : -STEP, i === r.n - 1 ? 0 : STEP);
    const j = clamp(i + Math.sign(along), 0, r.n - 1);
    const on = r.s[i] + dx * r.tx[i] + dz * r.tz[i];
    return {
      road: r,
      i,
      d: Math.hypot(dx - r.tx[i] * along, dz - r.tz[i] * along),
      side: Math.sign(-dx * r.tz[i] + dz * r.tx[i]) || 1,
      y: lerp(r.y[i], r.y[j], Math.abs(along) / STEP),
      across: Math.abs(-dx * r.tz[i] + dz * r.tx[i]),
      past: Math.max(-on, on - r.len),
    };
  }).toSorted((a, b) => a.d - b.d);
}

/** The nearest open spot on the streets, on the left of the road. Beside a closure it faces back into the city. */
export function safeStreet(x: number, z: number, preferNearSide = false) {
  const [{ road: r, i, side }] = roadsNear(x, z, 2000);
  const j = clamp(i, ...openEnds(r));
  // A two-metre offset puts a recovered car on the kerb of Whitty Street.
  // Centre it in the single lane and face away from the tram crossing.
  if (r.id === 'WHI' || (r.oneWay && r.lanes === 1)) {
    const dir = !r.oneWay && r.z[j] < WHITTY_TRAM_Z ? -1 : 1;
    return { x: r.x[j], y: r.y[j], z: r.z[j], heading: Math.atan2(dir * r.tx[j], dir * r.tz[j]) };
  }
  const way = reverseFlow(r, j) ? -1 : oneWayAt(r, j) ? 1 : preferNearSide && j === i ? -side : j < i ? -1 : 1;
  // A taxi may pull over on either kerb of a multi-lane one-way street.
  const kerb = preferNearSide && j === i && r.lanes > 1 ? -side : way;
  const [tx, tz] = [r.tx[j] * way, r.tz[j] * way];
  return { x: r.x[j] + r.tz[j] * kerb * 2, y: r.y[j], z: r.z[j] - r.tx[j] * kerb * 2, heading: Math.atan2(tx, tz) };
}

/** Stand a metre behind the kerb on the same side as the taxi's stopping point. */
export function pickupKerb(x: number, z: number) {
  const [{ road: r, i, side }] = roadsNear(x, z, 2000);
  const offset = side * (r.hw + Math.min(1, r.walk / 2));
  return { x: r.x[i] - r.tz[i] * offset, y: r.y[i] + KERB, z: r.z[i] + r.tx[i] * offset };
}

const RANK: Record<string, number> = {
  CRW: 9,
  DVR: 9,
  QRW: 8,
  PFL: 8,
  PYN: 6,
  PFN: 5,
  BEL: 6,
  SMI: 6,
  PKF: 5,
  UD: 5,
  ROK: 3,
  THI: 3,
  FIR: 3,
  SEC: 3,
  HIG: 3,
  HOS: 4,
  HOLLY: 5,
  KOS: 4,
  QST: 5,
  BSE: 4,
  SAN: 4,
  SCH: 3,
  HOL: 3,
  COL: 3,
  EGD: 1,
  HAT: 1,
};
/** Whether one road runs straight on where the two cross, leaving the other to give way. */
export const outranks = (a: Road, b: Road) => {
  const [p, q] = [RANK[a.id] ?? 2, RANK[b.id] ?? 2];
  return p > q || (p === q && a.index < b.index);
};
/** Samples over which a side street climbs or drops to meet the road it joins. */
const EASE = 11;
/** Brings every side street level with the busier road it crosses, across that road's full width. */
function settle(r: Road) {
  // Keep Smithfield level across the mouth and both footways of Forbes Street.
  if (r.id === 'SMI') {
    for (let i = 0; i < r.n; i++) {
      const { v } = fromSmithfield(r.x[i], r.z[i]);
      const grade = 9.67 + 0.2 * Math.min(0, v - 110) + 0.21 * Math.max(0, v - 123);
      const landing = smooth(92, 97, v) * smooth(155, 136, v);
      r.y[i] = lerp(r.y[i], grade, landing);
    }
  }
  // A common level across the yellow box and the landing at the fork keeps
  // the inside and outside of both bends flush with the crossing road.
  if (r.id === 'PFL') {
    for (let i = 0; i < r.n; i++) {
      const x = r.x[i],
        z = r.z[i];
      if (x > -44 && x < -12 && z < -60) {
        const t = smooth(-12, -16, x) * smooth(-62, -69, z);
        r.y[i] = lerp(r.y[i], 39.05, t);
      }
    }
  }
  if (r.id === 'PYN') {
    for (let i = 0; i < r.n; i++) {
      const t = smooth(-137, -131, r.z[i]) * smooth(-115, -121, r.z[i]);
      r.y[i] = lerp(r.y[i], 19.2, t);
    }
  }
  const gap = Array.from({ length: r.n }, (_, i): number | null => {
    const main = roadsNear(r.x[i], r.z[i], 18).find((n) => {
      if (n.road === r || !outranks(n.road, r) || Math.abs(n.y - r.y[i]) >= 4.5) return false;
      // Beyond the fork, Hill Road drops away under the flyover. The outer
      // verge of the uphill bend must not pull its carriageway up.
      if (r.id === 'HUP' && n.road.id === 'PFL' && n.d > 10.5) return false;
      if (r.id === 'BOF' && n.d > n.road.hw + r.hw - 1.4) return false;
      // On a diagonal approach the outer pavement reaches the main road first.
      const dot = n.road.tx[n.i] * r.tx[i] + n.road.tz[n.i] * r.tz[i];
      return n.d < n.road.hw + n.road.walk + 1.5 + Math.abs(dot) * (r.hw + r.walk);
    });
    return main ? main.y - r.y[i] : null;
  });
  // At the head of a T, the full width of the through road must meet a level stop line.
  for (const end of [0, r.n - 1]) {
    const crossing = roadsNear(r.x[end], r.z[end], 4.2).find(
      (n) => n.road !== r && n.i > 2 && n.i < n.road.n - 3 && outranks(r, n.road) && Math.abs(n.y - r.y[end]) < 2.6,
    );
    if (!crossing) continue;
    const reach = Math.ceil((crossing.road.hw + crossing.road.walk) / STEP);
    for (let d = 0; d <= reach && d < r.n; d++) {
      const i = end === 0 ? d : end - d;
      if (gap[i] === null) gap[i] = r.y[end] - r.y[i];
    }
  }
  // If two easements meet, join the two landings directly. Averaging
  // two offsets otherwise leaves a sharp lip at both ends of short blocks.
  let prev = -1;
  for (let i = 0; i < gap.length; i++) {
    if (gap[i] === null) continue;
    if (prev >= 0 && i - prev <= EASE * 2) {
      const a = r.y[prev] + (gap[prev] ?? 0),
        b = r.y[i] + (gap[i] ?? 0);
      for (let j = prev + 1; j < i; j++) gap[j] = lerp(a, b, (j - prev) / (i - prev)) - r.y[j];
    }
    prev = i;
  }
  for (let i = 0; i < r.n; i++) {
    const own = gap[i];
    if (own !== null) {
      r.y[i] += own;
      continue;
    }
    let [sum, weight] = [0, 0];
    for (const dir of [-1, 1])
      for (let d = 1; d <= EASE; d++) {
        const g = gap[i + dir * d];
        if (g === undefined) break;
        if (g === null) continue;
        const w = 1 - smooth(0, EASE, d);
        sum += g * w;
        weight += w;
        break;
      }
    if (weight > 0) r.y[i] += sum / Math.max(1, weight);
  }
  if (r.id === 'PFN') {
    const start = r.y[9],
      end = r.y[27];
    for (let i = 10; i < 27; i++)
      r.y[i] = i < 14 ? lerp(start, 36.8, (i - 9) / 5) : lerp(36.8, end, Math.max(0, i - 21) / 6);
  }
}
for (const r of ROADS.filter((q) => !q.elevated).toSorted((a, b) => (outranks(a, b) ? -1 : 1))) settle(r);
for (const r of ROADS.filter((q) => q.elevated)) settle(r);

// Campus terraces
export interface Pad {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
  name: string;
}
export const PADS: Pad[] = [
  { name: 'kings', x0: 156, x1: 168, z0: -60, z1: -53, y: 40.95 },
  { name: 'ki-ling', x0: 220, x1: 234, z0: -265.0, z1: -242, y: 5.64 },
  { name: 'westwood', x0: -314, x1: -295, z0: -162, z1: -134, y: 4.65 },
  { name: 'street', x0: -130, x1: 47, z0: -33, z1: 66, y: 56 },
  { name: 'east', x0: 50, x1: 141, z0: -32, z1: 50, y: 55 },
  { name: 'east-south', x0: 130, x1: 194, z0: 10, z1: 50, y: 55 },
  { name: 'barracks', x0: 143, x1: 168, z0: -28, z1: -5, y: 41.8 },
  { name: 'rhenish', x0: 169, x1: 191, z0: -34, z1: -10, y: 44.0 },
  { name: 'main', x0: -29, x1: 55, z0: -67, z1: -5, y: 55 },
  { name: 'haking', x0: -232, x1: -129, z0: -4, z1: 53, y: 56 },
  { name: 'lily', x0: -84, x1: 48, z0: 74, z1: 132, y: 60 },
  { name: 'centennial', x0: -298, x1: -129, z0: 56, z1: 133, y: 58 },
  { name: 'tang', x0: 125, x1: 140, z0: -18, z1: 5, y: 55 },
  { name: 'shaw', x0: 54, x1: 124, z0: 58, z1: 104, y: 57 },
  { name: 'shaw-east', x0: 126, x1: 194, z0: 58, z1: 100, y: 59 },
  { name: 'library', x0: -28, x1: 21, z0: 0, z1: 28, y: 56.75 },
  { name: 'knowles', x0: 26, x1: 52, z0: 3, z1: 33, y: 59 },
  { name: 'kk', x0: 61, x1: 89, z0: 10, z1: 33, y: 59 },
  { name: 'museum', x0: 54, x1: 111, z0: -37, z1: -2, y: 55 },
  { name: 'science', x0: -29, x1: 4, z0: 56, z1: 76, y: 60 },
  { name: 'arcade', x0: -37, x1: 24, z0: 30, z1: 51, y: 56 },
  { name: 'battery', x0: -135, x1: -53, z0: 359, z1: 413, y: 162 },
];

const PROFILE: [number, number][] = [
  [-342, 3],
  [-300, 3.5],
  [-262, 4.4],
  [-238, 4.8],
  [-205, 11],
  [-182, 12.6],
  [-145, 24],
  [-100, 36],
  [-60, 43],
  [-30, 50],
  [40, 57],
  [100, 66],
  [150, 78],
  [200, 95],
  [270, 124],
  [340, 154],
  [400, 176],
  [460, 200],
];
const noise = createNoise2D(rng(1911));
// Terrace heights along the Sai Ying Pun ladder. Track the bases of buildings on each cross street.
const LADDER: [number, number][] = [
  [-342, 3],
  [-312, 3.6],
  [-276.5, 3.6],
  [-224, 7.4],
  [-199, 11],
  [-173, 17],
  [-140, 24],
  [-109, 32],
  [-69, 39],
  [-48, 42.9],
  [-30, 50],
];
function section(z: number, profile: [number, number][]) {
  let i = 0;
  while (i < profile.length - 2 && z > profile[i + 1][0]) i++;
  const [a, h] = profile[i],
    [b, k] = profile[i + 1];
  return lerp(h, k, clamp((z - a) / (b - a)));
}
// Shift the profile with the two streets through Hill Road. Without this
// the old Queen's Road terrace reaches the backs of the tram-side shops.
const tramLine = road('DVR').pts.map(([x, z]): [number, number] => [x, z]);
const queensLine = road('QRW').pts.map(([x, z]): [number, number] => [x, z]);
function baseHeight(x: number, z: number) {
  let h = lerp(section(z, PROFILE), section(z, LADDER), smooth(78, 180, x) * smooth(-30, -48, z));
  if (x > -236 && x < 0 && z > -312 && z < -95) {
    const tram = section(x, tramLine);
    const queens = section(x, queensLine);
    const offset = lerp(tram + 250, queens + 194, clamp((z - tram) / (queens - tram)));
    const blend = smooth(-236, -213, x) * smooth(0, -32, x) * smooth(-312, -250, z) * smooth(-95, -139, z);
    h = lerp(h, section(z - offset, PROFILE), blend);
  }
  // The harbour plain reaches further inland at the mouth of Queen Street.
  // The grade then rises south past Hollywood Road and the hospital.
  if (x > 365 && z < 57) {
    const plain = section(z, [
      [-342, 3.6],
      [-276, 3.6],
      [-252, 4.1],
      [-218, 5.39],
      [-192, 6.72],
      [-165, 9.73],
      [-140, 15.4],
      [-101, 23],
      [-55, 31.65],
      [0, 43],
      [57, 59],
    ]);
    const east = section(z, [
      [-342, 3.6],
      [-264, 3.6],
      [-215, 3.9],
      [-166, 5.78],
      [-115, 8.3],
      [-80, 11.7],
      [-40, 21.1],
      [0, 30.2],
      [57, 59],
    ]);
    h = lerp(h, lerp(plain, east, smooth(650, 806, x)), smooth(365, 552, x) * smooth(57, 31, z));
  }
  // Bonham Road climbs above Hospital Road on a broad shoulder of the hill.
  if (x > 350 && x < 630 && z < 32) {
    const shoulder = smooth(350, 390, x) * smooth(630, 528, x) * smooth(32, 0, z) * smooth(-179, -133, z);
    h = lerp(
      h,
      section(z, [
        [-179, 13.6],
        [-140, 23.85],
        [-105, 31.2],
        [-78, 36.7],
        [-30, 43.6],
        [0, 48.8],
        [32, 55],
      ]),
      shoulder,
    );
  }
  const up = smooth(120, 260, z);
  h += up * (noise(x * 0.009, z * 0.009) * 13 + noise(x * 0.03, z * 0.03) * 3.2);
  h -= up * 26 * smooth(200, 480, Math.abs(x - 40)); // the spur falls away east and west
  h -= smooth(-280, -480, x) * smooth(-150, 40, z) * 9;
  // Kennedy Town coastal basin west of -245: flat floor from Belcher Bay to the foot of the hillside,
  // continuing beneath The Westwood. Its roof garden is elevated above the street.
  if (x < -245) {
    const cz = coastZ(x);
    const tz = toeZ(x);
    if (z < tz + 125) {
      const basin = lerp(3.6, 5.5, clamp((z - cz) / Math.max(20, tz - cz)));
      const west = smooth(-245, -305, x);
      const south = 1 - smooth(tz, tz + 125, z);
      h = lerp(h, basin, west * south);
    }
    // Shop floors continue across Collinson Street. The hillside starts behind the mall.
    const across = (x + 358) * 0.889 + (z + 156) * 0.458;
    const along = (x + 358) * 0.458 - (z + 156) * 0.889;
    const inland = Math.max(across - 67, -along - 46, along - 55, 4 - across);
    if (inland < 44) h = lerp(4.65, h, smooth(0, 44, inland));
    // The tree-lined rock cutting faces the lower side of Belcher’s Street.
    if (x < -320 && z > -100) {
      const { u, v } = fromPraya(x, z);
      const bank = smooth(5, 18, u) * smooth(85, 71, u) * smooth(0, 10, v - 60 + u * 0.17);
      if (bank > 0) h = lerp(h, Math.max(h, 10.6), bank);
    }
  }
  // Behind the downhill kerb below Hung Hing Ying, spread Bonham's drop
  // over the whole bank rather than a single steep triangle beside the houses.
  if (x > -79 && x < 75 && z > -145 && z < -66) {
    const bend = roadsNear(x, z, 37).find(({ road: r, side }) => r.id === 'PFL' && side > 0);
    if (bend) {
      const weight = smooth(-79, -46, x) * smooth(75, 42, x) * smooth(37, 16, bend.d);
      const bank = bend.y - 0.48 * Math.max(0, bend.d - verge(bend.road) - 1);
      h = lerp(h, bank, weight);
    }
  }
  // the western flank runs down to Pok Fu Lam Road, which would otherwise lie in a trench fifty metres deep
  const flank = 57 + (z - 140) * 0.04 + Math.max(0, x + 345) * 0.6;
  if (h > flank) h = lerp(h, flank, smooth(60, 150, z));
  // Follow the switchbacks, rather than carving a sheer trench through
  // the north-south height profile. Hatton's outside drops to the rail.
  if (x > -158 && x < 141 && z > 155 && z < 398) {
    const n = roadsNear(x, z, 35).find(({ road: r }) => r.hill);
    if (n) {
      const blend = smooth(35, 11, n.d) * smooth(155, 182, z);
      const run = Math.max(0, n.d - n.road.hw);
      const rise = n.side * run * (n.side < 0 ? 0.38 : 0.16);
      h = lerp(h, n.y + rise, blend);
    }
  }
  if (x < -332 && z > 80 && z < 430) {
    // Blend smoothly across all nearby Pokfield and Smithfield samples so hairpins never create Voronoi cliffs.
    let [ws, ys, wm] = [0, 0, 0];
    const south = smooth(80, 130, z);
    for (const id of ['PKF', 'SMI']) {
      const r = road(id);
      for (let i = 0; i < r.n; i += 2) {
        const d = Math.hypot(x - r.x[i], z - r.z[i]);
        if (d >= 85) continue;
        const w = smooth(85, 10, d) * south;
        if (w <= 0) continue;
        const run = Math.max(0, d - r.hw);
        const target = r.y[i] + clamp(h - r.y[i], -run * 0.2, run * 0.2);
        const p = w ** 2.5;
        ws += p;
        ys += p * target;
        wm = Math.max(wm, w);
      }
    }
    if (ws > 0) h = lerp(h, ys / ws, wm);
  }
  return h;
}

/** Terrain before roads are cut into it. */
export function naturalHeight(x: number, z: number) {
  let h = baseHeight(x, z);
  for (const p of PADS) {
    const d = Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1);
    const apron = p.name === 'battery' ? 40 : 9;
    if (d < apron) h = lerp(p.y, h, smooth(0, apron, d));
  }
  // Through University Street out to Cheng Yu Tung: meet the existing
  // Haking Wong terrace, clear of the C1 bridge and the bus stop below.
  const westBank = Math.max(-278 - x, x + 232, 2 - z, z - 30);
  if (westBank < 9) h = lerp(56, h, smooth(0, 9, westBank));
  // Eliot and May stand parallel on two shelves above the museum.
  // Align the bank between them to the long walls, so the ground rises
  // behind Eliot rather than cutting through its lower windows.
  if (x > 80 && x < 160 && z > 30 && z < 108) {
    const c = Math.cos(0.33),
      s = Math.sin(0.33);
    const across = (x - 117.5) * c - (z - 64.3) * s;
    const uphill = (x - 117.5) * s + (z - 64.3) * c;
    const edge = Math.max(Math.abs(across) - 18, -12 - uphill, uphill - 23);
    const level = lerp(57.5, 63.2, smooth(-1, 9, uphill));
    h = lerp(level, h, smooth(0, 10, edge));
  }
  // Seat the Lodge on the bend, leaving the camber to the road below.
  const lodge = Math.max(Math.abs(x - 139.5) - 11, Math.abs(z - 119.25) - 7);
  if (lodge < 7) h = lerp(73.7, h, smooth(0, 7, lodge));
  // Seat the granite landing below the curved portico. Its outer step
  // meets the footway before the grade falls away to Western Street.
  if (x >= 156 && x <= 168 && z >= -62 && z <= -53) h = Math.min(h, 40.95);
  // Carry the uphill grade down the full distance from Pokfield's hairpin
  // to the back of the Smithfield terrace. Start the rock cut well clear of the flats.
  if (x > -510 && x < -395 && z > 53 && z < 145) {
    const bend = roadsNear(x, z, 61).find((n) => n.road.id === 'PKF');
    if (bend) {
      const grade = bend.y - Math.max(0, bend.d - verge(bend.road) - 1.4) * 0.88;
      const weight = smooth(-510, -485, x) * smooth(-395, -428, x) * smooth(53, 74, z) * smooth(145, 122, z);
      h = lerp(h, Math.max(h, grade), weight);
    }
  }
  // The station, market and play deck occupy the cut at the foot of the hill.
  if (x < -460 && z > 70) {
    const { u, v } = fromSmithfield(x, z);
    const edge = Math.max(90 - v, v - 149, u - 76, u + (v - 103) * 0.69 - 77);
    const rise = Math.max(0, v - 94);
    const forbes = Math.min(9.88, 6.5 + 0.134 * rise);
    const smith = 6.5 + 0.14 * rise;
    const apronA = smooth(4, 12, u) * smooth(116, 125, v);
    const apronB = smooth(44, 53, u) * (1 - smooth(105, 117, v));
    const cut = lerp(lerp(forbes, smith, smooth(-16, 0, u)), 12.08, apronA);
    const plaza = lerp(cut, 6.58, apronB);
    if (edge < 15) h = lerp(plaza, h, smooth(0, 15, edge));
  }
  return h;
}
export const verge = (r: Road) => r.hw + (r.walk || 0.8);

// The gate and projecting eaves sit inside a recess in the uphill wall.
export const bankEdge = (r: Road, i: number, side: number) =>
  verge(r) + (r.id === 'PFL' && side < 0 && r.x[i] > 122 && r.x[i] < 139 ? 1.42 : 0.3);

function carvedHeight(x: number, z: number) {
  let h = naturalHeight(x, z);
  const near = roadsNear(x, z, 25);
  let ws = 0,
    ys = 0,
    wm = 0;
  for (const n of near) {
    // Leave a level threshold outside the shops and spread the climb at the
    // west end of Third Street, where it turns uphill above Queen's Road.
    const e = verge(n.road);
    const returnBend = n.road.id === 'PFL' && x > 15 && x < 65;
    // The four-metre terrain diagonal must stay below the whole
    // gate recess. The rise belongs behind the retaining wall.
    const gate = n.road.id === 'PFL' && n.side < 0 && x > 111 && x < 149;
    const apron = gate ? 5.1 : returnBend ? 3.2 : n.road.id === 'QRW' && x > -230 && x < 0 ? 1.9 : 1.6;
    const turn = n.road.id === 'THI' && x < 77 ? smooth(77, 42, x) * smooth(-91, -114, z) : 0;
    // Spread the cut below the towers on the upper Smithfield hairpin.
    const bend = n.road.id === 'SMI' ? smooth(176, 188, z) * smooth(208, 198, z) : 0;
    const slope =
      n.road.id === 'HUP'
        ? 6
        : n.road.id === 'QRW'
          ? 6 * smooth(-290, -246, x) * smooth(-100, -150, x)
          : ['HOS', 'HOLLY', 'PYN'].includes(n.road.id) ||
              (n.road.id === 'HIG' && x > 450) ||
              (n.road.id === 'PFL' && x > 560)
            ? 12
            : 0;
    const w = 1 - smooth(e + apron, e + (n.road.hill ? 9 : 7 + turn * 10 + bend * 4 + slope), n.d);
    if (w <= 0) continue;
    const p = w ** 6;
    ws += p;
    ys += p * n.y;
    wm = Math.max(wm, w);
  }
  if (ws > 0) h = lerp(h, ys / ws, wm);
  // The A1 doors open onto the uphill pavement in a cut below the campus walk.
  if (x > -79 && x < -44 && z > -48 && z < -31) {
    const blend = smooth(-79, -70, x) * smooth(-44, -53, x) * smooth(-48, -44, z) * smooth(-31, -39, z);
    h = lerp(h, 46.62, blend);
  }
  // Keep the pavement supporting the footbridge stair level to its back edge.
  if (x > -122 && x < -84 && z > -69 && z < -53)
    h = lerp(h, 47.02, smooth(-122, -115, x) * smooth(-84, -91, x) * smooth(-69, -62, z) * smooth(-53, -57, z));
  // The bank behind the first bend runs up to Chiu Sheung School.
  const bank = Math.max(Math.abs(x + 132) - 4, Math.abs(z + 82) - 5);
  if (bank < 7) h = lerp(35.4 - 0.65 * (x + 132) + 0.4 * (z + 82), h, smooth(0, 7, bank));
  // The two Yuk Ming blocks stand on the sloping podium between the fork and Third Street.
  const yuk = Math.max(Math.abs(x - 7) - 12, Math.abs(z + 130) - 4);
  if (yuk < 5) h = lerp(24.11 + 10.48 * smooth(-138, -121, z), h, smooth(0, 5, yuk));
  // Run the terrace between Queen's Road and the inside of the Hill Road bend
  // at a steady grade instead of two intersecting cuts.
  const terrace = Math.max(Math.abs(x + 120) - 5, Math.abs(z + 143) - 5);
  if (terrace < 10) h = lerp(Math.max(11.75, 12.15 + (z + 146.5) * 0.88 - (x + 120) * 0.27), h, smooth(0, 10, terrace));
  // Smooth the hillside bank between Hospital Road and Po Yan Street so it stays climbable.
  const poYanBank = Math.max(Math.abs(x - 534) - 6, Math.abs(z + 82) - 8);
  if (poYanBank < 8) h = lerp(31.8 - 0.35 * (x - 534) + 0.32 * (z + 82), h, smooth(0, 8, poYanBank));
  // A level landing inside the station, with a short ramp down to Smithfield.
  if (x < -530 && x > -573 && z > 126 && z < 170) {
    const { u, v } = fromSmithfield(x, z);
    h = lerp(h, 12.08, smooth(7, 11, u) * smooth(26, 22, u) * smooth(14, 8, Math.abs(v - 134)));
  }
  // Grade the lawn and the play surfaces level, easing back down to the surrounding footways.
  if (x < -395 && x > -530 && z > -155 && z < -20) {
    const { u, v } = fromPraya(x, z);
    const apron = Math.max(Math.abs(u + 7) - 47, Math.abs(v + 29) - 11);
    if (apron < 4) h = lerp(4.14, h, smooth(0, 4, apron));
  }
  // Submerge Belcher Bay just outside the seawall gently enough to avoid sheer banks near shoreline buildings.
  const cz = coastZ(x);
  if (x < -200 && z < cz - 1.5) h = lerp(h, -2.0, smooth(cz - 1.5, cz - 8.5, z));
  // Carve enclosed sunken site strictly behind King's College's retaining walls (all roads stay fixed).
  if (x >= 133.0 && x <= 160.0 && z >= -94.0 && z <= -65.5) h = Math.min(h, 37.35);
  if (x >= 136.0 && x <= 153.5 && z >= -65.5 && z <= -59.0) h = Math.min(h, 37.35);
  if (x >= 133.0 && x <= 136.0 && z >= -65.5 && z <= -61.0) h = Math.min(h, 37.35);
  if (x >= 141.0 && x <= 153.5 && z >= -59.0 && z <= -55.9) h = Math.min(h, 37.35);
  // Leave room under the join between the lower walk and the curved entrance steps.
  if (x >= 155.0 && x < 156.0 && z >= -65.0 && z <= -58.2) h = Math.min(h, 40.1);
  if (x >= 156.0 && x <= 165.0 && z >= -65.0 && z <= -58.2) h = Math.min(h, 40.3);
  // three more points of the grid lie under the curved steps
  if (x >= 165.0 && x <= 167.0 && z >= -64.0 && z <= -61.0) h = Math.min(h, 40.3);
  if (x >= 155.0 && x <= 160.0 && z >= -58.2 && z <= -55.9) h = Math.min(h, 40.3);
  return h;
}

// Baked height grid, shared by renderer, physics and gameplay
const HSTEP = 3.25;
export const HNX = Math.round(SIZE.x / HSTEP) + 1,
  HNZ = Math.round(SIZE.z / HSTEP) + 1;
export const HEIGHTS = new Float32Array(HNX * HNZ);
for (let j = 0; j < HNZ; j++)
  for (let i = 0; i < HNX; i++)
    HEIGHTS[j * HNX + i] = carvedHeight(BOUNDS.minX + (i / (HNX - 1)) * SIZE.x, BOUNDS.minZ + (j / (HNZ - 1)) * SIZE.z);

/** The three indices and weights for the terrain triangle under a spot.
 * Each pavement sample and each packed vertex needs one, so keep it flat. */
export function corners(x: number, z: number) {
  const fx = Math.min(HNX - 1.001, Math.max(0, ((x - BOUNDS.minX) / SIZE.x) * (HNX - 1)));
  const fz = Math.min(HNZ - 1.001, Math.max(0, ((z - BOUNDS.minZ) / SIZE.z) * (HNZ - 1)));
  const i = Math.floor(fx),
    j = Math.floor(fz);
  const u = fx - i,
    v = fz - j,
    o = j * HNX + i;
  return u + v <= 1
    ? { a: o, b: o + 1, c: o + HNX, wa: 1 - u - v, wb: u, wc: v }
    : { a: o + HNX + 1, b: o + HNX, c: o + 1, wa: u + v - 1, wb: 1 - u, wc: 1 - v };
}
export function heightAt({ a, b, c, wa, wb, wc }: ReturnType<typeof corners>) {
  return HEIGHTS[a] * wa + HEIGHTS[b] * wb + HEIGHTS[c] * wc;
}
/** Height of the ground as it is drawn and walked on: flat across each triangle. */
export const terrainY = (x: number, z: number) => heightAt(corners(x, z));
export const KERB = 0.16;
/** Walkable surface height (kerbs and carriageways included, flyover excluded). */
export function groundY(x: number, z: number) {
  const near = roadsNear(x, z, 13);
  for (const n of near) if (n.d <= n.road.hw) return n.y;
  for (const n of near) if (n.d <= n.road.hw + n.road.walk) return n.y + KERB;
  return terrainY(x, z);
}

// Places, for the HUD, the map and missions
export interface Place {
  id: string;
  name: string;
  zh: string;
  x: number;
  z: number;
  r: number;
}
export const PLACES: Place[] = [
  // The small labels follow the entrance terraces rather than the roofs.
  { id: 'eliot', name: 'Eliot Hall', zh: '儀禮堂', x: 115, z: 57, r: 12 },
  { id: 'may', name: 'May Hall', zh: '梅堂', x: 120, z: 74, r: 12 },
  { id: 'meng-wah', name: 'Meng Wah Complex', zh: '明華綜合大樓', x: 82.77, z: 77.8, r: 18 },
  { id: 'lodge', name: 'University Lodge', zh: '大學道一號', x: 141.6, z: 129, r: 13 },
  { id: 'tang', name: 'Tang Chi Ngong Building', zh: '鄧志昂樓', x: 133, z: -11, r: 13 },
  { id: 'run-run', name: 'Run Run Shaw Building', zh: '邵逸夫樓', x: 15, z: 64.1, r: 14 },
  { id: 'runme', name: 'Runme Shaw Building', zh: '邵仁枚樓', x: 52, z: 62.8, r: 14 },
  { id: 'shaw', name: 'Shaw Podium', zh: '邵逸夫平台', x: 32.5, z: 58.1, r: 13 },
  { id: 'starr', name: 'Starr Hall', zh: '施德堂', x: -303, z: -16, r: 13 },
  { id: 'lady-ho-tung', name: 'Lady Ho Tung Hall', zh: '何東夫人紀念堂', x: -273, z: -30, r: 13 },
  { id: 'inno', name: 'Tam Wing Fan Innovation Wing', zh: '譚榮芬創科翼', x: 2.6, z: 56.3, r: 10 },
  { id: 'chow-yei-ching', name: 'Chow Yei Ching Building', zh: '周亦卿樓', x: -142.55, z: 23, r: 12 },
  { id: 'simon-lee', name: 'Simon K.Y. Lee Hall', zh: '李國賢堂', x: -115.4, z: 23, r: 12 },
  { id: 'haking-wong', name: 'Haking Wong Building', zh: '黃克競樓', x: -82.7, z: 23, r: 16 },
  { id: 'inno-two', name: 'Innovation Wing Two', zh: '譚榮芬創科翼二期', x: 15, z: 59.1, r: 6 },
  { id: 'james-lee', name: 'Stephen Hui Geological Museum', zh: '許士芬地質博物館', x: -12.9, z: 64.8, r: 10 },
  { id: 'main', name: 'Main Building', zh: '本部大樓', x: 1.5, z: -33, r: 38 },
  { id: 'hhy', name: 'Hung Hing Ying Building', zh: '孔慶熒樓', x: 2.5, z: -72, r: 8 },
  { id: 'museum', name: 'University Museum', zh: '美術博物館', x: 76, z: -14, r: 20 },
  { id: 'library', name: 'Main Library', zh: '圖書館', x: 0, z: 15, r: 22 },
  { id: 'street', name: 'University Street', zh: '大學街', x: -90, z: 40, r: 70 },
  { id: 'lily', name: 'Lily Pond', zh: '荷花池', x: 6, z: 100, r: 36 },
  { id: 'centennial', name: 'Centennial Campus', zh: '百周年校園', x: -209, z: 8, r: 58 },
  { id: 'battery', name: 'Pinewood Battery', zh: '松林炮台', x: -95, z: 385, r: 52 },
  { id: 'lfs', name: 'Lung Fu Shan', zh: '龍虎山', x: 90, z: 270, r: 150 },
  { id: 'pier', name: 'Western Cargo Pier', zh: '西環貨運碼頭', x: 40, z: -334, r: 90 },
  { id: 'kings', name: "King's College", zh: '英皇書院', x: 148, z: -73, r: 34 },
  { id: 'barracks', name: 'Western Barracks', zh: '西區軍營', x: 155, z: -18, r: 16 },
  { id: 'rhenish', name: 'Chinese Rhenish Church', zh: '禮賢會香港堂', x: 179, z: -24, r: 15 },
  { id: 'kwan-yick-iii', name: 'Kwan Yick Building Phase III', zh: '均益大廈第三期', x: 145, z: -286.65, r: 34 },
  { id: 'westwood', name: 'The Westwood', zh: '西寶城', x: -310, z: -149, r: 32 },
  { id: 'ki-ling', name: "Ki Ling Lane Children's Playground", zh: '奇靈里兒童遊樂場', x: 227, z: -256, r: 13 },
  { id: 'syp', name: 'Sai Ying Pun', zh: '西營盤', x: 240, z: -200, r: 130 },
  { id: 'stt', name: 'Shek Tong Tsui', zh: '石塘咀', x: -230, z: -200, r: 120 },
  { id: 'kennedy-town', name: 'Kennedy Town', zh: '堅尼地城', x: -535, z: 30, r: 125 },
  { id: 'kennedy-station', name: 'Kennedy Town Station', zh: '堅尼地城站', ...KET_EXITS.A, r: 33 },
  { id: 'western-market', name: 'Western Market', zh: '西港城', x: 757.1, z: -246.05, r: 32 },
  { id: 'cadogan', name: 'Cadogan Street', zh: '加多近街', x: -693, z: 63, r: 30 },
  { id: 'wholesale', name: 'Western Wholesale Food Market', zh: '西區副食品批發市場', x: -38, z: -404, r: 85 },
  { id: 'whc', name: 'Western Harbour Crossing', zh: '西區海底隧道', x: 245, z: -395, r: 75 },
  { id: 'sun-yat-sen', name: 'Sun Yat Sen Memorial Park', zh: '中山紀念公園', x: 466, z: -396, r: 95 },
  { id: 'tram-depot', name: 'Whitty Street Tram Depot', zh: '屈地街電車廠', x: -245, z: -275, r: 34 },
  { id: 'promenade', name: 'Belcher Bay Promenade', zh: '卑路乍灣海濱長廊', x: -437, z: -190, r: 26 },
  { id: 'lo-pan', name: 'Lo Pan Temple', zh: '魯班先師廟', x: -374, z: 8, r: 25 },
  { id: 'belcher-bay-park', name: 'Belcher Bay Park', zh: '卑路乍灣公園', x: -454, z: -91, r: 34 },
  { id: 'kennedy-town-pool', name: 'Kennedy Town Swimming Pool', zh: '堅尼地城游泳池', x: -382, z: -167, r: 24 },
];
export function placeAt(x: number, z: number) {
  let best: Place | null = null,
    b = 1;
  for (const p of PLACES) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d < b) {
      b = d;
      best = p;
    }
  }
  return best;
}
