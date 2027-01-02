/** Shun Tak Centre (`信德中心`), China Merchants Tower (`招商局大廈`),
 * Hong Kong–Macau Ferry Terminal (`港澳客輪碼頭`), Sky Shuttle Helipad,
 * Infinitus Plaza (`無限極廣場`), Sheung Wan MTR Exit D kiosk, and the
 * two enclosed elevated glass footbridges spanning Connaught Road Central.
 * Respects EDGE.maxX = 864 and keeps towers west of x = 822. */
import { BoxGeometry, CylinderGeometry, Matrix4 } from 'three/webgpu';

import { type GeometryBuilder, hex, type Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { railing, solid, triQuad } from '../colliders';
import { coastZ, road, SEA_Y, verge } from '../layout';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { mass } from './western-civic';

const FLOOR = 3.6;
const concreteLight = paint('#d8d5cc', 0.82, 0.04);
const concreteMid = paint('#a6a49b', 0.86, 0.02);
const concreteDark = paint('#575d60', 0.86, 0.04);
const maroon = paint('#8f292c', 0.55, 0.14);
const creamBand = paint('#e3dfd5', 0.72, 0.06);
const bronzeGlass = paint('#364952', 0.18, 0.58);
const tealGlass = paint('#2e5f70', 0.16, 0.62);
const glassRail: Style = { mat: 'glass', c: hex('#a5cbd1'), a: [0.38, 0, 0.06, 0] };
const silverSteel = metal('#adb7ba', 0.36, 0.72);
const darkSteel = metal('#384145', 0.42, 0.65);
const mtrNavy = paint('#141c26', 0.62, 0.18);
const ferryRed = paint('#c72b28', 0.42, 0.25);
const ferryWhite = paint('#f0efe9', 0.5, 0.15);
const heliPad = paint('#35393d', 0.88, 0.02);
const heliYellow = paint('#e8b830', 0.55, 0.05);
const lampGlow: Style = { mat: 'neon', c: hex('#ffe6b5'), a: [0, 0, 5.2, 0] };
const beacon: Style = { mat: 'neon', c: hex('#ff2e1e'), a: [0, 0, 7, 0] };

const crwNorth = (x: number) => {
  const r = road('CRW');
  let bi = 0;
  for (let i = 1; i < r.n; i++) if (Math.abs(r.x[i] - x) < Math.abs(r.x[bi] - x)) bi = i;
  return r.z[bi] - verge(r) - 0.35;
};

function seawallRail(k: GeometryBuilder, length: number) {
  const n = Math.max(1, Math.ceil(length / 2.6));
  for (let i = 0; i <= n; i++) mass(k, darkSteel, (i / n - 0.5) * length, 0, 0, 0.09, 1.12, 0.09);
  for (const h of [0.24, 0.58, 0.9, 1.1]) mass(k, darkSteel, 0, h, 0, length, 0.06, 0.07);
}

const northEdge = (x: number) => (x < 695 ? coastZ(x) : -386);

/** Reclaimed concrete quay extending from Sun Yat Sen Park (x=675) east to x=852,
 * plus the Inner and Outer Macau Ferry Terminal piers and Sky Shuttle helipad. */
function ferryQuayAndPiers(k: GeometryBuilder) {
  const bot = SEA_Y - 4;
  const xs = [675, 695, 725, 755, 785, 815, 836, 852];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    const zn0 = northEdge(x0);
    const zn1 = northEdge(x1);
    const zs0 = crwNorth(x0);
    const zs1 = crwNorth(x1);
    // just above the ground, which is as high as the quay here and would flicker through it
    const top = FLOOR + 0.03;
    k.sheet(concreteMid, [x0, top, zs0], [x1, top, zs1], [x1, top, zn1], [x0, top, zn0]);
    triQuad([x0, top, zs0], [x1, top, zs1], [x1, top, zn1], [x0, top, zn0]);
    // Outer north & south seawall aprons.
    k.sheet(concreteDark, [x0, bot, zn0], [x1, bot, zn1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    triQuad([x0, bot, zn0], [x1, bot, zn1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    k.sheet(concreteDark, [x1, bot, zs1], [x0, bot, zs0], [x0, FLOOR, zs0], [x1, FLOOR, zs1]);
  }
  // East end seawall cap (strictly inside EDGE.maxX = 864).
  k.sheet(concreteDark, [852, bot, -386], [852, bot, crwNorth(852)], [852, FLOOR, crwNorth(852)], [852, FLOOR, -386]);
  triQuad([852, bot, -386], [852, bot, crwNorth(852)], [852, FLOOR, crwNorth(852)], [852, FLOOR, -386]);

  // Seawall promenade kerb and safety rail along the main quay.
  mass(k, concreteLight, 773.5, FLOOR, -385.6, 157, 0.36, 0.8);
  k.at(773.5, FLOOR + 0.36, -385.85, 0, () => seawallRail(k, 156));
  // East edge waterfront railing stopping safely before EDGE.maxX.
  k.at(851.8, FLOOR, (-386 + crwNorth(852)) / 2, Math.PI / 2, () => {
    seawallRail(k, Math.abs(crwNorth(852) + 386) - 1);
  });

  // Inner Pier (x=716..762, z=-386..-422) — glazed concourse + ferry boarding fingers.
  mass(k, concreteMid, 739, bot, -404, 46, FLOOR - bot, 36);
  mass(k, concreteLight, 739, FLOOR, -404, 40, 7.6, 28);
  for (const s of [-1, 1]) {
    k.box(tealGlass, 739, FLOOR + 1.4, -404 + s * 14.05, 36, 4.6, 0.16);
    k.box(maroon, 739, FLOOR + 6.4, -404 + s * 14.1, 40.6, 1.0, 0.4);
  }
  mass(k, concreteDark, 739, FLOOR + 7.6, -404, 41.2, 0.55, 29.2);
  k.at(739, FLOOR + 4.4, -418.36, Math.PI, () => nameBoard(k, '港澳客輪碼頭', 0, 0, 0, 16.0, 2.0));
  // Twin covered boarding gangways extending west/east from Inner Pier.
  for (const gx of [713, 765]) {
    mass(k, silverSteel, gx, FLOOR + 0.1, -404, 6.2, 3.8, 3.6);
    k.box(tealGlass, gx, FLOOR + 0.8, -404, 5.8, 2.2, 3.7);
  }

  // Outer Pier (x=782..834, z=-386..-432) — terminal deck + rooftop Sky Shuttle Helipad.
  mass(k, concreteMid, 808, bot, -409, 52, FLOOR - bot, 46);
  mass(k, concreteLight, 808, FLOOR, -409, 46, 7.8, 38);
  for (const s of [-1, 1]) {
    k.box(tealGlass, 808, FLOOR + 1.4, -409 + s * 19.05, 42, 4.6, 0.16);
    k.box(maroon, 808, FLOOR + 6.6, -409 + s * 19.1, 46.6, 1.0, 0.4);
  }
  mass(k, concreteDark, 808, FLOOR + 7.8, -409, 47.2, 0.55, 39.2);
  // Circular Sky Shuttle Helipad painted flush on Outer Pier roof (<= 0.018m so zero uneven collision).
  const padY = FLOOR + 8.35;
  k.add(heliPad, new CylinderGeometry(10.5, 10.5, 0.006, 28), new Matrix4().makeTranslation(808, padY + 0.003, -409));
  k.add(heliYellow, new CylinderGeometry(8.6, 8.6, 0.008, 28), new Matrix4().makeTranslation(808, padY + 0.004, -409));
  k.add(heliPad, new CylinderGeometry(7.9, 7.9, 0.01, 28), new Matrix4().makeTranslation(808, padY + 0.005, -409));
  // Crisp yellow 'H' landing marking flush on pad.
  k.box(heliYellow, 805.2, padY + 0.01, -409, 1.1, 0.006, 8.0);
  k.box(heliYellow, 810.8, padY + 0.01, -409, 1.1, 0.006, 8.0);
  k.box(heliYellow, 808.0, padY + 0.01, -409, 5.6, 0.006, 1.1);
  // Enclosed elevated transfer bridge linking Shun Tak podium north edge to Outer Pier.
  mass(k, creamBand, 796, FLOOR + 5.6, -372.3, 10.0, 3.6, 35.6);
  k.box(tealGlass, 796, FLOOR + 6.3, -373.6, 10.15, 2.2, 29);
  for (const z of [-380, -366]) mass(k, concreteMid, 796, FLOOR - 0.5, z, 1.35, 6.2, 1.35);

  // Two berthed TurboJET red-and-white high-speed hydrofoil catamarans at water level.
  turboJet(k, 772, SEA_Y, -412, Math.PI * 0.5);
  turboJet(k, 844, SEA_Y, -414, Math.PI * 0.5);
}

/** Iconic red-and-white Hong Kong–Macau high-speed catamaran silhouette moored at the pier. */
function turboJet(k: GeometryBuilder, x: number, y: number, z: number, ry: number) {
  k.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) {
      mass(k, ferryWhite, 0, -0.4, s * 2.2, 24, 1.35, 1.8);
      mass(k, ferryRed, 10.5, -0.2, s * 2.2, 4.5, 1.15, 1.4);
    }
    mass(k, ferryWhite, -1, 0.95, 0, 22, 2.6, 6.4);
    mass(k, ferryRed, -1, 2.1, 0, 22.4, 0.65, 6.5);
    mass(k, ferryWhite, -2, 3.55, 0, 16, 1.85, 5.6);
    k.box(bronzeGlass, 6.1, 3.9, 0, 0.3, 1.1, 4.4);
    k.box(bronzeGlass, -1, 1.5, 3.24, 17, 0.9, 0.12);
    k.box(bronzeGlass, -1, 1.5, -3.24, 17, 0.9, 0.12);
    mass(k, ferryRed, -9.5, 5.4, 0, 3.4, 1.9, 2.2);
  });
}

/** Chamfered twin Shun Tak Centre tower shaft with recessed bronze glazing & maroon crown. */
function shunTakTower(k: GeometryBuilder, cx: number, cz: number, ry: number, h: number, label: string) {
  k.at(cx, FLOOR + 16.5, cz, ry, () => {
    const shaftH = h - 16.5;
    const pitch = shaftH / 34;
    const win = fac(hex('#44525a'), 0.42, 0.66, 1, 2.3, pitch, 1.95, pitch * 0.66);
    // Main cruciform-chamfered office core matching Shun Tak's octagonal silhouette.
    mass(k, win, 0, 0, 0, 22.0, shaftH, 16.0);
    mass(k, win, 0, 0, 0, 17.5, shaftH, 20.5);
    // Signature vertical bronze-champagne structural corner piers.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mass(k, creamBand, sx * 8.9, 0, sz * 8.2, 1.4, shaftH, 1.4);
      }
    }
    // Mechanical refuge floor louver bands midway and near crown.
    for (const by of [shaftH * 0.48, shaftH - 6.0]) {
      mass(k, maroon, 0, by, 0, 22.4, 1.8, 16.4);
      mass(k, maroon, 0, by, 0, 17.9, 1.8, 20.9);
    }
    // Maroon-red crown parapet and rooftop lift core + aviation beacon.
    mass(k, maroon, 0, shaftH, 0, 22.6, 2.4, 16.6);
    mass(k, maroon, 0, shaftH, 0, 18.1, 2.4, 21.1);
    mass(k, concreteMid, 0, shaftH + 2.4, 0, 11.5, 4.8, 10.5);
    k.box(beacon, 0, shaftH + 7.2, 0, 0.45, 0.45, 0.45);
    // Illuminated tower identity board on podium-level upper facade facing Connaught Rd Central.
    nameBoard(k, label, 0, -4.5, 17, 12.6, 2.1);
  });
}

