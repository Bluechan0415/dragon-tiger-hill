/**
 * Sun Yat Sen Memorial Park (中山紀念公園), Eastern Street North (東邊街北),
 * Sai Ying Pun Ventilation Building (circular/elliptical drum at x=516, z=-412),
 * park footbridge over Connaught Road West, and Western Fire Services Street (西消防街)
 * ring road encircling Sheung Wan Fire Station / Substation / Central Police District HQ.
 * Layout calibrated directly to Google Maps (media_1798717520105_55dfed31.jpg).
 */
import { ConeGeometry, CylinderGeometry, Matrix4 } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { paint } from '../buildings/arch';
import { metal } from '../buildings/facade';
import { nameBoard } from '../buildings/name-board';
import { mass } from '../buildings/western-civic';
import { railing, solid, triQuad, triShape } from '../colliders';
import { coastZ, road, SEA_Y } from '../layout';

const FLOOR = 3.6;
const stoneLight = paint('#d5d2c9', 0.85, 0.02);
const stoneMid = paint('#a2a198', 0.88, 0.02);
const stoneDark = paint('#5a5f61', 0.88, 0.04);
const asphalt = paint('#383d3f', 0.9, 0);
const dashWhite = paint('#ebe9df', 0.8, 0);
const white = paint('#eceae2', 0.82, 0.02);
const cream = paint('#e4dcc9', 0.85, 0.02);
const charcoal = paint('#2e3438', 0.65, 0.25);
const navy = metal('#1e3148', 0.55, 0.35);
const roofTile = paint('#4c5559', 0.85, 0.05);
const grass = paint('#3f7d42', 0.94, 0);
const turf = paint('#2d8242', 0.92, 0);
const courtGreen = paint('#2d6b57', 0.85, 0);
const lineWhite = paint('#eeece4', 0.8, 0);
const bronze = metal('#6c5234', 0.35, 0.72);
const gold = metal('#d4a842', 0.3, 0.78);
const red = paint('#b22d26', 0.65, 0.1);
const pinkRail = metal('#c46872', 0.45, 0.4);
const water = paint('#1b5863', 0.15, 0.3);
const glass = paint('#264552', 0.18, 0.45);
const steel = metal('#7d8789', 0.42, 0.68);
const fenceMesh: Style = { mat: 'glass', c: hex('#1e2426'), a: [0.32, 0, 0, 0] };
const lampGlow: Style = { mat: 'neon', c: hex('#ffe6b5'), a: [0, 0, 5.5, 0] };

function seawallRail(k: GeometryBuilder, length: number) {
  const n = Math.max(1, Math.ceil(length / 2.2));
  for (let i = 0; i <= n; i++) mass(k, charcoal, (i / n - 0.5) * length, 0, 0, 0.09, 1.15, 0.09);
  for (const h of [0.24, 0.56, 0.86, 1.1]) mass(k, charcoal, 0, h, 0, length, 0.065, 0.075);
}

function roadStrip(k: GeometryBuilder, x0: number, z0: number, x1: number, z1: number, y: number, w: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (w / 2);
  const nz = (dx / len) * (w / 2);
  k.sheet(asphalt, [x0 - nx, y, z0 - nz], [x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz], [x0 + nx, y, z0 + nz]);
  const dashes = Math.floor(len / 8);
  for (let i = 0; i < dashes; i++) {
    const t0 = (i + 0.18) / dashes;
    const t1 = (i + 0.62) / dashes;
    const sx = (-dz / len) * 0.09;
    const sz = (dx / len) * 0.09;
    const ax = x0 + dx * t0;
    const az = z0 + dz * t0;
    const bx = x0 + dx * t1;
    const bz = z0 + dz * t1;
    k.sheet(
      dashWhite,
      [ax - sx, y + 0.005, az - sz],
      [bx - sx, y + 0.005, bz - sz],
      [bx + sx, y + 0.005, bz + sz],
      [ax + sx, y + 0.005, az + sz],
    );
  }
}

function parkBench(k: GeometryBuilder, x: number, z: number, ry = 0) {
  k.at(x, FLOOR, z, ry, () => {
    mass(k, stoneMid, -0.7, 0, 0, 0.18, 0.46, 0.48);
    mass(k, stoneMid, 0.7, 0, 0, 0.18, 0.46, 0.48);
    mass(k, stoneLight, 0, 0.46, 0, 1.9, 0.1, 0.56);
  });
}

