/**
 * Western Harbour Crossing Hong Kong Island Portal (西區海底隧道 港島入口)
 * and real-life 4-arc concentric Route 3 <-> Route 4 interchange calibrated to
 * Google Maps (x=136..368, z=-450..-323.3). Portal bores face WNW at x=326..368
 * beneath Eastern Street North and remain blocked off with water barriers (水馬),
 * steel fences, and ROAD CLOSED signs.
 */
import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { barrier, solid, triQuad } from '../colliders';
import { SEA_Y } from '../layout';
import { sweptBridge } from '../streets/transit';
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
const promenadeLight = paint('#cbc8bf', 0.88, 0.02);
const promenadeDark = paint('#6d7273', 0.88, 0.02);
const sodiumGlow: Style = { mat: 'neon', c: hex('#ffae42'), a: [0, 0, 3.2, 0] };
const redXGlow: Style = { mat: 'neon', c: hex('#ff2e1f'), a: [0, 0, 6.5, 0] };
const amberLamp: Style = { mat: 'neon', c: hex('#ffa51e'), a: [0, 0, 5.0, 0] };
const hazardYellow = paint('#e8b225', 0.55, 0.1);
const darkMetal = metal('#24282b', 0.5, 0.5);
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

/** Reclaimed WHC headland deck (x=138..368, z=-450..-323.3), leaving the sunken open-cut
 * trench (x=326..368, z=-380..-356) completely clear, plus green lawns, north promenade,
 * and the surface eastbound Connaught Road West loop link. */
function headlandDeck(k: GeometryBuilder) {
  // South slab (x=138..368, z=-356..-323.3).
  mass(k, concreteMid, 253, SEA_Y - 4, -339.65, 230, FLOOR - (SEA_Y - 4), 32.7);
  // North slab (x=138..368, z=-450..-380).
  mass(k, concreteMid, 253, SEA_Y - 4, -415, 230, FLOOR - (SEA_Y - 4), 70);
  // West slab between south & north bands west of trench mouth (x=138..326, z=-380..-356).
  mass(k, concreteMid, 232, SEA_Y - 4, -368, 188, FLOOR - (SEA_Y - 4), 24);
  // Underwater concrete floor beneath the open-cut trench (top at 0.72 > SEA_Y=0.6).
  mass(k, concreteDark, 347, SEA_Y - 4, -368, 42, 0.72 - (SEA_Y - 4), 26);

  // Flush green park turf inside the concentric interchange loops (x=175..324, z=-436..-346).
  k.sheet(
    grass,
    [175, FLOOR + 0.008, -436],
    [324, FLOOR + 0.008, -436],
    [324, FLOOR + 0.008, -346],
    [175, FLOOR + 0.008, -346],
  );

  // Fung Mat Road Promenade & Sai Ying Pun Waterfront Park northern seawall strip (z=-450..-438).
  k.sheet(
    promenadeLight,
    [138, FLOOR + 0.012, -450],
    [368, FLOOR + 0.012, -450],
    [368, FLOOR + 0.012, -438],
    [138, FLOOR + 0.012, -438],
  );
  for (let x = 144; x <= 360; x += 12) {
    k.box(promenadeDark, x, FLOOR + 0.016, -444, 0.48, 0.012, 11.4);
  }
  mass(k, concreteMid, 253, FLOOR, -449.6, 230, 0.42, 0.8);
  k.at(253, FLOOR + 0.42, -449.85, 0, () => seawallRail(k, 228));

  // Surface eastbound Connaught Road West carriageway curving from Fung Mat Rd (138,-364) under Arc 1/2/3/4.
  const y = FLOOR + 0.018;
  roadStrip(k, 138, -364, 190, -372, y, 6.2);
  roadStrip(k, 190, -372, 255, -372, y, 6.2);
  roadStrip(k, 255, -372, 326, -352, y, 6.2);
  roadStrip(k, 326, -352, 368, -346, y, 6.2);
}

/** WNW-facing twin 3-lane WHC portal and fluted open-cut trench (x=326..368, z=-380..-356).
 * Trench floor sits at y1=0.75 (> SEA_Y=0.6) so harbour water never floods the trench. */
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

  // Fluted retaining walls flanking the open-cut trench.
  for (const [zWall, side] of [
    [-380.6, 1],
    [-355.9, -1],
  ]) {
    mass(k, concreteLight, (x0 + x1) / 2, SEA_Y - 4, zWall, span + 2, FLOOR + 1.25 - (SEA_Y - 4), 1.6);
    for (let x = x0 + 2; x <= x1 - 2; x += 3.6) {
      const yBase = y0 - ((x - x0) / span) * drop;
      k.box(ribGrey, x, yBase, zWall + side * 0.88, 0.44, FLOOR + 1.15 - yBase, 0.3);
    }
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

  // Overhead steel HKeToll gantry above the trench mouth (x=334).
  for (const gz of [-380.8, -355.7]) mass(k, steel, 334, FLOOR, gz, 0.55, 6.4, 0.55);
  mass(k, steel, 334, FLOOR + 5.9, -368.25, 0.62, 0.72, 25.8);
  k.at(333.3, FLOOR + 6.2, -368.25, -Math.PI / 2, () => {
    nameBoard(k, '西區海底隧道 九龍', 0, 0, 0, 11.4, 1.55);
  });
}