/** Shun Tak Centre podium (`信德中心`) + West & East (China Merchants) twin towers + bus terminus. */
function shunTakComplex(k: GeometryBuilder, plots: Footprint[]) {
  const ry = -0.34;
  // Main 4-storey banded maroon-and-cream podium hosting shopping mall & Macau Ferry Bus Terminus.
  plots.push({ x: 768, z: -349, w: 92, d: 32, h: 16.5, ry });
  k.at(768, FLOOR, -349, ry, () => {
    mass(k, creamBand, 0, -2, 0, 92, 18.5, 32);
    // Iconic alternating horizontal maroon-red architectural stripes & recessed curtain glass.
    for (const [y, bandH, mat] of [
      [4.8, 1.2, maroon],
      [6.0, 3.0, bronzeGlass],
      [9.0, 1.3, maroon],
      [10.3, 3.0, bronzeGlass],
      [13.3, 1.2, maroon],
      [14.5, 2.0, creamBand],
    ] as const) {
      mass(k, mat, 0, y, 0, 92.6, bandH, 32.6);
    }
    // Ground-floor Macau Ferry Bus Terminus colonnade facing Connaught Road Central (+z).
    for (let bx = -38; bx <= 38; bx += 9.5) {
      mass(k, concreteLight, bx, 0, 16.3, 1.2, 4.9, 1.4);
      k.box(lampGlow, bx + 4.75, 4.5, 15.8, 6.2, 0.12, 0.25);
    }
    for (let bx = -33.25; bx <= 33.25; bx += 9.5) {
      k.box(bronzeGlass, bx, 0.2, 16.08, 7.6, 4.1, 0.16);
    }
    // Podium rooftop skylight strip & mechanical plant housings so aerial views look finished.
    mass(k, bronzeGlass, 0, 16.5, 0, 74, 0.9, 4.8);
    mass(k, concreteDark, -34, 16.5, -8, 12, 2.2, 8);
    mass(k, concreteDark, 34, 16.5, 8, 12, 2.2, 8);
  });
  // Twin chamfered 39-storey skyscrapers strictly west of x = 822.
  plots.push({ x: 748, z: -356, w: 22.6, d: 21.1, h: 132, ry });
  shunTakTower(k, 748, -356, ry, 132, '信德中心');
  plots.push({ x: 792, z: -341, w: 22.6, d: 21.1, h: 132, ry });
  shunTakTower(k, 792, -341, ry, 132, '招商局大廈');

  // Sheung Wan MTR Exit D entrance pavilion on Shun Tak forecourt (north of CRW & on-ramp).
  k.at(776, FLOOR, -330, ry, () => {
    mass(k, concreteLight, 0, -1, 0, 7.2, 4.6, 4.2);
    mass(k, mtrNavy, 0, 3.6, 0, 7.6, 1.1, 4.6);
    k.box(tealGlass, 0, 0.2, 2.12, 5.4, 3.1, 0.14);
    nameBoard(k, '上環站', 0, 3.7, 2.34, 5.6, 0.9);
  });
  addLight(768, -332, 14, '#ffe0b0', 0.85, undefined, FLOOR + 4.4);
}

