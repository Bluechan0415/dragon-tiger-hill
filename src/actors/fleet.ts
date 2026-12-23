import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
/** Vehicle catalogue. Bodies are bevelled extrusions of a side profile, then tapered and crowned like pressed steel. */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  InterleavedBuffer,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three/webgpu';

import carAsset from '../assets/car.json';
import { hex, Kit, type RGB, type Style, type V3 } from '../core/geo';
import { simplify } from '../core/lod';

const KINDS = ['taxi', 'sedan', 'coupe', 'patrol', 'van', 'minibus', 'bus', 'tram', 'scooter'] as const;
export type Kind = (typeof KINDS)[number];
interface Wheel {
  x: number;
  y: number;
  z: number;
  r: number;
  w: number;
}
export interface Model {
  geometry: BufferGeometry;
  wheels: Wheel[];
  /** Half extents of the collision box and its centre height. */
  half: V3;
  centre: number;
  seat: V3;
  name: string;
  zh: string;
  mass: number;
  /** Engine force, top speed (m/s) and tyre grip. */
  power: number;
  top: number;
  grip: number;
}

const body = (c: string | RGB, rough = 0.3, metal = 0, glow = 0, lamp = 0): Style => ({
  mat: 'body',
  c: typeof c === 'string' ? hex(c) : c,
  a: [rough, metal, glow, lamp],
});
const GLASS = body('#10181c', 0.08, 0.1);
const TRIM = body('#15181a', 0.75, 0.1);
const CHROME = body('#c9ced0', 0.18, 0.95);
const HEAD = body('#fff3d8', 0.2, 0, 7, 4);
const TAIL = body('#ff1f12', 0.3, 0, 1, 1);
const AMBER = body('#ff9a1f', 0.3, 0, 0.8, 4);
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** Extrudes a (z, y) side profile across the width and shapes it: nose taper and tumblehome. */
function hull(
  profile: [number, number][],
  width: number,
  nose: number,
  tumble: number,
  from: number,
  bevel = 0.07,
): BufferGeometry {
  const shape = new Shape(profile.map(([z, y]) => new Vector2(z, y)));
  const g = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    steps: 6,
    bevelEnabled: true,
    bevelSize: bevel * 0.8,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  const p = g.attributes['position'];
  let [lo, hi] = [0, 0];
  const [front, rear] = [Math.max(...profile.map(([z]) => z)), Math.min(...profile.map(([z]) => z))];
  for (let i = 0; i < p.count; i++) {
    lo = Math.min(lo, p.getZ(i));
    hi = Math.max(hi, p.getZ(i));
  }
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    // the bevel grows the outline, so pull the ends back to the length that was asked for
    const z = p.getZ(i) * (p.getZ(i) > 0 ? front / hi : rear / lo);
    const t = Math.min(1, Math.abs(x) / (width / 2));
    const end = z > 0 ? z / front : z / rear;
    p.setZ(i, z - Math.sign(z) * nose * t * t * Math.max(0, end - 0.55) * 2.2);
    p.setX(i, x * (1 - Math.max(0, y - from) * tumble));
  }
  return toCreasedNormals(g, 0.55);
}
/** Where the bodywork ends at a given distance from the centre line, matching the taper in `hull`. */
const sweep = (h: number, width: number, nose: number) => (x: number) => h - nose * 0.99 * ((2 * x) / width) ** 2;
/** Round wheel-arch cut into the lower edge of a profile. */
const arch = (z: number, y: number, r: number): [number, number][] =>
  Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI - (i / 10) * Math.PI;
    return [z + Math.cos(a) * r, Math.max(y, 0.34 + Math.sin(a) * r)];
  });
function beam(k: Kit, s: Style, a: V3, b: V3, w: number) {
  const [p, q] = [new Vector3(...a), new Vector3(...b)];
  const len = p.distanceTo(q);
  const m = new Matrix4().lookAt(p, q, new Vector3(1, 0, 0)).setPosition(p.clone().add(q).multiplyScalar(0.5));
  const g = new CylinderGeometry(w / 2, w / 2, len, 6).rotateX(Math.PI / 2);
  k.add(s, g, m);
}
const finish = (k: Kit) => k.geo('body', 0, 0).build();