const skipArcCrossing = (x: number, z: number) =>
  (x > 130 && x < 208 && z < -332 && z > -388) || (x > 180 && x < 332 && z < -346 && z > -378);

/** Real-life 4 concentric sweeping WHC interchange arcs calibrated to Google Maps.
 * Crossing checks verified: Arc1/Arc2, Arc1/Arc4, Arc3/Arc4 disjoint in XZ;
 * Arc1/Arc3 >= 4.55 m, Arc2/Arc3 >= 6.07 m, Arc2/Arc4 >= 6.71 m vertically separated. */
function interchangeLoops(k: GeometryBuilder) {
  // Arc 1 (Outermost): Route 4 EB (x=108) -> WHC North Bore outer lane (z=-378.0), clockwise.
  sweptBridge(
    k,
    [
      [108, 15.35, -319.2],
      [128, 16.4, -325.0],
      [148, 17.8, -348.0],
      [168, 17.4, -392.0],
      [190, 15.4, -426.0],
      [224, 13.8, -439.0],
      [264, 11.4, -425.0],
      [296, 7.6, -398.0],
      [315, 4.6, -381.5],
      [328, 3.64, -378.0],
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

  // Arc 2 (2nd from outside): Route 4 WB Exit 9 (x=492) -> WHC North Bore inner lane (z=-372.5), clockwise.
  sweptBridge(
    k,
    [
      [492, 15.35, -319.2],
      [450, 16.0, -323.0],
      [390, 17.2, -330.0],
      [316, 18.0, -338.0],
      [242, 18.4, -348.0],
      [194, 17.6, -366.0],
      [176, 16.4, -392.0],
      [194, 14.8, -418.0],
      [224, 13.2, -429.0],
      [260, 10.6, -415.0],
      [292, 7.2, -390.5],
      [314, 4.5, -375.5],
      [328, 3.64, -372.5],
    ],
    {
      halfW: 2.05,
      depth: 1.1,
      steps: 56,
      pierEvery: 7,
      accent: teal,
      baseY: FLOOR,
      abutmentH: 4.0,
      skipPier: skipArcCrossing,
    },
  );

  // Arc 3 (Exit 1A): WHC South Bore outer lane (z=-364.0) -> Route 4 WB (x=60), CCW under Arc 1 & 2.
  sweptBridge(
    k,
    [
      [328, 3.64, -364.0],
      [314, 4.4, -366.5],
      [286, 7.6, -383.0],
      [254, 10.2, -406.0],
      [222, 11.2, -417.0],
      [192, 11.0, -396.0],
      [178, 10.8, -368.0],
      [150, 11.0, -342.0],
      [112, 12.6, -328.0],
      [82, 14.9, -320.2],
      [60, 15.35, -319.2],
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

  // Arc 4 (Exit 1B): WHC South Bore inner lane (z=-358.5) -> Route 4 EB (x=358), innermost CCW under Arc 2.
  sweptBridge(
    k,
    [
      [328, 3.64, -358.5],
      [312, 4.4, -360.8],
      [286, 7.2, -374.0],
      [260, 9.6, -390.5],
      [234, 10.6, -399.0],
      [204, 10.8, -382.0],
      [200, 11.0, -356.0],
      [226, 11.8, -338.0],
      [268, 13.4, -326.0],
      [318, 14.9, -320.2],
      [358, 15.35, -319.2],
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
}

/** Closure barricades sealing the WHC trench mouth (x=324.5) and east headwall (x=368). */
function closureBarricade(k: GeometryBuilder) {
  const wCount = 17;
  for (let i = 0; i < wCount; i++) {
    const z = -381 + (i + 0.5) * (26 / wCount);
    k.at(324.5, FLOOR, z, -Math.PI / 2, () => waterBarrier(k, i));
  }
  k.at(325.6, FLOOR, -368, -Math.PI / 2, () => fencePanel(k, 26));
  barrier([324.5, FLOOR, -381.5], [324.5, FLOOR, -354.5], -0.5, 16, 0.6, true);
  barrier([368, 0, -381.5], [368, 0, -354.5], -0.5, 16, 1.0, true);
  k.at(321.5, FLOOR, -368.25, -Math.PI / 2, () => roadClosedSign(k));
}

export function westernHarbourCrossing(k: GeometryBuilder) {
  headlandDeck(k);
  tunnelPortalAndTrench(k);
  interchangeLoops(k);
  closureBarricade(k);
}
