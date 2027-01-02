/** Bespoke parks in Sheung Wan east of Eastern Street:
 * King George V Memorial Park (`佐治五世紀念公園`), Hollywood Road Park (`荷李活道公園`),
 * and Queen Street Rest Garden (`皇后街休憩花園`). */
import { CylinderGeometry } from 'three/webgpu';

import { type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { hipRoof, move, paint, steps } from '../buildings/arch';
import { metal } from '../buildings/facade';
import { nameBoard } from '../buildings/name-board';
import { mass } from '../buildings/western-civic';
import { railing, roundPost } from '../colliders';
import { groundY } from '../layout';
import { bench } from './belcher-bay-park';

const pitchGreen = paint('#2d6d4e');
const pitchLine = paint('#f2f0e6');
const courtApron = paint('#9a968b');
const fenceGreen = metal('#23543d');
const granite = paint('#c7bfb0');
const darkGranite = paint('#8a847a');
const whitewash = paint('#f3ede0');
const greenCoping = paint('#1f644a');
const redLacquer = paint('#95261c');
const gold = paint('#e0a542');
const water = paint('#1e5754', 0.14, 0.25);
const lilyPad = paint('#3f7a44');
const soil = paint('#52402d');
const lamp = paint('#ffedb9', 0.4, 0, 1.45);
const paver: Style = { mat: 'walk' };

/** Whether `(x, z)` lies inside any of the three Sheung Wan parks (for keeping random forest clear). */
export function inSheungWanPark(x: number, z: number) {
  return (
    (x >= 373 && x <= 425 && z >= -157 && z <= -119) || // King George V Memorial Park
    (x >= 585 && x <= 623 && z >= -189 && z <= -159) || // Hollywood Road Park
    (x >= 567 && x <= 577 && z >= -229 && z <= -219) // Queen Street Rest Garden (clear of QST carriageway)
  );
}

function lampPost(k: GeometryBuilder, x: number, y: number, z: number, h = 3.8) {
  k.add(fenceGreen, new CylinderGeometry(0.06, 0.08, h, 8), move(x, y + h / 2, z));
  roundPost(k, x, y, z, 0.08, h);
  k.add(lamp, new CylinderGeometry(0.24, 0.14, 0.38, 8), move(x, y + h + 0.12, z));
  k.add(fenceGreen, new CylinderGeometry(0.07, 0.31, 0.14, 8), move(x, y + h + 0.36, z));
  const [wx, , wz] = k.world(x, y, z);
  addLight(wx, wz, 8, '#ffebc0', 0.45, undefined, y + h);
}

/** King George V Memorial Park (`佐治五世紀念公園`): sunken lower pitch + central stone stairs + upper memorial terrace. */
function kingGeorgeV(k: GeometryBuilder) {
  const lowerY = 24.6;
  const upperY = 28.0;
  // Lower sports terrace (x: 376..422, z: -155..-137, flush with the retaining wall at -136.6).
  const courtX = 399;
  const courtZ = -146.0;
  const courtW = 46;
  const courtD = 18;
  mass(k, courtApron, courtX, 14, courtZ, courtW, lowerY - 14, courtD);
  // Green 5-a-side football / basketball pitch centred north of the stairs.
  const pitchZ = -147.8;
  const pitchD = 12.6;
  mass(k, pitchGreen, courtX, lowerY, pitchZ, courtW - 4, 0.06, pitchD);
  const py = lowerY + 0.065;
  const pw = courtW - 5.2;
  const pd = pitchD - 1.2;
  // Outer touchlines, halfway line, and centre circle segments.
  for (const s of [-1, 1]) {
    k.box(pitchLine, courtX, py, pitchZ + (s * pd) / 2, pw, 0.02, 0.14, 'b');
    k.box(pitchLine, courtX + (s * pw) / 2, py, pitchZ, 0.14, 0.02, pd, 'b');
    // Penalty boxes.
    k.box(pitchLine, courtX + s * (pw / 2 - 4.2), py, pitchZ, 0.12, 0.02, 7.2, 'b');
    for (const tz of [-3.6, 3.6]) {
      k.box(pitchLine, courtX + s * (pw / 2 - 2.1), py, pitchZ + tz, 4.2, 0.02, 0.12, 'b');
    }
    // Mini football goals (solid posts + crossbar).
    const gx = courtX + s * (pw / 2 + 0.1);
    for (const gz of [-1.8, 1.8]) mass(k, pitchLine, gx, lowerY, pitchZ + gz, 0.1, 2.0, 0.1);
    mass(k, pitchLine, gx, lowerY + 1.95, pitchZ, 0.1, 0.1, 3.7);
  }
  k.box(pitchLine, courtX, py, pitchZ, 0.14, 0.02, pd, 'b');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    k.box(pitchLine, courtX + Math.cos(a) * 2.5, py, pitchZ + Math.sin(a) * 2.5, 0.25, 0.02, 0.25, 'b');
  }

  // Dark-green chain-link perimeter fence posts and rails enclosing the raised deck edges.
  const fenceSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 3.2));
    for (let i = 0; i <= n; i++) {
      const fx = x0 + ((x1 - x0) * i) / n;
      const fz = z0 + ((z1 - z0) * i) / n;
      k.box(fenceGreen, fx, lowerY, fz, 0.09, 3.0, 0.09);
    }
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const horizontal = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    for (const h of [0.8, 1.9, 2.95]) {
      k.box(fenceGreen, mx, lowerY + h, mz, horizontal ? len : 0.06, 0.06, horizontal ? 0.06 : len);
    }
    railing([x0, lowerY + 1.5, z0], [x1, lowerY + 1.5, z1]);
  };
  fenceSegment(376.4, -154.6, 421.6, -154.6);
  fenceSegment(376.4, -154.6, 376.4, -138.2);
  fenceSegment(421.6, -154.6, 421.6, -138.2);

  // 4 tall corner floodlight masts illuminating the pitch.
  for (const fx of [377.2, 420.8]) {
    for (const fz of [-153.8, -138.8]) {
      k.add(fenceGreen, new CylinderGeometry(0.11, 0.16, 8.6, 8), move(fx, lowerY + 4.3, fz));
      roundPost(k, fx, lowerY, fz, 0.16, 8.6);
      mass(k, darkGranite, fx, lowerY + 8.5, fz, 0.9, 0.45, 0.45);
      k.box(lamp, fx, lowerY + 8.42, fz, 0.82, 0.12, 0.36);
      addLight(fx, fz, 13, '#fff6dd', 0.8, undefined, lowerY + 8.4);
    }
  }

  // Stone retaining wall dividing lower court (z=-137) from upper promenade (z=-135).
  mass(k, darkGranite, 385.5, 16, -136.6, 18.8, upperY - 16, 2.8);
  mass(k, darkGranite, 412.5, 16, -136.6, 18.8, upperY - 16, 2.8);
  // Central grand stone staircase climbing from lower court (z=-141, y=24.6) up towards +z to upper terrace (z=-135, y=28.0).
  k.at(399, lowerY, -141.0, Math.PI, () => {
    steps(k, 8.0, upperY - lowerY, 6.0, granite);
    for (let i = 0; i < 10; i++) {
      const top = lowerY + (i * (upperY - lowerY)) / 10;
      mass(k, darkGranite, 0, 16 - lowerY, -(i + 0.5) * 0.6, 8.0, top - 16, 0.62);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const tierTop = ((i + 1) / 5) * (upperY - lowerY) + 0.92;
        mass(k, granite, s * 4.21, 0, -(i + 0.5) * 1.2, 0.42, tierTop, 1.22);
      }
    }
  });

  // Upper granite memorial terrace (x: 375..423, z: -135..-121).
  mass(k, granite, 399, 18, -128, 48, upperY - 18, 14);
  mass(k, paver, 399, upperY - 0.1, -128, 46.8, 0.12, 13.0);
  // Granite coping parapet along the upper terrace north drop-off, flush with stair cheek walls.
  mass(k, granite, 384.9, upperY, -135.4, 19.8, 0.92, 0.42);
  mass(k, granite, 413.1, upperY, -135.4, 19.8, 0.92, 0.42);
  // Classic stone entrance pavilion / archway centred on the upper terrace.
  k.at(399, upperY, -122.4, Math.PI, () => {
    for (const s of [-1, 1]) {
      mass(k, granite, s * 3.1, 0, 0, 0.9, 4.4, 0.9);
      mass(k, darkGranite, s * 3.1, 4.4, 0, 1.1, 0.32, 1.1);
    }
    mass(k, granite, 0, 4.1, 0, 7.6, 0.55, 1.2);
    hipRoof(k, -4.1, 4.1, -1.0, 1.0, 4.65, 1.35);
    nameBoard(k, '佐治五世紀念公園', 0, 3.45, 0.62, 5.4, 0.85);
  });
  // Perimeter granite planters along the upper promenade (soil topped with trees planted in nature.ts).
  for (const px of [380, 389, 409, 418]) {
    mass(k, darkGranite, px, upperY, -124.2, 3.2, 0.55, 2.2);
    mass(k, soil, px, upperY + 0.48, -124.2, 2.8, 0.12, 1.8);
  }
  // Upper terrace benches & lamps.
  for (const bx of [383, 393, 405, 415]) {
    k.at(bx, upperY, -133.2, 0, () => bench(k));
    lampPost(k, bx, upperY, -134.2, 3.6);
  }
  // Short entrance steps down from upper terrace to Hospital Road (south) and Eastern St (west).
  const southGnd = groundY(399, -119.2);
  if (upperY - southGnd > 0.25) {
    k.at(399, southGnd, -119.2, 0, () => steps(k, 5.6, upperY - southGnd, 1.8, granite));
  } else if (southGnd - upperY > 0.25) {
    k.at(399, upperY, -121.0, Math.PI, () => steps(k, 5.6, southGnd - upperY, 1.8, granite));
  }
  const westGnd = groundY(373.2, -128);
  if (upperY - westGnd > 0.25) {
    k.at(373.2, westGnd, -128, -Math.PI / 2, () => steps(k, 4.0, upperY - westGnd, 1.8, granite));
  } else if (westGnd - upperY > 0.25) {
    k.at(375.0, upperY, -128, Math.PI / 2, () => steps(k, 4.0, westGnd - upperY, 1.8, granite));
  }
}

