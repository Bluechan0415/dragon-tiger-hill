/**
 * Western Harbour Crossing Hong Kong Island Portal (西區海底隧道 港島入口),
 * real-life 4-arc concentric Route 3 <-> Route 4 interchange with seamless
 * V-gores (zero parapet intrusion into Route 4), Sai Ying Pun Waterfront Park
 * (西營盤海濱公園 — "A Day by the Harbour", Sea of Clouds trampoline, Sunset Slide,
 * sand/water sensory play, heritage pipes, pet garden, murals), maintenance
 * substation, bus shelters, pedestrian paths, and lush landscaping.
 */
import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { barrier, railing, solid, triQuad, triShape } from '../colliders';
import { SEA_Y } from '../layout';
import { goreApron, sweptBridge } from '../streets/transit';
import { paint } from './arch';
import { metal } from './facade';
import { nameBoard } from './name-board';
import { signUV } from './signs';
import { mass } from './western-civic';

const FLOOR = 3.6;
const concreteLight = paint('#c7c5bc', 0.85, 0.05);
const concreteMid = paint('#9a9990', 0.88, 0.05);
const concreteDark = paint('#696b67', 0.9, 0.05);
const ribGrey = paint('#b2b1a8', 0.82, 0.08);
const steel = metal('#7d8789', 0.42, 0.68);
const teal = paint('#33796e', 0.5, 0.4);
const roadDeck = paint('#2f3335', 0.92, 0.05);
const dashWhite = paint('#ebe9df', 0.8, 0);
const boreBlack = paint('#0c0f12', 0.98, 0);
const grass = paint('#3f7d42', 0.94, 0);
const shrub = paint('#2f6633', 0.95, 0);
const timber = paint('#a8724c', 0.84, 0);
const cloudWhite = paint('#f3f5f7', 0.68, 0.02);
const sunsetOrange = paint('#df7644', 0.72, 0.05);
const sunsetCoral = paint('#e39d6b', 0.78, 0.02);
const warmSand = paint('#d7c8a9', 0.92, 0);
const skyBlue = paint('#62a4c9', 0.72, 0.04);
const playWater = paint('#2a8aa0', 0.2, 0.35);
const promenadeDark = paint('#6d7273', 0.88, 0.02);
const walkwayStone = paint('#d6d0c4', 0.88, 0.02);
const shelterGlass: Style = { mat: 'glass', c: hex('#2d5666'), a: [0.42, 0, 0, 0] };
const sodiumGlow: Style = { mat: 'neon', c: hex('#ffae42'), a: [0, 0, 3.2, 0] };
const redXGlow: Style = { mat: 'neon', c: hex('#ff2e1f'), a: [0, 0, 6.5, 0] };
const amberLamp: Style = { mat: 'neon', c: hex('#ffa51e'), a: [0, 0, 5.0, 0] };
const greenSignal: Style = { mat: 'neon', c: hex('#2be06c'), a: [0, 0, 5.5, 0] };
const hazardYellow = paint('#e8b225', 0.55, 0.1);
const busRed = paint('#c4352a', 0.5, 0.2);
const darkMetal = metal('#24282b', 0.5, 0.5);
const trunkBrown = paint('#5a4332', 0.9, 0);
const leafStyle: Style = { mat: 'leaf', c: hex('#346a37'), a: [0.9, 0, 0, 0] };
const leafLight: Style = { mat: 'leaf', c: hex('#4c8544'), a: [0.9, 0, 0, 0] };
const plastic = [paint('#d9461f', 0.45, 0), paint('#e9e7de', 0.45, 0)];
const recess = [paint('#8d2a12', 0.7, 0), paint('#a9a79f', 0.7, 0)];

const BARRIER_LEN = 1.44;
const barrierGeo = (() => {
  const side: [number, number][] = [
    [0.25, 0],
    [0.25, 0.15],
    [0.2, 0.2],
    [0.13, 0.8],
    [0.09, 0.9],
  ];
  const shape = new Shape();
  shape.moveTo(-0.25, 0);
  for (const [x, y] of side) shape.lineTo(x, y);
  for (const [x, y] of side.toReversed()) shape.lineTo(-x, y);
  return new ExtrudeGeometry(shape, { depth: BARRIER_LEN, bevelEnabled: false })
    .rotateY(Math.PI / 2)
    .translate(-BARRIER_LEN / 2, 0, 0);
})();