interface CarSpec {
  L: number;
  W: number;
  hood: number;
  belt: number;
  roof: number;
  screen: [number, number];
  rear: [number, number];
  axle: [number, number];
  wheel: number;
  paint: string;
  top?: string;
  bumper?: string;
  wing?: boolean;
  /** How far the corners sweep back. Lower is boxier. */
  nose?: number;
  low?: number;
}
function car(o: CarSpec, extra: (k: Kit) => void): { geometry: BufferGeometry; wheels: Wheel[] } {
  const k = new Kit(0);
  const h = o.L / 2;
  const low = o.low ?? 0.26;
  const r = o.wheel + 0.07;
  const paint = body(o.paint, 0.26, 0.15);
  const nose = o.nose ?? 0.24;
  const end = sweep(h, o.W, nose);
  const lower: [number, number][] = [
    [-h + 0.12, low],
    ...arch(o.axle[1], low, r),
    ...arch(o.axle[0], low, r),
    [h - 0.14, low],
    [h - 0.01, low + 0.16],
    [h - 0.02, o.hood - 0.2],
    [h - 0.16, o.hood - 0.04],
    [o.screen[0], o.belt - 0.02],
    [o.rear[1], o.belt],
    [-h + 0.12, o.belt - 0.03],
    [-h + 0.01, o.belt - 0.2],
    [-h, low + 0.2],
  ];
  k.add(paint, hull(lower, o.W, nose, 0.05, 0.6));
  const cab: [number, number][] = [
    [o.screen[0], o.belt - 0.05],
    [o.screen[1], o.roof - 0.05],
    [o.rear[0], o.roof - 0.04],
    [o.rear[1], o.belt - 0.05],
  ];
  k.add(GLASS, hull(cab, o.W - 0.16, 0.04, 0.3, o.belt, 0.05));
  const roofC = o.top ? body(o.top, 0.28, 0.3) : paint;
  const w = (o.W - 0.16) * (1 - (o.roof - o.belt) * 0.3);
  k.add(
    roofC,
    hull(
      [
        [o.screen[1] + 0.05, o.roof - 0.07],
        [o.screen[1] - 0.12, o.roof - 0.005],
        [o.rear[0] + 0.12, o.roof + 0.005],
        [o.rear[0] - 0.05, o.roof - 0.06],
      ],
      w + 0.05,
      0.02,
      0,
      9,
      0.04,
    ),
  );
  for (const s of [-1, 1]) {
    const [bx, tx] = [s * (o.W / 2 - 0.09), s * (w / 2)];
    beam(k, roofC, [bx, o.belt - 0.03, o.screen[0]], [tx, o.roof - 0.04, o.screen[1]], 0.075);
    beam(k, roofC, [bx, o.belt - 0.03, o.rear[1]], [tx, o.roof - 0.04, o.rear[0]], 0.11);
    const mid = (o.screen[1] + o.rear[0]) / 2 + 0.04;
    beam(k, TRIM, [bx + s * 0.005, o.belt - 0.03, mid], [tx, o.roof - 0.05, mid], 0.07);
    k.box(TRIM, s * (o.W / 2 + 0.005), low - 0.02, 0, 0.05, 0.1, o.axle[0] - o.axle[1] - r * 2);
    k.box(paint, s * (o.W / 2 + 0.09), o.belt + 0.02, o.screen[0] - 0.12, 0.2, 0.12, 0.1);
    k.box(CHROME, s * (o.W / 2 - 0.005), o.belt - 0.16, mid - 0.2, 0.03, 0.025, 0.16);
    for (const z of [mid, o.screen[0] - 0.06, o.rear[1] + 0.35])
      k.box(TRIM, s * (o.W / 2 - 0.008), low + 0.1, z, 0.012, o.belt - low - 0.16, 0.012);
    k.box(HEAD, s * (o.W / 2 - 0.33), o.hood - 0.27, end(o.W / 2 - 0.33) - 0.045, 0.34, 0.13, 0.14);
    k.box(AMBER, s * (o.W / 2 - 0.1), o.hood - 0.27, end(o.W / 2 - 0.1) - 0.05, 0.1, 0.13, 0.14);
    k.box(TAIL, s * (o.W / 2 - 0.26), o.belt - 0.31, -end(o.W / 2 - 0.26) + 0.045, 0.36, 0.16, 0.14);
  }
  k.box(TRIM, 0, o.hood - 0.28, h - 0.02, o.W * 0.46, 0.13, 0.06);
  // Hong Kong plates: white in front, yellow behind, seated on the bumpers
  k.box(body('#f1efe2', 0.4, 0, 0.25), 0, low + 0.05, h + 0.062, 0.52, 0.12, 0.02);
  k.box(body('#f0c419', 0.4, 0, 0.35), 0, low + 0.24, -h - 0.022, 0.52, 0.13, 0.02);
  for (const s of [-1, 1]) {
    const strip: [number, number][] = [
      [s * (h - 0.22), low + 0.02],
      [s * (h + 0.055), low + 0.02],
      [s * (h + 0.055), low + 0.17],
      [s * (h - 0.22), low + 0.17],
    ];
    k.add(
      o.bumper ? body(o.bumper, 0.6) : paint,
      hull(s > 0 ? strip : strip.toReversed(), o.W + 0.03, nose, 0, 9, 0.04),
    );
  }
  for (const y of [0.25, 0.21, 0.17]) k.box(CHROME, 0, o.hood - y, h + 0.016, o.W * 0.44, 0.014, 0.012);
  k.box(TRIM, 0, o.belt - 0.02, -h + 0.52, o.W - 0.34, 0.012, 0.014);
  k.box(TRIM, 0, o.belt - 0.15, -h - 0.012, 0.3, 0.03, 0.02);
  k.box(TRIM, 0, low - 0.04, 0, o.W - 0.22, 0.12, o.L - 0.5);
  if (o.wing) {
    k.box(paint, 0, o.belt + 0.2, -h + 0.22, o.W - 0.24, 0.035, 0.28);
    for (const s of [-0.5, 0.5]) k.box(TRIM, s, o.belt - 0.05, -h + 0.24, 0.05, 0.28, 0.12);
  }
  extra(k);
  const ww = 0.2;
  const wheels = o.axle.flatMap((z) =>
    [-1, 1].map((s): Wheel => ({ x: s * (o.W / 2 - ww / 2 - 0.02), y: o.wheel, z, r: o.wheel, w: ww })),
  );
  return { geometry: finish(k), wheels };
}