/** Hollywood Road Park (`荷李活道公園`): whitewashed wall, green tile coping, moon gates, lotus pond, zigzag bridge & pavilion. */
function hollywoodRoadPark(k: GeometryBuilder) {
  const y = 9.4;
  const cx = 604;
  const cz = -174;
  const w = 32;
  const d = 24;
  // Solid retaining platform levelling the 7.2..11.2 m slope.
  mass(k, darkGranite, cx, 2, cz, w, y - 2, d);
  mass(k, paver, cx, y - 0.1, cz, w - 0.4, 0.12, d - 0.4);

  // Perimeter Chinese whitewashed garden wall capped with emerald-green glazed coping.
  const wallH = 2.4;
  const gateW = 4.0;
  // North & south walls split around wide moon-gate portals.
  for (const s of [-1, 1]) {
    const wz = cz + s * (d / 2 - 0.35);
    const segW = (w - gateW) / 2;
    for (const side of [-1, 1]) {
      const wx = cx + side * (gateW / 2 + segW / 2);
      mass(k, whitewash, wx, y, wz, segW, wallH, 0.48);
      mass(k, greenCoping, wx, y + wallH, wz, segW + 0.1, 0.28, 0.68);
    }
    // Moon-gate portal frame & lintel.
    for (const side of [-1, 1]) {
      mass(k, whitewash, cx + side * (gateW / 2 + 0.35), y, wz, 0.7, wallH + 1.0, 0.64);
    }
    mass(k, whitewash, cx, y + wallH + 0.4, wz, gateW + 1.4, 0.75, 0.66);
    mass(k, greenCoping, cx, y + wallH + 1.15, wz, gateW + 1.8, 0.32, 0.92);
    // Approach steps connecting moon gates to street grade (steps climbs along local -z).
    const outGnd = groundY(cx, wz + s * 1.95);
    if (y - outGnd > 0.25) {
      k.at(cx, outGnd, wz + s * 1.95, s > 0 ? 0 : Math.PI, () => steps(k, 3.6, y - outGnd, 1.8, granite));
    } else if (outGnd - y > 0.25) {
      k.at(cx, y, wz + s * 0.15, s > 0 ? Math.PI : 0, () =>
        steps(k, 3.6, outGnd - y, Math.max(1.8, outGnd - y), granite),
      );
    }
  }
  nameBoard(k, '荷李活道公園', cx, y + 2.55, cz + d / 2 + 0.08, 4.8, 0.82);

  // East & west solid garden walls.
  for (const s of [-1, 1]) {
    const wx = cx + s * (w / 2 - 0.35);
    mass(k, whitewash, wx, y, cz, 0.48, wallH, d);
    mass(k, greenCoping, wx, y + wallH, cz, 0.68, 0.28, d + 0.1);
  }

  // Central ornamental lotus pond (x: 594..610, z: -179..-169), clear of the east-bank pavilion.
  const pondX = 602;
  const pondW = 16;
  const pondD = 10;
  // Granite coping curb enclosing the pond.
  for (const s of [-1, 1]) {
    mass(k, granite, pondX, y, cz + (s * pondD) / 2, pondW + 0.6, 0.38, 0.48);
    mass(k, granite, pondX + (s * pondW) / 2, y, cz, 0.48, 0.38, pondD + 0.6);
  }
  // Recessed dark jade-teal pond water surface + solid basin floor.
  mass(k, water, pondX, y + 0.08, cz, pondW - 0.5, 0.12, pondD - 0.5);
  // Decorative lily pads.
  for (const [lx, lz, lw] of [
    [-4.8, -2.5, 0.9],
    [-3.5, -1.8, 0.7],
    [-5.2, 2.2, 0.85],
    [2.4, -2.8, 0.8],
    [3.5, -2.1, 0.65],
    [1.2, 2.6, 0.9],
  ]) {
    k.box(lilyPad, pondX + lx, y + 0.21, cz + lz, lw, 0.015, lw * 0.85, 'b');
  }

  // Chinese zigzag bridge (`九曲橋`) spanning the pond with open red post-and-rail balustrades.
  const segments: [number, number, number, number][] = [
    [pondX - 3.0, cz - 2.5, 1.5, 5.0],
    [pondX - 0.6, cz, 6.3, 1.5],
    [pondX + 1.8, cz + 2.5, 1.5, 5.0],
  ];
  for (const [bx, bz, bw, bd] of segments) {
    mass(k, granite, bx, y, bz, bw, 0.46, bd);
  }
  const railY = y + 0.46;
  const bridgeRail = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 1.25));
    for (let i = 0; i <= n; i++) {
      const rx = x0 + ((x1 - x0) * i) / n;
      const rz = z0 + ((z1 - z0) * i) / n;
      k.box(redLacquer, rx, railY, rz, 0.1, 0.62, 0.1);
      k.box(gold, rx, railY + 0.62, rz, 0.12, 0.07, 0.12);
    }
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    for (const h of [0.28, 0.56]) {
      k.box(redLacquer, mx, railY + h, mz, alongX ? len : 0.07, 0.07, alongX ? 0.07 : len);
    }
    railing([x0, railY + 0.35, z0], [x1, railY + 0.35, z1]);
  };
  // West outer edge (north-to-south) & East outer edge (north-to-south), leaving both 90° turns open.
  bridgeRail(pondX - 3.68, cz - 5.0, pondX - 3.68, cz + 0.68);
  bridgeRail(pondX - 3.68, cz + 0.68, pondX + 1.12, cz + 0.68);
  bridgeRail(pondX + 1.12, cz + 0.68, pondX + 1.12, cz + 5.0);
  bridgeRail(pondX - 2.32, cz - 5.0, pondX - 2.32, cz - 0.68);
  bridgeRail(pondX - 2.32, cz - 0.68, pondX + 2.48, cz - 0.68);
  bridgeRail(pondX + 2.48, cz - 0.68, pondX + 2.48, cz + 5.0);

  // Traditional square Chinese pavilion (`涼亭`) on the east bank, clear of pond & east wall.
  const px = 615.2;
  const pz = -174;
  k.at(px, y, pz, 0, () => {
    mass(k, granite, 0, 0, 0, 5.6, 0.36, 5.6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        k.add(redLacquer, new CylinderGeometry(0.18, 0.2, 3.2, 10), move(sx * 2.1, 1.96, sz * 2.1));
        roundPost(k, sx * 2.1, 0.36, sz * 2.1, 0.2, 3.2);
      }
      // Seated pavilion side rails.
      mass(k, redLacquer, sx * 2.1, 0.36, 0, 0.32, 0.52, 3.8);
    }
    // Upturned green glazed tile pyramidal roof tiers + golden finial.
    mass(k, greenCoping, 0, 3.55, 0, 6.2, 0.38, 6.2);
    mass(k, greenCoping, 0, 3.93, 0, 4.9, 0.58, 4.9);
    mass(k, greenCoping, 0, 4.51, 0, 3.3, 0.62, 3.3);
    mass(k, greenCoping, 0, 5.13, 0, 1.7, 0.55, 1.7);
    mass(k, gold, 0, 5.68, 0, 0.48, 0.65, 0.48);
  });

  // Perimeter planter beds & warm lanterns.
  for (const [bx, bz] of [
    [591.5, -182.5],
    [591.5, -165.5],
    [616.5, -182.5],
    [616.5, -165.5],
  ]) {
    mass(k, darkGranite, bx, y, bz, 3.0, 0.45, 2.4);
    mass(k, soil, bx, y + 0.38, bz, 2.6, 0.1, 2.0);
    lampPost(k, bx, y, bz > cz ? bz - 1.7 : bz + 1.7, 3.0);
  }
  for (const bx of [596, 608]) {
    k.at(bx, y, cz + 8.6, Math.PI, () => bench(k));
  }
}