function parkTree(k: GeometryBuilder, x: number, z: number, scale = 1) {
  const trunk = paint('#5a4332', 0.9, 0);
  const leaf: Style = { mat: 'leaf', c: hex('#366939'), a: [0.9, 0, 0, 0] };
  k.at(x, FLOOR, z, 0, () => {
    k.add(
      trunk,
      new CylinderGeometry(0.18 * scale, 0.25 * scale, 2.8 * scale, 7),
      new Matrix4().makeTranslation(0, 1.4 * scale, 0),
    );
    k.add(
      leaf,
      new CylinderGeometry(0.8 * scale, 2.4 * scale, 2.5 * scale, 9),
      new Matrix4().makeTranslation(0, 3.8 * scale, 0),
    );
    k.add(
      leaf,
      new CylinderGeometry(0.3 * scale, 1.7 * scale, 1.8 * scale, 8),
      new Matrix4().makeTranslation(0, 5.2 * scale, 0),
    );
    solid(k, 0, 0, 0, 0.45 * scale, 2.8 * scale, 0.45 * scale);
  });
}

const crwNorth = (x: number) => {
  const r = road('CRW');
  let bi = 0;
  for (let i = 1; i < r.n; i++) if (Math.abs(r.x[i] - x) < Math.abs(r.x[bi] - x)) bi = i;
  return r.z[bi] - r.hw - r.walk - 0.35;
};

/** Smooth non-overlapping park headland slab (x=368..675) matching coastZ(x) and CRW's north kerb
 * (zero stair-stepping, zero terrain seam), striped promenade, Eastern St North (behind portal
 * headwall, clear of WHC trench!), and Western Fire Services St ring road + CRW spur. */