interface BoxSpec {
  L: number;
  W: number;
  H: number;
  paint: string;
  band: string;
  axle: [number, number];
  wheel: number;
  decks: number;
  rails?: boolean;
  sign: string;
  roof?: string;
}
/** Buses, minibuses, vans and trams: rounded boxes with glazed decks. */
function coach(o: BoxSpec): { geometry: BufferGeometry; wheels: Wheel[] } {
  const k = new Kit(0);
  const h = o.L / 2;
  const low = o.rails ? 0.42 : 0.32;
  const paint = body(o.paint, 0.34, 0.05);
  const r = o.wheel + 0.08;
  const skirt: [number, number][] = o.rails
    ? [
        [-h, low],
        [h, low],
      ]
    : [[-h, low], ...arch(o.axle[1], low, r), ...arch(o.axle[0], low, r), [h, low]];
  k.add(
    paint,
    hull(
      [
        ...skirt,
        [h + 0.02, o.H * 0.4],
        [h - (o.rails ? 0.02 : 0.16), o.H - 0.1],
        [h - 0.3, o.H],
        [-h + 0.12, o.H],
        [-h, o.H - 0.12],
      ],
      o.W,
      0.12,
      0.012,
      1,
      0.1,
    ),
  );
  const end = sweep(h, o.W, 0.12);
  if (o.roof)
    k.add(
      body(o.roof, 0.34, 0.05),
      hull(
        [
          [h - 0.13, o.H - 0.24],
          [h - 0.3, o.H + 0.02],
          [-h + 0.12, o.H + 0.02],
          [-h - 0.01, o.H - 0.24],
        ],
        o.W + 0.03,
        0.12,
        0.012,
        1,
        0.1,
      ),
    );
  const deckH = (o.H - low) / o.decks;
  for (let d = 0; d < o.decks; d++) {
    const y = low + deckH * d + (d ? 0.62 : o.decks > 1 ? 0.92 : 1.02);
    const wh = d ? deckH - 0.98 : deckH - (o.decks > 1 ? 1.24 : 1.42);
    for (const s of [-1, 1]) {
      const n = Math.round(o.L / 1.35);
      for (let i = 0; i < n; i++) {
        const z = -h + 0.45 + ((o.L - 0.9) * (i + 0.5)) / n;
        k.box(GLASS, s * (o.W / 2 + 0.004), y, z, 0.03, wh, (o.L - 0.9) / n - 0.1);
        k.box(
          body('#ffe2b0', 0.5, 0, 1.15, 0),
          s * (o.W / 2 + 0.012),
          y + wh * 0.7,
          z,
          0.02,
          wh * 0.16,
          (o.L - 0.9) / n - 0.24,
        );
      }
    }
    k.box(GLASS, 0, y - 0.05, h + 0.005 - (d ? 0.06 : 0), o.W - 0.3, wh + 0.1, 0.06);
    k.box(GLASS, 0, y, -h - 0.005, o.W - 0.6, wh, 0.05);
    k.box(body(o.band, 0.4), 0, low + deckH * d + (d ? 0.32 : 0.6), 0, o.W + 0.03, 0.16, o.L - 0.24);
  }
  k.box(body('#12110f', 0.5), 0, o.H - 0.42, h - 0.02, o.W * 0.7, 0.32, 0.1);
  k.box(body(o.sign, 0.4, 0, 3.4, 4), 0, o.H - 0.35, h + 0.035, o.W * 0.56, 0.17, 0.02);
  for (const s of [-1, 1]) {
    k.box(HEAD, s * (o.W / 2 - 0.34), low + 0.22, end(o.W / 2 - 0.34) - 0.02, 0.3, 0.2, 0.1);
    k.box(TAIL, s * (o.W / 2 - 0.24), low + 0.3, -end(o.W / 2 - 0.24) + 0.02, 0.18, 0.34, 0.1);
    if (!o.rails) k.box(TRIM, s * (o.W / 2 + 0.2), o.H * 0.55, h - 0.1, 0.16, 0.34, 0.08);
  }
  k.box(body('#f1efe2', 0.4, 0, 0.25), 0, low + 0.08, h + 0.012, 0.52, 0.12, 0.02);
  k.box(body('#f0c419', 0.4, 0, 0.35), 0, low + 0.12, -h - 0.012, 0.52, 0.13, 0.02);
  k.box(TRIM, 0, low - 0.14, 0, o.W - 0.3, 0.2, o.L - 0.5);
  if (o.rails) {
    // trolley pole and bogie
    beam(k, TRIM, [0, o.H, 0.4], [0, o.H + 1.5, -2.6], 0.06);
    k.box(TRIM, 0, 0.12, 0, 1.5, 0.4, 3.4);
    for (const s of [-1, 1]) k.box(paint, 0, low + 0.1, s * (h + 0.25), o.W - 0.5, 0.9, 0.5);
  }
  const wheels = o.axle.flatMap((z) =>
    [-1, 1].map((s): Wheel => ({
      x: s * (o.rails ? 0.53 : o.W / 2 - 0.18),
      y: o.wheel,
      z,
      r: o.wheel,
      w: o.rails ? 0.1 : 0.26,
    })),
  );
  return { geometry: finish(k), wheels };
}