function waterBarrier(k: GeometryBuilder, idx: number) {
  const c = idx % 2;
  k.add(plastic[c], barrierGeo);
  for (const s of [-1, 1])
    for (const x of [-0.36, 0.36]) {
      const corner = (dx: number, y: number): V3 => [x + s * dx, y, s * (0.204 - ((y - 0.2) * 0.07) / 0.6)];
      k.quad(recess[c], corner(-0.22, 0.34), corner(0.22, 0.34), corner(0.2, 0.62), corner(-0.2, 0.62));
    }
  solid(k, 0, 0, 0, BARRIER_LEN, 0.9, 0.5);
  if (c === 0) {
    k.box(darkMetal, 0, 0.9, 0, 0.14, 0.06, 0.12);
    k.add(amberLamp, new CylinderGeometry(0.075, 0.075, 0.1, 10), new Matrix4().makeTranslation(0, 1.01, 0));
  }
}

function roadClosedSign(k: GeometryBuilder) {
  for (const x of [-0.75, 0.75]) {
    k.box(steel, x, 0, 0, 0.055, 1.65, 0.055);
    k.box(darkMetal, x, 0, 0, 0.14, 0.07, 0.58);
  }
  k.box(darkMetal, 0, 0.98, 0, 2.26, 0.62, 0.05);
  const face: Style = { mat: 'sign', a: [0, 0, 0.75, 0] };
  k.quad(face, [-1.1, 1.01, 0.03], [1.1, 1.01, 0.03], [1.1, 1.57, 0.03], [-1.1, 1.57, 0.03], signUV('p', 3));
  solid(k, 0, 0, 0, 2.26, 1.65, 0.12);
}

function seawallRail(k: GeometryBuilder, length: number) {
  const n = Math.max(1, Math.ceil(length / 2.2));
  for (let i = 0; i <= n; i++) mass(k, darkMetal, (i / n - 0.5) * length, 0, 0, 0.09, 1.15, 0.09);
  for (const h of [0.24, 0.56, 0.86, 1.1]) mass(k, darkMetal, 0, h, 0, length, 0.065, 0.075);
}

function fencePanel(k: GeometryBuilder, length: number) {
  const bays = Math.max(1, Math.ceil(length / 3.0));
  const bayW = length / bays;
  for (let i = 0; i <= bays; i++) mass(k, steel, -length / 2 + i * bayW, 0, 0, 0.08, 2.05, 0.08);
  for (const y of [0.15, 1.05, 2.0]) mass(k, steel, 0, y, 0, length, 0.06, 0.06);
  k.box({ mat: 'glass', c: hex('#536368'), a: [0.35, 0, 0, 0] }, 0, 0.18, 0, length - 0.1, 1.82, 0.025);
}

function redXSignal(k: GeometryBuilder, x: number, y: number, z: number) {
  k.box(darkMetal, x, y, z, 0.24, 0.86, 0.86);
  const arm = (rotX: number) => {
    k.at(x - 0.135, y + 0.43, z, 0, () => {
      k.add(redXGlow, new CylinderGeometry(0.055, 0.055, 0.66, 6), new Matrix4().makeRotationX(rotX));
    });
  };
  arm(Math.PI / 4);
  arm(-Math.PI / 4);
}

function roadStrip(k: GeometryBuilder, x0: number, z0: number, x1: number, z1: number, y: number, w: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (w / 2);
  const nz = (dx / len) * (w / 2);
  k.sheet(roadDeck, [x0 - nx, y, z0 - nz], [x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz], [x0 + nx, y, z0 + nz]);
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

function shadeTree(k: GeometryBuilder, x: number, z: number, scale = 1, bright = false) {
  const mat = bright ? leafLight : leafStyle;
  k.at(x, FLOOR, z, 0, () => {
    k.add(
      trunkBrown,
      new CylinderGeometry(0.18 * scale, 0.25 * scale, 2.8 * scale, 7),
      new Matrix4().makeTranslation(0, 1.4 * scale, 0),
    );
    k.add(
      mat,
      new CylinderGeometry(0.85 * scale, 2.4 * scale, 2.5 * scale, 9),
      new Matrix4().makeTranslation(0, 3.8 * scale, 0),
    );
    k.add(
      mat,
      new CylinderGeometry(0.32 * scale, 1.65 * scale, 1.8 * scale, 8),
      new Matrix4().makeTranslation(0, 5.2 * scale, 0),
    );
    solid(k, 0, 0, 0, 0.45 * scale, 2.8 * scale, 0.45 * scale);
  });
}

function pergola(k: GeometryBuilder, x: number, z: number, length = 6.8, depth = 3.2, ry = 0) {
  k.at(x, FLOOR, z, ry, () => {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        mass(k, darkMetal, s * (length / 2 - 0.35), 0, t * (depth / 2 - 0.35), 0.14, 3.1, 0.14);
      }
      mass(k, darkMetal, 0, 3.05, s * (depth / 2 - 0.35), length, 0.16, 0.14);
    }
    mass(k, timber, 0, 3.21, 0, length + 0.3, 0.12, depth + 0.3);
    // Timber bench beneath the pergola.
    mass(k, darkMetal, 0, 0, 0.55, 3.4, 0.36, 0.48);
    mass(k, timber, 0, 0.36, 0.55, 3.8, 0.1, 0.56);
  });
}