/** Queen Street Rest Garden (`皇后街休憩花園`) tucked between Queen's Terrace Towers 1 & 2, clear of QST. */
function queenStreetGarden(k: GeometryBuilder) {
  const cx = 572;
  const cz = -224;
  const y = 5.35;
  mass(k, darkGranite, cx, 0, cz, 9, y, 9);
  mass(k, paver, cx, y - 0.1, cz, 8.5, 0.12, 8.5);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mass(k, darkGranite, cx + sx * 3.1, y, cz + sz * 3.1, 2.0, 0.45, 2.0);
      mass(k, soil, cx + sx * 3.1, y + 0.38, cz + sz * 3.1, 1.6, 0.1, 1.6);
    }
    k.at(cx + sx * 2.0, y, cz, sx > 0 ? Math.PI / 2 : -Math.PI / 2, () => bench(k));
  }
  lampPost(k, cx - 3.0, y, cz, 3.2);
  lampPost(k, cx + 3.0, y, cz, 3.2);
  mass(k, granite, cx, y, cz - 4.0, 4.8, 2.1, 0.34);
  nameBoard(k, '皇后街休憩花園', cx, y + 1.05, cz - 3.8, 4.2, 0.72);
}

export function sheungWanParks(k: GeometryBuilder) {
  kingGeorgeV(k);
  hollywoodRoadPark(k);
  queenStreetGarden(k);
}