function scooter(): { geometry: BufferGeometry; wheels: Wheel[] } {
  const k = new Kit(0);
  const paint = body('#1f8f72', 0.28, 0.1);
  k.add(
    paint,
    hull(
      [
        [-0.72, 0.42],
        [-0.2, 0.3],
        [0.32, 0.3],
        [0.46, 0.5],
        [0.62, 0.98],
        [0.52, 1],
        [0.34, 0.5],
        [0.24, 0.38],
        [-0.12, 0.38],
        [-0.26, 0.74],
        [-0.78, 0.8],
      ],
      0.34,
      0.06,
      0.1,
      0.4,
      0.05,
    ),
  );
  k.box(TRIM, 0, 0.76, -0.42, 0.3, 0.1, 0.66);
  beam(k, TRIM, [0, 0.28, 0.72], [0, 1.06, 0.5], 0.07);
  beam(k, TRIM, [-0.34, 1.08, 0.44], [0.34, 1.08, 0.44], 0.05);
  k.box(paint, 0, 0.56, 0.76, 0.16, 0.05, 0.46);
  k.add(HEAD, new SphereGeometry(0.09, 10, 8), at(0, 0.92, 0.62));
  k.box(TAIL, 0, 0.7, -0.8, 0.18, 0.08, 0.05);
  k.box(body('#e0a326', 0.5), 0, 0.9, -0.86, 0.5, 0.46, 0.48);
  k.box(body('#f4ecd9', 0.5), 0, 1.04, -0.86, 0.515, 0.16, 0.495);
  for (const s of [-1, 1])
    k.add(CHROME, new SphereGeometry(0.07, 8, 6), new Matrix4().makeScale(1, 1, 0.3).setPosition(s * 0.36, 1.26, 0.46));
  return {
    geometry: finish(k),
    wheels: [
      { x: 0, y: 0.27, z: 0.74, r: 0.27, w: 0.11 },
      { x: 0, y: 0.27, z: -0.62, r: 0.27, w: 0.12 },
    ],
  };
}