function busShelter(k: GeometryBuilder, x: number, z: number, ry: number) {
  k.at(x, FLOOR, z, ry, () => {
    // Cantilevered steel frame + glass roof & rear screen + bench + KMB/Citybus stop pole.
    for (const sx of [-2.8, 0, 2.8]) mass(k, darkMetal, sx, 0, -0.8, 0.14, 2.85, 0.14);
    mass(k, darkMetal, 0, 2.85, 0, 6.2, 0.14, 2.1);
    mass(k, shelterGlass, 0, 2.99, 0, 6.0, 0.06, 1.9);
    k.box(shelterGlass, 0, 0.25, -0.8, 5.4, 2.35, 0.06);
    solid(k, 0, 0.25, -0.8, 5.4, 2.35, 0.1);
    mass(k, steel, 0, 0, -0.35, 3.6, 0.46, 0.42);
    // Stop flag pole.
    mass(k, darkMetal, 3.55, 0, 0.45, 0.1, 2.9, 0.1);
    mass(k, hazardYellow, 3.55, 2.15, 0.45, 0.55, 0.65, 0.12);
    k.box(busRed, 3.55, 2.55, 0.45, 0.55, 0.25, 0.13);
  });
}

function trafficSignal(k: GeometryBuilder, x: number, z: number, ry: number) {
  k.at(x, FLOOR, z, ry, () => {
    mass(k, darkMetal, 0, 0, 0, 0.18, 4.6, 0.18);
    k.box(darkMetal, 0, 3.4, 0.12, 0.36, 1.05, 0.22);
    k.box(redXGlow, 0, 4.18, 0.24, 0.18, 0.18, 0.04);
    k.box(amberLamp, 0, 3.92, 0.24, 0.18, 0.18, 0.04);
    k.box(greenSignal, 0, 3.66, 0.24, 0.18, 0.18, 0.04);
  });
}

/** Reclaimed WHC headland deck (x=138..368, z=-450..-323.3), leaving the sunken open-cut
 * trench (x=326..368, z=-380..-356) completely clear, plus green lawns, "A Day by the
 * Harbour" color ribbon promenade, pedestrian paths, and ground Connaught Rd W link. */
function headlandDeck(k: GeometryBuilder) {
  mass(k, concreteMid, 253, SEA_Y - 4, -339.65, 230, FLOOR - (SEA_Y - 4), 32.7);
  mass(k, concreteMid, 253, SEA_Y - 4, -415, 230, FLOOR - (SEA_Y - 4), 70);
  mass(k, concreteMid, 232, SEA_Y - 4, -368, 188, FLOOR - (SEA_Y - 4), 24);
  mass(k, concreteDark, 347, SEA_Y - 4, -368, 42, 0.72 - (SEA_Y - 4), 26);

  // Flush green park turf inside the concentric interchange loops (x=172..324, z=-436..-346).
  k.sheet(
    grass,
    [172, FLOOR + 0.008, -436],
    [324, FLOOR + 0.008, -436],
    [324, FLOOR + 0.008, -346],
    [172, FLOOR + 0.008, -346],
  );

  // "A Day by the Harbour" Color Ribbon Promenade along z=-450..-436 (strictly < 3 cm).
  for (const [x0, x1, st] of [
    [138, 196, sunsetOrange],
    [196, 254, sunsetCoral],
    [254, 312, warmSand],
    [312, 368, skyBlue],
  ] as const) {
    k.sheet(
      st,
      [x0, FLOOR + 0.014, -449.5],
      [x1, FLOOR + 0.014, -449.5],
      [x1, FLOOR + 0.014, -437.5],
      [x0, FLOOR + 0.014, -437.5],
    );
  }
  for (let x = 148; x <= 360; x += 14) {
    k.box(promenadeDark, x, FLOOR + 0.016, -443.5, 0.36, 0.01, 11.4);
  }
  mass(k, concreteMid, 253, FLOOR, -449.6, 230, 0.42, 0.8);
  k.at(253, FLOOR + 0.42, -449.85, 0, () => seawallRail(k, 228));

  // Pedestrian stone walkways connecting promenade (x=152) south/east to Connaught Rd W & Eastern St N.
  k.sheet(
    walkwayStone,
    [149, FLOOR + 0.013, -437.5],
    [155, FLOOR + 0.013, -437.5],
    [155, FLOOR + 0.013, -324],
    [149, FLOOR + 0.013, -324],
  );
  k.sheet(
    walkwayStone,
    [155, FLOOR + 0.013, -330],
    [364, FLOOR + 0.013, -330],
    [364, FLOOR + 0.013, -325],
    [155, FLOOR + 0.013, -325],
  );
  k.sheet(
    walkwayStone,
    [155, FLOOR + 0.013, -424],
    [324, FLOOR + 0.013, -424],
    [324, FLOOR + 0.013, -419],
    [155, FLOOR + 0.013, -419],
  );

  // Surface eastbound Connaught Road West carriageway curving from Fung Mat Rd (138,-364) under Arc 1..4.
  const y = FLOOR + 0.018;
  roadStrip(k, 138, -364, 190, -372, y, 6.2);
  roadStrip(k, 190, -372, 255, -372, y, 6.2);
  roadStrip(k, 255, -372, 326, -352, y, 6.2);
  roadStrip(k, 326, -352, 368, -346, y, 6.2);
}