function parkDeck(k: GeometryBuilder) {
  const bot = SEA_Y - 4;
  // Smooth trapezoidal slabs following CRW's north curve tightly from x=368 to x=675.
  for (const [x0, x1] of [
    [368, 467],
    [467, 573],
    [573, 590],
    [590, 606],
    [606, 622],
    [622, 640],
    [640, 658],
    [658, 675],
  ] as const) {
    const zn0 = coastZ(x0);
    const zn1 = coastZ(x1);
    const zs0 = crwNorth(x0);
    const zs1 = crwNorth(x1);
    k.sheet(stoneMid, [x0, FLOOR, zs0], [x1, FLOOR, zs1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    triQuad([x0, FLOOR, zs0], [x1, FLOOR, zs1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    k.sheet(stoneMid, [x0, bot, zn0], [x1, bot, zn1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    triQuad([x0, bot, zn0], [x1, bot, zn1], [x1, FLOOR, zn1], [x0, FLOOR, zn0]);
    k.sheet(stoneMid, [x1, bot, zs1], [x0, bot, zs0], [x0, FLOOR, zs0], [x1, FLOOR, zs1]);
  }
  const zne = coastZ(675);
  const zse = crwNorth(675);
  k.sheet(stoneMid, [675, bot, zne], [675, bot, zse], [675, FLOOR, zse], [675, FLOOR, zne]);
  triQuad([675, bot, zne], [675, bot, zse], [675, FLOOR, zse], [675, FLOOR, zne]);

  // Striped stone northern promenade + dark railings tracing coastZ(x) from x=368 to x=675.
  k.sheet(
    stoneLight,
    [368, FLOOR + 0.01, -450],
    [467, FLOOR + 0.01, -450],
    [467, FLOOR + 0.01, -438],
    [368, FLOOR + 0.01, -438],
  );
  for (let x = 376; x <= 462; x += 12) k.box(stoneDark, x, FLOOR + 0.015, -444, 0.55, 0.012, 11.4);
  mass(k, stoneMid, 417.5, FLOOR, -449.6, 99, 0.42, 0.8);
  k.at(417.5, FLOOR + 0.42, -449.85, 0, () => seawallRail(k, 98));

  const angle = Math.atan2(coastZ(675) - coastZ(467), 675 - 467);
  const len = Math.hypot(675 - 467, coastZ(675) - coastZ(467));
  const mx = (467 + 675) / 2;
  const mz = (coastZ(467) + coastZ(675)) / 2;
  k.at(mx, FLOOR, mz + 0.35, -angle, () => {
    seawallRail(k, len);
    mass(k, stoneMid, 0, 0, 0.3, len, 0.42, 0.8);
  });
  mass(k, stoneMid, 674.6, FLOOR, -373.5, 0.8, 0.42, 63);
  k.at(674.85, FLOOR + 0.42, -373.5, Math.PI / 2, () => seawallRail(k, 62));

  // Green park turf sheet under central memorial & east lawn (flush, zero z-fighting).
  k.sheet(
    grass,
    [386, FLOOR + 0.008, -436],
    [492, FLOOR + 0.008, -436],
    [492, FLOOR + 0.008, -332],
    [386, FLOOR + 0.008, -332],
  );
  k.sheet(
    grass,
    [492, FLOOR + 0.008, -422],
    [578, FLOOR + 0.008, -412],
    [578, FLOOR + 0.008, -334],
    [492, FLOOR + 0.008, -334],
  );

  // Eastern Street North (東邊街北) routing cleanly EAST of the WHC portal headwall (x>=374) & south of Sports Centre.
  const y = FLOOR + 0.018;
  roadStrip(k, 368, -323.5, 374, -352, y, 6.8);
  roadStrip(k, 374, -352, 374, -386, y, 6.8);
  roadStrip(k, 374, -386, 344, -390, y, 6.8);
  roadStrip(k, 344, -390, 312, -406, y, 6.8);
  roadStrip(k, 312, -406, 280, -424, y, 6.4);

  // Western Fire Services Street (西消防街) ring road loop + south link spur to CRW.
  roadStrip(k, 588, -348, 658, -348, y, 6.0);
  roadStrip(k, 658, -348, 658, -402, y, 6.0);
  roadStrip(k, 658, -402, 588, -402, y, 6.0);
  roadStrip(k, 588, -402, 588, -348, y, 6.0);
  roadStrip(k, 588, -348, 588, -334.2, y, 6.0);
}

/** Sun Yat Sen Memorial Park Sports Centre (中山紀念公園體育館) calibrated at (346, -416, 42x32). */
function sportsCentre(k: GeometryBuilder) {
  const cx = 346,
    cz = -416,
    w = 42,
    d = 32,
    h = 13.5;
  k.at(cx, FLOOR, cz, 0, () => {
    mass(k, white, 0, 0, 0, w, h, d);
    mass(k, stoneMid, 0, h, 0, w + 0.6, 0.55, d + 0.6);
    for (const s of [-1, 1]) {
      for (let z = -d / 2 + 2.5; z <= d / 2 - 2.5; z += 4.2) {
        mass(k, stoneLight, s * (w / 2 + 0.22), 0, z, 0.44, h, 0.55);
      }
      k.box(glass, s * (w / 2 + 0.04), 1.0, 0, 0.14, 3.2, 16);
      for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 5.2) {
        mass(k, stoneLight, x, 0, s * (d / 2 + 0.22), 0.55, h, 0.44);
      }
      k.box(glass, 0, 8.6, s * (d / 2 + 0.04), w - 6, 2.2, 0.14);
    }
    mass(k, white, 0, 0, d / 2 + 1.4, 15, 7.6, 2.8);
    k.box(glass, 0, 0.1, d / 2 + 2.82, 11.4, 4.2, 0.14);
    nameBoard(k, '中山紀念公園體育館', 0, 6.2, d / 2 + 2.95, 11.8, 1.35);
    // Skybridge link east toward Swimming Pool.
    mass(k, charcoal, w / 2 + 8.0, 5.2, 4, 16.0, 3.4, 4.6);
    k.box(glass, w / 2 + 8.0, 5.8, 6.34, 15.2, 2.1, 0.12);
  });
}

/** Sun Yat Sen Memorial Park Swimming Pool (中山紀念公園游泳池) calibrated at (406, -404, 46x44). */
function swimmingPool(k: GeometryBuilder) {
  const cx = 406,
    cz = -404,
    w = 46,
    d = 44,
    h = 9.2;
  k.at(cx, FLOOR, cz, 0, () => {
    mass(k, charcoal, 0, 0, 0, w, h, d);
    mass(k, white, w / 2 + 0.15, 0, 0, 0.45, 3.6, d);
    k.box(glass, w / 2 + 0.06, 3.8, 0, 0.18, 4.2, d - 6);
    for (let z = -16; z <= 16; z += 8) {
      k.at(w / 2 + 0.65, 3.6, z, 0, () => {
        k.add(
          steel,
          new CylinderGeometry(0.16, 0.16, 5.8, 6),
          new Matrix4().makeRotationX(0.32).setPosition(0, 2.8, -0.9),
        );
        k.add(
          steel,
          new CylinderGeometry(0.16, 0.16, 5.8, 6),
          new Matrix4().makeRotationX(-0.32).setPosition(0, 2.8, 0.9),
        );
      });
    }
    for (let i = 0; i < 7; i++) {
      const bz = -d / 2 + 3.2 + i * ((d - 6.4) / 6);
      mass(k, white, 0, h, bz, w - 2, 1.15, 4.4);
      mass(k, glass, 0, h + 1.15, bz, w - 3.6, 0.25, 2.8);
    }
    mass(k, charcoal, w / 2 - 2.2, 0, d / 2 + 1.6, 4.4, 13.8, 3.0);
    nameBoard(k, '中山紀念公園游泳池', 0, 7.6, d / 2 + 0.25, 13.5, 1.45);
  });
}

/** Circular central lawn (466, -397, r=25), bronze statue, reflecting pool, paifang arch & courtyard. */
function centralLawnAndMemorial(k: GeometryBuilder) {
  const cx = 466,
    cz = -397,
    r = 25;
  k.add(
    stoneLight,
    new CylinderGeometry(r + 0.9, r + 0.9, 0.02, 40),
    new Matrix4().makeTranslation(cx, FLOOR + 0.008, cz),
  );
  k.add(grass, new CylinderGeometry(r, r, 0.024, 40), new Matrix4().makeTranslation(cx, FLOOR + 0.012, cz));
  k.at(cx, FLOOR + 0.02, cz, 0, () => {
    mass(k, stoneDark, 0, 0, 0, 3.4, 0.6, 3.4);
    mass(k, stoneLight, 0, 0.6, 0, 2.2, 2.9, 2.2);
    mass(k, bronze, 0, 3.5, 0, 0.72, 1.9, 0.56);
    k.add(bronze, new CylinderGeometry(0.26, 0.26, 0.52, 10), new Matrix4().makeTranslation(0, 5.65, 0));
  });
  for (let i = 0; i < 6; i++) {
    const ang = -Math.PI * 0.85 + i * 0.19;
    const px = cx + Math.cos(ang) * (r + 3.2);
    const pz = cz + Math.sin(ang) * (r + 3.2);
    mass(k, white, px, FLOOR, pz, 0.45, 3.4, 0.45);
    mass(k, white, px, FLOOR + 3.4, pz, 2.6, 0.3, 1.8);
  }

  // Reflecting Pool / Fountain Plaza (466, -436).
  k.at(cx, FLOOR, -436, 0, () => {
    mass(k, stoneDark, 0, 0, 0, 30, 0.36, 10.5);
    mass(k, water, 0, 0.22, 0, 28, 0.16, 8.6);
    for (const mx of [-9.0, 0, 9.0]) {
      mass(k, stoneLight, mx, 0, -6.2, 2.6, 7.2, 0.85);
      mass(k, white, mx, 0, 6.2, 0.22, 8.2, 0.22);
      k.box(white, mx, 7.2, 6.2, 1.6, 0.18, 0.18);
    }
  });

  // Entrance Arch (天下為公) at (480, -354).
  k.at(480, FLOOR, -354, 0, () => {
    for (const px of [-6.2, -2.2, 2.2, 6.2]) {
      mass(k, stoneDark, px, 0, 0, 0.85, 0.9, 0.85);
      mass(k, stoneLight, px, 0.9, 0, 0.62, 5.1, 0.62);
    }
    mass(k, stoneLight, 0, 5.6, 0, 14.4, 1.15, 1.25);
    mass(k, stoneDark, 0, 6.75, 0, 14.8, 0.32, 1.45);
    nameBoard(k, '天下為公', 0, 6.18, 0.68, 5.4, 0.95);
    nameBoard(k, '中山紀念公園', 0, 6.18, -0.68, 5.8, 0.95);
  });

  // Four Bandits Courtyard (四大寇庭院) at (464, -342).
  k.at(464, FLOOR, -342, 0, () => {
    for (let i = 0; i < 5; i++) {
      const x = -8 + i * 4;
      mass(k, white, x, 0, -2.4, 0.48, 3.2, 0.48);
      mass(k, white, x, 0, 2.4, 0.48, 3.2, 0.48);
    }
    mass(k, white, 0, 3.1, 0, 18.2, 0.45, 5.8);
    mass(k, roofTile, 0, 3.55, 0, 19.2, 0.72, 6.6);
    mass(k, roofTile, 0, 4.27, 0, 14.0, 0.55, 5.4);
    mass(k, roofTile, 0, 4.82, 0, 10.2, 0.55, 4.0);
    mass(k, roofTile, 0, 5.37, 0, 6.2, 0.55, 2.6);
    mass(k, stoneLight, 0, 5.92, 0, 6.6, 0.22, 0.45);
  });
}

/** Sai Ying Pun Ventilation Building (西隧西營盤通風大樓) at its real-life Route 3 axis
 * (516, -412) — elliptical navy drum, white exoskeleton cage, and 6 exhaust stacks. */
function ventilationBuilding(k: GeometryBuilder) {
  k.at(516, FLOOR, -412, 0, () => {
    mass(k, stoneMid, 0, 0, 0, 22, 1.8, 16);
    const core = new CylinderGeometry(8.5, 8.5, 13.5, 24);
    core.scale(1.22, 1, 0.84);
    const coreMat = new Matrix4().makeTranslation(0, 8.5, 0);
    k.add(navy, core, coreMat);
    triShape(k, core, coreMat);
    for (const ry of [4.2, 7.6, 11.0, 14.4]) {
      const ring = new CylinderGeometry(9.2, 9.2, 0.42, 24);
      ring.scale(1.23, 1, 0.85);
      const ringMat = new Matrix4().makeTranslation(0, ry, 0);
      k.add(white, ring, ringMat);
      triShape(k, ring, ringMat);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      mass(k, white, Math.cos(a) * 11.1, 1.8, Math.sin(a) * 7.6, 0.42, 13.6, 0.42);
    }
    for (const sx of [-5.2, 0, 5.2]) {
      for (const sz of [-2.8, 2.8]) {
        const sh = sx === 0 ? 7.8 : 5.4;
        k.add(navy, new CylinderGeometry(1.45, 1.45, sh, 16), new Matrix4().makeTranslation(sx, 15.2 + sh / 2, sz));
        k.add(
          stoneLight,
          new CylinderGeometry(1.5, 1.5, 0.45, 16),
          new Matrix4().makeTranslation(sx, 15.2 + sh + 0.2, sz),
        );
        solid(k, sx, 15.2, sz, 2.9, sh + 0.4, 2.9);
      }
    }
    nameBoard(k, '西隧西營盤通風大樓', 0, 12.4, 9.0, 12.8, 1.45);
  });
}

function clockTower(k: GeometryBuilder) {
  k.at(500, FLOOR, -376, 0, () => {
    mass(k, stoneDark, 0, 0, 0, 4.8, 2.4, 4.8);
    for (const sx of [-1.75, 1.75]) {
      for (const sz of [-1.75, 1.75]) {
        mass(k, stoneLight, sx, 2.4, sz, 0.9, 10.6, 0.9);
      }
    }
    for (let i = 0; i < 5; i++) {
      const by = 4.0 + i * 1.65;
      k.add(bronze, new CylinderGeometry(0.32, 0.62, 0.95, 12), new Matrix4().makeTranslation(0, by, 0));
      k.box(charcoal, 0, by + 0.55, 0, 2.8, 0.14, 0.14);
    }
    mass(k, stoneLight, 0, 13.0, 0, 5.2, 1.2, 5.2);
    k.add(white, new CylinderGeometry(1.4, 1.5, 2.2, 12), new Matrix4().makeTranslation(0, 15.3, 0));
    k.add(stoneMid, new ConeGeometry(1.55, 1.8, 12), new Matrix4().makeTranslation(0, 17.3, 0));
    k.add(gold, new CylinderGeometry(0.06, 0.09, 2.6, 8), new Matrix4().makeTranslation(0, 19.5, 0));
  });
}

function sportsCourtsAndPlayground(k: GeometryBuilder) {
  // Children's Playground (446, -364).
  k.at(446, FLOOR, -364, 0, () => {
    k.sheet(paint('#d97852', 0.85, 0), [-11, 0.015, -8], [11, 0.015, -8], [11, 0.015, 8], [-11, 0.015, 8]);
    for (const [px, pz, col] of [
      [-5.5, -2, '#e8b93a'],
      [3.5, 1.5, '#3b82a6'],
    ] as const) {
      mass(k, paint(col, 0.5, 0.1), px, 0, pz, 3.6, 2.8, 3.6);
      mass(k, red, px, 2.8, pz, 4.4, 0.35, 4.4);
    }
    parkBench(k, -8, 6.2, 0);
    parkBench(k, 8, 6.2, 0);
  });

  // Two green basketball courts (532, -350).
  for (const cx of [525, 539]) {
    k.at(cx, FLOOR, -350, 0, () => {
      k.sheet(courtGreen, [-6.3, 0.015, -10.5], [6.3, 0.015, -10.5], [6.3, 0.015, 10.5], [-6.3, 0.015, 10.5]);
      k.sheet(lineWhite, [-5.7, 0.019, -0.07], [5.7, 0.019, -0.07], [5.7, 0.019, 0.07], [-5.7, 0.019, 0.07]);
      for (const s of [-1, 1]) {
        mass(k, steel, 0, 0, s * 10.0, 0.18, 3.2, 0.18);
        k.box(white, 0, 2.75, s * 9.3, 1.8, 1.15, 0.12);
        k.box(fenceMesh, s * 6.4, 0, 0, 0.08, 3.4, 21.0);
        solid(k, s * 6.4, 0, 0, 0.12, 3.4, 21.0);
      }
      k.box(fenceMesh, 0, 0, -10.5, 12.8, 3.4, 0.08);
      solid(k, 0, 0, -10.5, 12.8, 3.4, 0.12);
    });
  }

  // 7-a-side Artificial Turf Football Pitch (554, -384, w=28, d=48).
  k.at(554, FLOOR, -384, 0, () => {
    k.sheet(turf, [-14, 0.015, -24], [14, 0.015, -24], [14, 0.015, 24], [-14, 0.015, 24]);
    k.sheet(lineWhite, [-13, 0.019, -0.09], [13, 0.019, -0.09], [13, 0.019, 0.09], [-13, 0.019, 0.09]);
    for (const s of [-1, 1]) {
      k.sheet(
        lineWhite,
        [-13, 0.019, s * 22 - 0.09],
        [13, 0.019, s * 22 - 0.09],
        [13, 0.019, s * 22 + 0.09],
        [-13, 0.019, s * 22 + 0.09],
      );
      mass(k, white, -2.5, 0, s * 22.2, 0.14, 2.1, 0.14);
      mass(k, white, 2.5, 0, s * 22.2, 0.14, 2.1, 0.14);
      mass(k, white, 0, 2.05, s * 22.2, 5.14, 0.14, 0.14);
    }
    k.box(fenceMesh, 14.2, 0, 0, 0.1, 4.6, 48);
    solid(k, 14.2, 0, 0, 0.14, 4.6, 48);
    for (const s of [-1, 1]) {
      k.box(fenceMesh, 0, 0, s * 24.0, 28.4, 4.6, 0.1);
      solid(k, 0, 0, s * 24.0, 28.4, 4.6, 0.14);
    }
    for (const sx of [-14.6, 14.6]) {
      for (const sz of [-20, 20]) {
        mass(k, steel, sx, 0, sz, 0.34, 15.0, 0.34);
        k.box(lampGlow, sx, 14.8, sz, 1.8, 0.65, 0.85);
      }
    }
  });
}

function parkFootbridge(k: GeometryBuilder) {
  const bx = 468;
  const deckY = FLOOR + 5.6;
  k.box(stoneLight, bx, deckY - 0.35, -312.5, 4.2, 0.38, 27.0);
  triQuad([bx - 2.1, deckY, -326], [bx + 2.1, deckY, -326], [bx + 2.1, deckY, -299], [bx - 2.1, deckY, -299]);
  mass(k, stoneLight, bx, deckY + 2.95, -312.5, 4.6, 0.28, 27.4);
  for (const s of [-1, 1]) {
    mass(k, pinkRail, bx + s * 2.02, deckY + 0.95, -312.5, 0.12, 0.14, 27.0);
    railing([bx + s * 2.02, deckY, -326], [bx + s * 2.02, deckY, -299], 0.18);
    for (let z = -324; z <= -301; z += 5.5) mass(k, steel, bx + s * 2.0, deckY, z, 0.14, 2.95, 0.14);
  }
  for (const pz of [-299, -326]) mass(k, stoneMid, bx, FLOOR - 0.4, pz, 1.3, deckY - FLOOR + 0.2, 1.3);
  k.sheet(
    stoneLight,
    [bx - 1.8, deckY, -326],
    [bx + 1.8, deckY, -326],
    [bx + 1.8, FLOOR, -340],
    [bx - 1.8, FLOOR, -340],
  );
  triQuad([bx - 1.8, deckY, -326], [bx + 1.8, deckY, -326], [bx + 1.8, FLOOR, -340], [bx - 1.8, FLOOR, -340]);
  k.sheet(
    stoneLight,
    [bx - 1.8, deckY, -299],
    [bx + 1.8, deckY, -299],
    [bx + 1.8, FLOOR + 0.16, -288],
    [bx - 1.8, FLOOR + 0.16, -288],
  );
  triQuad(
    [bx - 1.8, deckY, -299],
    [bx + 1.8, deckY, -299],
    [bx + 1.8, FLOOR + 0.16, -288],
    [bx - 1.8, FLOOR + 0.16, -288],
  );
}

/** Sheung Wan Fire Station, Zone Substation, and Central Police District HQ inside the
 * Western Fire Services Street ring road (x=596..650, z=-394..-356). */
function eastEdgeCivic(k: GeometryBuilder) {
  k.at(612, FLOOR, -372, -Math.PI / 2, () => {
    mass(k, white, 0, 0, 0, 18, 13.5, 13);
    for (const bx of [-5.2, 0, 5.2]) k.box(red, bx, 0, 6.54, 3.6, 4.0, 0.18);
    for (let fy = 6; fy <= 11; fy += 3.2) k.box(glass, 0, fy, 6.54, 15.0, 1.8, 0.12);
    nameBoard(k, '上環消防局', 0, 4.9, 6.68, 9.2, 1.2);
  });
  k.at(642, FLOOR, -372, 0, () => {
    mass(k, stoneMid, 0, 0, 0, 16, 11.5, 20);
    mass(k, stoneDark, 0, 11.5, 0, 16.4, 0.48, 20.4);
    for (const bx of [-4.5, 4.5]) k.box(charcoal, bx, 1.0, 10.04, 4.2, 6.5, 0.14);
  });
  k.at(622, FLOOR, -392, Math.PI, () => {
    mass(k, cream, 0, 0, 0, 26, 16.5, 10);
    for (let fy = 4; fy <= 14; fy += 3.4) {
      k.box(glass, 0, fy, 5.04, 22, 1.7, 0.12);
      k.box(glass, 0, fy, -5.04, 22, 1.7, 0.12);
    }
    nameBoard(k, '中區警區總部', 0, 4.9, 5.18, 10.6, 1.25);
  });
}

export function sunYatSenPark(k: GeometryBuilder) {
  parkDeck(k);
  sportsCentre(k);
  swimmingPool(k);
  centralLawnAndMemorial(k);
  ventilationBuilding(k);
  clockTower(k);
  sportsCourtsAndPlayground(k);
  parkFootbridge(k);
  eastEdgeCivic(k);
  for (const [tx, tz, sc] of [
    [438, -342, 1.0],
    [496, -346, 0.95],
    [438, -424, 1.0],
    [494, -428, 0.95],
    [388, -432, 1.0],
    [536, -424, 0.95],
    [580, -344, 0.9],
  ] as const) {
    parkTree(k, tx, tz, sc);
  }
  for (let lx = 382; lx <= 562; lx += 30) addLight(lx, -438, 16, '#ffe4b8', 0.72);
}