const SEDAN: CarSpec = {
  L: 4.62,
  W: 1.74,
  hood: 0.86,
  belt: 0.95,
  roof: 1.46,
  screen: [1.02, 0.36],
  rear: [-0.92, -1.5],
  axle: [1.36, -1.34],
  wheel: 0.31,
  paint: '#6d7478',
};

/** The upright, square-shouldered saloon that nearly every Hong Kong taxi has been since the nineties. */
const CAB: CarSpec = {
  L: 4.69,
  W: 1.7,
  hood: 0.93,
  belt: 0.99,
  roof: 1.53,
  screen: [0.98, 0.46],
  rear: [-1.02, -1.4],
  axle: [1.38, -1.32],
  wheel: 0.32,
  paint: '#b81a12',
  top: '#c4c8c6',
  nose: 0.1,
  bumper: '#23282a',
};

const box = (L: number, W: number, H: number): Pick<Model, 'half' | 'centre'> => ({
  half: [W / 2, (H - 0.45) / 2, L / 2],
  centre: (H - 0.45) / 2 + 0.45,
});

const floats = (s: string) => new Float32Array(Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0).buffer);
/** Unpacks geometry written by scripts/bake-car.ts: position, then normal + colour + surface per vertex. */
function baked(b: { p: string; a: string; i: string }): BufferGeometry {
  const g = new BufferGeometry();
  const packed = new InterleavedBuffer(floats(b.a), 10);
  g.setAttribute('position', new BufferAttribute(floats(b.p), 3));
  const split = (size: number, first: number) => {
    const out = new Float32Array(packed.count * size);
    for (let i = 0; i < packed.count; i++)
      for (let k = 0; k < size; k++) out[i * size + k] = packed.array[i * 10 + first + k];
    return new BufferAttribute(out, size);
  };
  g.setAttribute('normal', split(3, 0));
  g.setAttribute('color', split(3, 3));
  g.setAttribute('aux', split(4, 6));
  g.setIndex(new BufferAttribute(new Uint32Array(Uint8Array.from(atob(b.i), (c) => c.codePointAt(0) ?? 0).buffer), 1));
  return g;
}