/** Sai Ying Pun Waterfront Park (西營盤海濱公園): Sea of Clouds trampoline, Sunset Slide &
 * Observation Deck, sand/water sensory play zone, 1970s concrete pipes, pet garden & pergolas. */
function waterfrontParkFeatures(k: GeometryBuilder) {
  // "Sea of Clouds" Trampoline (片片雲海) at (248, FLOOR, -443).
  k.sheet(
    skyBlue,
    [237, FLOOR + 0.018, -447.8],
    [259, FLOOR + 0.018, -447.8],
    [259, FLOOR + 0.018, -438.2],
    [237, FLOOR + 0.018, -438.2],
  );
  for (const [cx, cz, r, h] of [
    [241, -443, 3.2, 0.55],
    [245, -442, 3.8, 0.72],
    [249, -443.5, 4.0, 0.78],
    [253, -442.2, 3.5, 0.65],
    [256.5, -443.5, 2.8, 0.5],
  ]) {
    const mound = new CylinderGeometry(r * 0.72, r, h, 18);
    const mat = new Matrix4().makeTranslation(cx, FLOOR + h / 2, cz);
    k.add(cloudWhite, mound, mat);
    triShape(k, mound, mat);
  }

  // Sunset Slide & Elevated Observation Deck (日落滑梯 & 觀景平台) at (199, FLOOR, -443).
  k.at(199, FLOOR, -443, 0, () => {
    for (const sx of [-4.2, 4.2]) for (const sz of [-2.8, 2.8]) mass(k, darkMetal, sx, 0, sz, 0.24, 3.1, 0.24);
    mass(k, timber, 0, 3.05, 0, 9.2, 0.28, 6.2);
    for (const sz of [-3.0, 3.0]) {
      mass(k, darkMetal, 0, 4.1, sz, 9.2, 0.1, 0.1);
      railing(k.world(-4.6, 3.33, sz), k.world(4.6, 3.33, sz), 0.16);
    }
    // Walkable east access ramp up to deck (world-space triQuad!).
    const r0: V3 = [4.6, 3.33, -1.6];
    const r1: V3 = [4.6, 3.33, 1.6];
    const r2: V3 = [11.2, 0, 1.6];
    const r3: V3 = [11.2, 0, -1.6];
    k.sheet(timber, r0, r1, r2, r3);
    triQuad(k.world(...r0), k.world(...r1), k.world(...r2), k.world(...r3));
    // Signature orange Sunset Slide descending west toward Victoria Harbour (world-space triQuad!).
    const s0: V3 = [-4.6, 3.15, -0.9];
    const s1: V3 = [-4.6, 3.15, 0.9];
    const s2: V3 = [-11.4, 0.15, 0.9];
    const s3: V3 = [-11.4, 0.15, -0.9];
    k.sheet(sunsetOrange, s0, s1, s2, s3);
    triQuad(k.world(...s0), k.world(...s1), k.world(...s2), k.world(...s3));
    mass(k, sunsetOrange, -8.0, 0.15, -0.98, 6.8, 0.35, 0.14);
    mass(k, sunsetOrange, -8.0, 0.15, 0.98, 6.8, 0.35, 0.14);
  });

  // Sand & Water Sensory Play Zone (嬉水嬉沙區) at (286, FLOOR, -443).
  k.sheet(
    warmSand,
    [275, FLOOR + 0.018, -447.5],
    [289, FLOOR + 0.018, -447.5],
    [289, FLOOR + 0.018, -438.5],
    [275, FLOOR + 0.018, -438.5],
  );
  k.sheet(
    playWater,
    [289, FLOOR + 0.018, -447.2],
    [300, FLOOR + 0.018, -447.2],
    [300, FLOOR + 0.018, -438.8],
    [289, FLOOR + 0.018, -438.8],
  );
  for (const bx of [280, 294]) mass(k, timber, bx, FLOOR, -438.0, 3.2, 0.48, 0.65);

  // 1970s Heritage Concrete Pipe Play Zone (154, -442) — 3 painted play pipes.
  for (const [px, pz, st] of [
    [146, -442.5, sunsetOrange],
    [152, -444.2, teal],
    [158, -442.0, hazardYellow],
  ] as const) {
    const pipe = new CylinderGeometry(1.1, 1.1, 3.2, 16);
    pipe.rotateZ(Math.PI / 2);
    const pm = new Matrix4().makeTranslation(px, FLOOR + 1.1, pz);
    k.add(st, pipe, pm);
    triShape(k, pipe, pm);
  }

  // Fenced Pet Garden enclave (寵物公園) at (154, FLOOR, -412).
  k.sheet(
    grass,
    [141, FLOOR + 0.012, -424],
    [164, FLOOR + 0.012, -424],
    [164, FLOOR + 0.012, -400],
    [141, FLOOR + 0.012, -400],
  );
  for (const [fx, fz, w, d] of [
    [152.5, -424, 23, 0.14],
    [152.5, -400, 23, 0.14],
    [141, -412, 0.14, 24],
  ]) {
    mass(k, darkMetal, fx, FLOOR, fz, w, 1.15, d);
  }
  mass(k, timber, 152, FLOOR, -412, 4.4, 0.65, 1.4);

  // 6 Timber-slatted shade pergolas along the promenade.
  for (const px of [174, 224, 266, 314, 338, 358]) {
    pergola(k, px, -443.5, 6.2, 3.0);
    addLight(px, -443.5, 14, '#ffe2b0', 0.62);
  }
}