/** Solid stepped covered staircase descending off a Shun Tak glass footbridge landing. */
function bridgeStair(
  k: GeometryBuilder,
  x0: number,
  y0: number,
  z0: number,
  dx: number,
  dz: number,
  width: number,
  y1: number,
) {
  const len = Math.hypot(dx, dz) || 1;
  const ry = Math.atan2(dx, dz);
  const steps = 18;
  const rise = y0 - y1;
  const run = len / steps;
  const stepH = rise / steps;
  const slope = Math.atan2(rise, len);
  const hyp = Math.hypot(len, rise);

  k.at(x0, 0, z0, ry, () => {
    const slabH = 0.44;
    k.add(
      concreteMid,
      new BoxGeometry(width + 0.16, slabH, hyp + 0.14),
      new Matrix4().makeRotationX(slope).setPosition(0, (y0 + y1) / 2 - slabH / 2 - 0.04, len / 2),
    );
    for (let i = 0; i < steps; i++) {
      const topY = y0 - (i + 0.5) * stepH;
      mass(k, concreteLight, 0, topY - stepH * 0.9, (i + 0.5) * run, width, stepH * 0.9, run + 0.04);
    }
    triQuad(
      k.world(-width / 2, y0, 0),
      k.world(width / 2, y0, 0),
      k.world(width / 2, y1, len),
      k.world(-width / 2, y1, len),
    );
    for (const s of [-1, 1]) {
      const sx = s * (width / 2 + 0.08);
      k.add(
        concreteLight,
        new BoxGeometry(0.16, 0.94, hyp + 0.18),
        new Matrix4().makeRotationX(slope).setPosition(sx, (y0 + y1) / 2 + 0.43, len / 2),
      );
      k.add(
        silverSteel,
        new BoxGeometry(0.08, 0.08, hyp + 0.18),
        new Matrix4().makeRotationX(slope).setPosition(sx, (y0 + y1) / 2 + 1.0, len / 2),
      );
      railing(k.world(sx, y0, 0), k.world(sx, y1, len), 0.16);
      for (let i = 0; i <= 2; i++) {
        const t = i / 2;
        mass(k, silverSteel, sx, y0 - t * rise + 0.88, t * len, 0.1, 1.9, 0.1);
      }
    }
    k.add(
      silverSteel,
      new BoxGeometry(width + 0.65, 0.16, hyp + 0.45),
      new Matrix4().makeRotationX(slope).setPosition(0, (y0 + y1) / 2 + 2.8, len / 2),
    );
    const cw = (width + 0.65) / 2;
    const ext = 0.32;
    const dyExt = (ext * rise) / len;
    triQuad(
      k.world(-cw, y0 + 2.88 + dyExt, -ext),
      k.world(cw, y0 + 2.88 + dyExt, -ext),
      k.world(cw, y1 + 2.88 - dyExt, len + ext),
      k.world(-cw, y1 + 2.88 - dyExt, len + ext),
    );
    const midY = (y0 + y1) / 2 - 0.3;
    mass(k, concreteMid, 0, y1 - 0.3, len * 0.5, 0.85, midY - y1 + 0.35, 0.85);
    solid(k, 0, y1 - 0.3, len * 0.5, 0.85, midY - y1 + 0.35, 0.85);
    mass(k, concreteDark, 0, y1 - 0.38, len - 0.2, width + 0.36, 0.24, 0.9);
  });
}