/** Every model, plus a lighter copy of each body for when it is far from the camera. */
export function buildFleet(lite: boolean): Record<Kind, Model & { far: BufferGeometry }> {
  const models = design();
  const light = (m: Model) => {
    const tris = (m.geometry.index?.count ?? 0) / 3;
    return {
      ...m,
      geometry: lite && tris > 9000 ? simplify(m.geometry, 9000 / tris, 0.01) : m.geometry,
      far: tris > 1500 ? simplify(m.geometry, 1500 / tris, 0.05) : m.geometry,
    };
  };
  return {
    taxi: light(models.taxi),
    sedan: light(models.sedan),
    coupe: light(models.coupe),
    patrol: light(models.patrol),
    van: light(models.van),
    minibus: light(models.minibus),
    bus: light(models.bus),
    tram: light(models.tram),
    scooter: light(models.scooter),
  };
}
function design(): Record<Kind, Model> {
  const saloon = { half: [0.87, 0.5, 2.3] as V3, centre: 0.78, seat: [-0.36, 0.02, 0.05] as V3, mass: 1350, grip: 2.1 };
  return {
    taxi: {
      ...car(CAB, (k) => {
        k.box(body('#fff6c8', 0.4, 0, 2.6, 4), 0, 1.54, -0.18, 0.62, 0.15, 0.17);
        for (const s of [-1, 1])
          k.add(
            body('#f2f0e6', 0.4),
            new CylinderGeometry(0.17, 0.17, 0.02, 18),
            new Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * 0.872, 0.68, 0.16),
          );
      }),
      ...saloon,
      name: 'Red Taxi',
      zh: '市區的士',
      power: 7600,
      top: 36,
    },
    sedan: {
      ...car({ ...SEDAN, paint: '#8d979c' }, () => undefined),
      ...saloon,
      name: 'Mid-Levels Saloon',
      zh: '私家車',
      power: 7900,
      top: 38,
    },
    coupe: {
      geometry: baked(carAsset.car),
      wheels: [-1.31, 1.49].flatMap((z) => [-1, 1].map((x): Wheel => ({ x: x * 0.98, y: 0.38, z, r: 0.38, w: 0.27 }))),
      half: [1.02, 0.44, 2.2],
      centre: 0.72,
      seat: [-0.36, -0.12, -0.1],
      mass: 1250,
      name: 'Harbour GT',
      zh: '海港 GT',
      power: 13_500,
      top: 56,
      grip: 2.7,
    },
    patrol: {
      ...car({ ...SEDAN, paint: '#b9bfc0' }, (k) => {
        for (const s of [-1, 1]) {
          k.box(body('#1b4fb3', 0.35), s * 0.874, 0.58, -0.02, 0.012, 0.13, 3.7);
          k.box(body('#d23a22', 0.35), s * 0.874, 0.72, -0.02, 0.012, 0.05, 3.7);
        }
        k.box(TRIM, 0, 1.47, -0.2, 1.06, 0.06, 0.24);
        k.box(body('#ff2418', 0.3, 0, 1, 2), -0.3, 1.53, -0.2, 0.42, 0.11, 0.2);
        k.box(body('#2a6bff', 0.3, 0, 1, 3), 0.3, 1.53, -0.2, 0.42, 0.11, 0.2);
      }),
      ...saloon,
      name: 'Patrol Car',
      zh: '巡邏車',
      power: 9800,
      top: 44,
      grip: 2.4,
    },
    van: {
      ...coach({
        L: 4.9,
        W: 1.9,
        H: 2.15,
        paint: '#b4b2aa',
        band: '#c9c6bc',
        axle: [1.55, -1.5],
        wheel: 0.33,
        decks: 1,
        sign: '#16130f',
      }),
      ...box(4.9, 1.9, 2.15),
      seat: [-0.42, 0.34, 1.05],
      mass: 1900,
      name: 'Unmarked Van',
      zh: '白色 van 仔',
      power: 9800,
      top: 34,
      grip: 1.9,
    },
    minibus: {
      ...coach({
        L: 6.6,
        W: 2.05,
        H: 2.65,
        paint: '#d9d2b4',
        roof: '#1d8a4e',
        band: '#1d8a4e',
        axle: [2.05, -1.95],
        wheel: 0.36,
        decks: 1,
        sign: '#ff3a1c',
      }),
      ...box(6.6, 2.05, 2.65),
      seat: [-0.5, 0.5, 2],
      mass: 2600,
      name: 'Green Minibus',
      zh: '綠 van',
      power: 15_500,
      top: 40,
      grip: 2.1,
    },
    bus: {
      ...coach({
        L: 10.8,
        W: 2.5,
        H: 4.3,
        paint: '#c8451f',
        band: '#f0b429',
        axle: [3.5, -3.1],
        wheel: 0.48,
        decks: 2,
        sign: '#ffb12e',
      }),
      ...box(10.8, 2.5, 4.3),
      seat: [-0.6, 0.4, 4.3],
      mass: 6800,
      name: 'Double-decker',
      zh: '雙層巴士',
      power: 30_000,
      top: 27,
      grip: 1.9,
    },
    tram: {
      ...coach({
        L: 8.2,
        W: 1.98,
        H: 4.15,
        paint: '#17604a',
        band: '#e9d9a6',
        axle: [1.1, -1.1],
        wheel: 0.38,
        decks: 2,
        rails: true,
        sign: '#fff0c4',
      }),
      ...box(8.2, 1.98, 4.15),
      seat: [-0.3, 0.5, 3.2],
      mass: 7200,
      name: 'Ding Ding',
      zh: '電車',
      power: 20_000,
      top: 13,
      grip: 1.6,
    },
    scooter: {
      ...scooter(),
      half: [0.3, 0.34, 0.95],
      centre: 0.62,
      seat: [0, 0.12, -0.36],
      mass: 260,
      name: 'Wing Fat Scooter',
      zh: '外賣綿羊仔',
      power: 2600,
      top: 33,
      grip: 2.4,
    },
  };
}

/** The hero car's alloy, normalised to unit radius and width; every vehicle shares it. */
export function wheelGeometry(): BufferGeometry {
  const g = baked(carAsset.wheel);
  g.computeBoundingBox();
  const size = (g.boundingBox ?? new Box3()).getSize(new Vector3());
  return g.scale(1 / size.x, 2 / size.y, 2 / size.z);
}