/** WNW-facing twin 3-lane WHC portal, fluted retaining walls with harbour-wave murals,
 * overhead sun-adaptation louvre screen, VMS gantry & HKeToll gantry (x=326..368). */
function tunnelPortalAndTrench(k: GeometryBuilder) {
  const x0 = 326;
  const x1 = 368;
  const y0 = FLOOR;
  const y1 = 0.75;
  const drop = y0 - y1;
  const span = x1 - x0;

  for (const [zA, zB] of [
    [-379.5, -370.0],
    [-366.5, -357.0],
  ]) {
    const width = zB - zA;
    k.sheet(roadDeck, [x0, y0, zA], [x1, y1, zA], [x1, y1, zB], [x0, y0, zB]);
    triQuad([x0, y0, zA], [x1, y1, zA], [x1, y1, zB], [x0, y0, zB]);
    k.sheet(concreteDark, [x0, y0 - 0.25, zB], [x1, y1 - 0.25, zB], [x1, y1 - 0.25, zA], [x0, y0 - 0.25, zA]);
    for (const lane of [1, 2]) {
      const lz = zA + (width * lane) / 3;
      for (let d = 0; d < 8; d++) {
        const t0 = (d + 0.14) / 8;
        const t1 = (d + 0.64) / 8;
        const xa = x0 + t0 * span;
        const xb = x0 + t1 * span;
        const ya = y0 - t0 * drop + 0.014;
        const yb = y0 - t1 * drop + 0.014;
        k.sheet(dashWhite, [xa, ya, lz - 0.08], [xb, yb, lz - 0.08], [xb, yb, lz + 0.08], [xa, ya, lz + 0.08]);
      }
    }
    const hya = y0 - (0.6 / span) * drop + 0.012;
    const hyb = y0 - (1.2 / span) * drop + 0.012;
    k.sheet(
      hazardYellow,
      [x0 + 0.6, hya, zA + 0.2],
      [x0 + 1.2, hyb, zA + 0.2],
      [x0 + 1.2, hyb, zB - 0.2],
      [x0 + 0.6, hya, zB - 0.2],
    );
  }

  // Chamfered central dividing wall between north and south bores (z=-368.25).
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    const xm = x0 + t * span;
    const ym = y0 - t * drop;
    mass(k, concreteLight, xm, ym - 0.15, -368.25, span / 10 + 0.1, 1.35, 2.4);
    k.box(hazardYellow, xm, ym + 0.85, -368.25, span / 10 - 0.35, 0.16, 2.44);
    if (i % 3 === 1 && i < 8) {
      mass(k, steel, xm, ym + 1.2, -368.25, 0.16, 5.2, 0.16);
      k.box(steel, xm, ym + 6.32, -368.25, 0.16, 0.14, 2.8);
      for (const s of [-1, 1]) k.box(sodiumGlow, xm, ym + 6.2, -368.25 + s * 1.2, 0.36, 0.1, 0.65);
    }
  }

  // Fluted retaining walls flanking the open-cut trench + colourful harbour-wave murals outside.
  for (const [zWall, side] of [
    [-380.6, 1],
    [-355.9, -1],
  ]) {
    mass(k, concreteLight, (x0 + x1) / 2, SEA_Y - 4, zWall, span + 2, FLOOR + 1.25 - (SEA_Y - 4), 1.6);
    for (let x = x0 + 2; x <= x1 - 2; x += 3.6) {
      const yBase = y0 - ((x - x0) / span) * drop;
      k.box(ribGrey, x, yBase, zWall + side * 0.88, 0.44, FLOOR + 1.15 - yBase, 0.3);
    }
    // Outer community mural bands facing the park & walkway.
    for (const [mx, col] of [
      [333, skyBlue],
      [341, sunsetCoral],
      [349, teal],
      [357, sunsetOrange],
      [364, skyBlue],
    ] as const) {
      k.box(col, mx, FLOOR + 0.05, zWall - side * 0.86, 6.2, 1.05, 0.12);
    }
  }

  // Overhead sun-adaptation louvre screen beams across the mouth approaching the bores (x=342..365).
  for (let lx = 342; lx <= 365; lx += 2.6) {
    mass(k, darkMetal, lx, FLOOR + 1.35, -368.25, 0.36, 0.42, 24.4);
  }

  // Portal headwall under Eastern Street North (x=368..380, z=-381..-355).
  mass(k, concreteLight, 374, SEA_Y - 4, -368.25, 12, FLOOR + 5.6 - (SEA_Y - 4), 26.8);
  for (const zBore of [-374.75, -361.75]) {
    k.box(boreBlack, 367.85, 0.75, zBore, 0.55, 4.9, 8.2);
    mass(k, concreteMid, 367.9, 0.75, zBore - 4.4, 1.5, 5.3, 0.6);
    mass(k, concreteMid, 367.9, 0.75, zBore + 4.4, 1.5, 5.3, 0.6);
    mass(k, concreteMid, 367.85, 5.65, zBore, 1.6, 0.72, 9.4);
    k.box(sodiumGlow, 367.5, 5.32, zBore, 0.14, 0.12, 7.2);
    for (const off of [-2.4, 0, 2.4]) redXSignal(k, 367.0, 6.0, zBore + off);
  }
  k.at(367.55, 7.1, -368.25, -Math.PI / 2, () => {
    nameBoard(k, '西區海底隧道', 0, 0, 0, 12.8, 1.65);
  });

  // Overhead steel HKeToll gantry above the trench mouth (x=334) + VMS lane-control gantry (x=352).
  for (const gz of [-380.8, -355.7]) mass(k, steel, 334, FLOOR, gz, 0.55, 6.4, 0.55);
  mass(k, steel, 334, FLOOR + 5.9, -368.25, 0.62, 0.72, 25.8);
  for (const sz of [-376.5, -372.5, -364.0, -360.0]) k.box(darkMetal, 334, FLOOR + 5.55, sz, 0.7, 0.35, 0.55);
  k.at(333.3, FLOOR + 6.2, -368.25, -Math.PI / 2, () => {
    nameBoard(k, '西區海底隧道 九龍', 0, 0, 0, 11.4, 1.55);
  });
  for (const gz of [-380.8, -355.7]) mass(k, steel, 352, FLOOR, gz, 0.45, 5.2, 0.45);
  mass(k, steel, 352, FLOOR + 4.75, -368.25, 0.5, 0.55, 25.8);
  k.box(darkMetal, 351.7, FLOOR + 4.95, -368.25, 0.25, 1.25, 8.2);
  k.box(amberLamp, 351.5, FLOOR + 4.95, -368.25, 0.08, 0.32, 6.4);
}