/** Enclosed air-conditioned glass footbridge spanning Connaught Road Central below Route 4 soffit (13.4m). */
function glassFootbridge(k: GeometryBuilder, x: number, zNorth: number, zSouth: number) {
  const deckY = 9.1;
  const roofY = 11.65;
  const len = zSouth - zNorth;
  const midZ = (zNorth + zSouth) / 2;
  const hw = 2.0;

  // Walkable concrete box deck (5.5m clear above ground CRW, roof 1.45m below Route 4 soffit).
  k.box(concreteLight, x, deckY - 0.42, midZ, hw * 2, 0.42, len);
  triQuad([x - hw, deckY, zNorth], [x + hw, deckY, zNorth], [x + hw, deckY, zSouth], [x - hw, deckY, zSouth]);
  // Flat overhanging silver roof canopy.
  mass(k, silverSteel, x, roofY, midZ, hw * 2 + 0.6, 0.3, len + 0.4);
  // Enclosed glazed walls & structural mullions.
  for (const s of [-1, 1]) {
    const wx = x + s * (hw - 0.08);
    // the east wall stops short of the south end, where the stair goes down
    const end = s > 0 ? zSouth - 3.1 : zSouth;
    const [wallZ, wall] = [(zNorth + end) / 2, end - zNorth];
    k.box(glassRail, wx, deckY, wallZ, 0.08, roofY - deckY, wall);
    mass(k, darkSteel, wx, deckY, wallZ, 0.16, 0.35, wall);
    mass(k, darkSteel, wx, roofY - 0.2, midZ, 0.16, 0.2, len);
    railing([wx, deckY, zNorth], [wx, deckY, end], 0.3);
    for (let z = zNorth + 0.4; z <= end; z += 4.2) {
      k.box(silverSteel, wx, deckY, z, 0.16, roofY - deckY, 0.16);
    }
  }
  k.box(glassRail, x, deckY, zSouth - 0.08, hw * 2, roofY - deckY, 0.08);
  mass(k, darkSteel, x, deckY, zSouth - 0.08, hw * 2, 0.35, 0.16);
  railing([x - hw, deckY, zSouth - 0.08], [x + hw, deckY, zSouth - 0.08], 0.3);
  // Support columns planted strictly outside ground CRW lanes (on north & south landings).
  for (const pz of [zNorth + 0.8, zSouth - 0.8]) {
    mass(k, concreteMid, x, FLOOR - 0.5, pz, 1.35, deckY - FLOOR + 0.1, 1.35);
    solid(k, x, FLOOR - 0.5, pz, 1.35, deckY - FLOOR + 0.1, 1.35);
  }
  // Solid stepped covered staircases descending off both landings clear of traffic.
  // The south stair lands on raised DVR/CRW pavement (3.76 m), avoiding a 7 mm tread flicker.
  bridgeStair(k, x, deckY, zNorth, 0, -6.4, 2.8, FLOOR);
  bridgeStair(k, x + hw, deckY, zSouth - 1.6, 8, 0, 2.8, FLOOR + 0.18);
}