/** WHC Maintenance / Electrical Substation Compound, bus shelters, traffic signals,
 * shrub planters & mature street trees populating the blank ground beneath the loops. */
function interchangeEnvironment(k: GeometryBuilder) {
  // WHC Maintenance / Electrical Substation Compound at (298, FLOOR, -342).
  k.at(298, FLOOR, -342, 0, () => {
    mass(k, concreteLight, 0, 0, 0, 16, 4.8, 9);
    mass(k, concreteDark, 0, 4.8, 0, 16.4, 0.38, 9.4);
    k.box(darkMetal, -4.2, 0.1, 4.54, 4.2, 3.2, 0.14);
    k.box(darkMetal, 3.2, 1.6, 4.54, 6.6, 2.2, 0.14);
    k.box(darkMetal, 0, 1.6, -4.54, 12.0, 2.0, 0.14);
    for (const bx of [-8.4, 8.4]) for (const bz of [-4.9, 4.9]) mass(k, hazardYellow, bx, 0, bz, 0.22, 0.9, 0.22);
    // Emergency phone pillar.
    mass(k, hazardYellow, -9.8, 0, 4.2, 0.38, 1.85, 0.38);
  });

  // Two authentic HK cantilevered glass/steel bus shelters along Connaught Rd W & Eastern St N.
  busShelter(k, 240, -326.0, 0);
  busShelter(k, 354, -341.0, -0.15);

  // Traffic signal poles framing Connaught Rd W / Eastern St North ground junction.
  trafficSignal(k, 360, -343, Math.PI);
  trafficSignal(k, 371, -349, -Math.PI / 2);

  // Raised granite shrub planters tucked inside the lawn clear of all roads/ramps.
  for (const [px, pz, w, d] of [
    [224, -356, 12, 3.2],
    [258, -356, 12, 3.2],
    [224, -408, 14, 3.4],
    [256, -408, 12, 3.4],
    [194, -346, 10, 2.8],
    [212, -327.5, 16, 2.2],
    [276, -327.5, 18, 2.2],
    [322, -327.5, 14, 2.2],
  ]) {
    mass(k, concreteMid, px, FLOOR, pz, w, 0.48, d);
    mass(k, shrub, px, FLOOR + 0.48, pz, w - 0.5, 0.58, d - 0.5);
  }

  // Mature ficus / shade trees framing the interchange lawn, promenade, and Connaught Rd W verge.
  const trees: [number, number, number, boolean][] = [
    [144, -384, 1.0, false],
    [144, -354, 0.9, true],
    [166, -334, 1.0, false],
    [186, -334, 0.95, true],
    [212, -344, 0.9, false],
    [234, -344, 1.0, true],
    [256, -344, 0.95, false],
    [278, -342, 0.9, true],
    [216, -388, 1.05, false],
    [236, -386, 1.0, true],
    [256, -384, 0.95, false],
    [216, -398, 0.9, true],
    [244, -402, 0.95, false],
    [272, -398, 1.0, true],
    [296, -384, 0.85, false],
    [314, -394, 0.9, true],
    [188, -406, 0.95, false],
    [166, -424, 1.05, true],
    [176, -432, 0.95, false],
    [194, -434, 0.9, true],
    [218, -434, 0.85, false],
    [248, -432, 0.95, true],
    [276, -432, 1.0, false],
    [304, -432, 0.95, true],
    [322, -432, 0.9, false],
    [340, -392, 0.85, true],
    [356, -386, 0.85, false],
    [316, -336, 0.85, true],
    [336, -336, 0.9, false],
  ];
  for (const [tx, tz, sc, bright] of trees) shadeTree(k, tx, tz, sc, bright);
}

const skipArcCrossing = (x: number, z: number) =>
  z > -323.5 || (x > 132 && x < 208 && z < -332 && z > -388) || (x > 180 && x < 330 && z < -346 && z > -378);

/** Real-life 4 concentric sweeping WHC interchange arcs with seamless V-gores flush
 * against Route 4's north (EB) and south (WB) carriageway edges (left-hand traffic). */
function interchangeLoops(k: GeometryBuilder) {
  // Arc 1 (Outermost): Route 4 EB (north gore x=104..130) -> WHC North Bore outer lane (326, 3.62, -378.0).
  goreApron(k, {
    tip: [104, 15.35, -319.2],
    noseSouth: [130, 15.35, -319.2],
    noseNorth: [130, 15.35, -323.3],
  });
  sweptBridge(
    k,
    [
      [130, 15.35, -321.25],
      [142, 15.5, -330.0],
      [156, 15.7, -356.0],
      [166, 15.6, -394.0],
      [188, 14.8, -426.0],
      [224, 13.6, -439.0],
      [264, 11.4, -425.0],
      [296, 7.6, -398.0],
      [314, 4.6, -381.5],
      [326, 3.62, -378.0],
    ],
    {
      halfW: 2.05,
      depth: 1.1,
      steps: 44,
      pierEvery: 6,
      accent: teal,
      baseY: FLOOR,
      abutmentH: 4.0,
      lamps: true,
      skipPier: skipArcCrossing,
    },
  );

  // Arc 2 (Exit 9): Route 4 WB (south gore x=436..464) crosses OVER Route 4 -> WHC North Bore inner lane (326, 3.62, -372.5).
  goreApron(k, {
    tip: [464, 15.35, -304.8],
    noseSouth: [436, 15.35, -304.8],
    noseNorth: [436, 15.35, -300.7],
  });
  sweptBridge(
    k,
    [
      [436, 15.35, -302.75],
      [412, 18.0, -301.8],
      [388, 21.4, -304.2],
      [368, 22.6, -312.5],
      [342, 22.0, -326.0],
      [302, 20.2, -338.0],
      [250, 18.2, -349.0],
      [200, 16.4, -366.0],
      [174, 14.8, -394.0],
      [194, 13.8, -419.0],
      [224, 12.8, -429.0],
      [260, 10.4, -415.0],
      [292, 7.2, -390.5],
      [314, 4.5, -375.5],
      [326, 3.62, -372.5],
    ],
    {
      halfW: 2.05,
      depth: 1.1,
      steps: 64,
      pierEvery: 7,
      accent: teal,
      baseY: FLOOR,
      abutmentH: 4.0,
      skipPier: skipArcCrossing,
    },
  );

  // Arc 3 (Exit 1A): WHC South Bore outer lane (326, 3.62, -364.0) crosses OVER Arc 2, Arc 1 & Route 4 -> Route 4 WB (south gore x=12..38).
  sweptBridge(
    k,
    [
      [326, 3.62, -364.0],
      [310, 4.8, -366.5],
      [284, 8.2, -383.0],
      [252, 12.4, -406.0],
      [220, 17.0, -417.0],
      [194, 21.2, -398.0],
      [182, 22.8, -372.0],
      [166, 23.0, -352.0],
      [144, 22.8, -334.0],
      [116, 22.6, -312.0],
      [92, 20.4, -302.5],
      [66, 17.5, -302.6],
      [38, 15.35, -302.75],
    ],
    {
      halfW: 2.05,
      depth: 1.1,
      steps: 56,
      pierEvery: 6,
      accent: teal,
      baseY: FLOOR,
      abutmentH: 0,
      skipPier: skipArcCrossing,
    },
  );
  goreApron(k, {
    tip: [12, 15.35, -304.8],
    noseSouth: [38, 15.35, -304.8],
    noseNorth: [38, 15.35, -300.7],
  });

  // Arc 4 (Exit 1B): WHC South Bore inner lane (326, 3.62, -358.5) -> Route 4 EB (north gore x=334..362).
  sweptBridge(
    k,
    [
      [326, 3.62, -358.5],
      [310, 4.4, -360.8],
      [286, 7.2, -374.0],
      [260, 9.6, -390.5],
      [234, 10.6, -399.0],
      [204, 10.8, -382.0],
      [200, 11.0, -356.0],
      [226, 11.8, -338.0],
      [268, 13.4, -326.5],
      [312, 14.9, -322.0],
      [334, 15.35, -321.25],
    ],
    {
      halfW: 2.05,
      depth: 1.1,
      steps: 44,
      pierEvery: 6,
      accent: teal,
      baseY: FLOOR,
      abutmentH: 0,
      skipPier: skipArcCrossing,
    },
  );
  goreApron(k, {
    tip: [362, 15.35, -319.2],
    noseSouth: [334, 15.35, -319.2],
    noseNorth: [334, 15.35, -323.3],
  });
}

/** Closure barricades sealing the WHC trench mouth (x=325.6) and east headwall (x=368). */
function closureBarricade(k: GeometryBuilder) {
  const wCount = 17;
  for (let i = 0; i < wCount; i++) {
    const z = -381 + (i + 0.5) * (26 / wCount);
    k.at(325.6, FLOOR, z, -Math.PI / 2, () => waterBarrier(k, i));
  }
  k.at(326.3, FLOOR, -368, -Math.PI / 2, () => fencePanel(k, 26));
  barrier([325.6, FLOOR, -381.5], [325.6, FLOOR, -354.5], -0.5, 16, 0.6, true);
  barrier([368, 0, -381.5], [368, 0, -354.5], -0.5, 16, 1.0, true);
  k.at(321.5, FLOOR, -368.25, -Math.PI / 2, () => roadClosedSign(k));
}

export function westernHarbourCrossing(k: GeometryBuilder) {
  headlandDeck(k);
  waterfrontParkFeatures(k);
  tunnelPortalAndTrench(k);
  interchangeEnvironment(k);
  interchangeLoops(k);
  closureBarricade(k);
}