/** Infinitus Plaza (`無限極廣場`, 199 DVC) — reflective silver-blue stepped glass tower west of Cleverly St. */
function infinitusPlaza(k: GeometryBuilder, plots: Footprint[]) {
  const cx = 810.5;
  const cz = -261.0;
  const w = 14.5;
  const d = 10.5;
  const h = 128;
  const ry = -0.34;
  plots.push({ x: cx, z: cz, w, d, h, ry });
  k.at(cx, FLOOR, cz, ry, () => {
    const podH = 14.0;
    // Granite & glazed retail podium.
    mass(k, creamBand, 0, -4, 0, w, podH + 4, d);
    k.box(tealGlass, 0, 0.2, d / 2 + 0.06, w - 1.4, 10.5, 0.16);
    k.box(tealGlass, 0, 0.2, -d / 2 - 0.06, w - 1.4, 10.5, 0.16);
    mass(k, silverSteel, 0, 4.6, d / 2 + 0.65, w + 0.4, 0.42, 1.35);
    mass(k, darkSteel, 0, podH - 0.5, 0, w + 0.3, 0.6, d + 0.3);

    // Stepped reflective silver-blue curtain-wall office shaft.
    const win = fac(hex('#6d97ad'), 0.36, 0.68, 1, 2.0, 3.3, 1.75, 2.35);
    mass(k, win, 0, podH, 0, w - 0.6, h - podH - 18, d - 0.6);
    mass(k, win, -0.6, h - 18, 0, w - 2.6, 18, d - 1.6);
    for (let y = podH + 12; y < h - 18; y += 16) {
      mass(k, silverSteel, 0, y, 0, w - 0.1, 0.48, d - 0.1);
    }
    // Diagonal chamfered glass crown accent + rooftop beacon.
    mass(k, silverSteel, -0.6, h, 0, w - 2.2, 1.8, d - 1.2);
    mass(k, concreteMid, -0.6, h + 1.8, 0, 6.2, 3.6, 5.2);
    k.box(beacon, -0.6, h + 5.4, 0, 0.38, 0.38, 0.38);
    nameBoard(k, '無限極廣場', 0, 5.4, d / 2 + 0.28, 10.8, 1.45);
  });
}

export function shunTak(k: GeometryBuilder, plots: Footprint[]) {
  ferryQuayAndPiers(k);
  shunTakComplex(k, plots);
  // Two enclosed glass footbridges clearing ground CRW (below) and Route 4 soffit (above).
  glassFootbridge(k, 764, -325, -286.0);
  glassFootbridge(k, 816, -315, -267.0);
  infinitusPlaza(k, plots);
}
