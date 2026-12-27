/**
 * The saloon that nearly every Hong Kong taxi has been since the nineties, drawn after photographs of urban taxis on
 * Wikimedia Commons (the ones with the plates VV 9455 and KX 3816). Its body and its cabin are each one
 * skin over a row of cross-sections. The maker's badge, the fleets and the advertisers are left out.
 */
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, SphereGeometry } from 'three/webgpu';

import type { GeometryBuilder, Style, V3 } from '../../core/geometry/geometry-builder';
import { clamp, lerp } from '../../logic/math';
import { cabin, type Cabin, cut, lid, LINING } from './cabin';
import { beam, body, CHROME, DRIVER_SEAT, GLASS, HEAD, PANE, PLATE_F, PLATE_R, sweep, TAIL, TRIM } from './coachwork';

/** Metres. The wheels and the hitbox go by these. */
export const TAXI = { L: 4.69, W: 1.7, axle: [1.38, -1.32], wheel: 0.32 } as const satisfies Record<string, unknown>;
const RED = body('#b3121a', 0.24, 0.12);
const SILVER = body('#bfc4c5', 0.3, 0.35);
const BUMPER = body('#1d2123', 0.5);
const LAMP = body('#c4cccf', 0.08, 0.7);
const SEAT = body('#05080a', 0.3);
const TINT = body('#1c5247', 0.1, 0.1);
/** The rear indicators are off. */
const AMBER = body('#c96f14', 0.2, 0.1);

const H = TAXI.L / 2;
const NOSE = 0.1;
const LOW = 0.24;
const BELT = 0.95;
const end = sweep(H, TAXI.W, NOSE);
/** A line through points, given from the front to the rear. */
const curve = (points: readonly (readonly [z: number, y: number])[]) => (z: number) => {
  const next = points.findIndex(([at]) => at <= z);
  const i = next < 0 ? points.length - 1 : Math.max(1, next);
  const [[a, from], [b, to]] = [points[i - 1], points[i]];
  return lerp(from, to, clamp((z - a) / (b - a)));
};

/** One skin: how high it starts and ends along the car, how far out its sides are at a height, and how it closes. */
interface Skin {
  stations: readonly number[];
  bottom: (z: number) => number;
  top: (z: number) => number;
  side: (y: number, z: number) => number;
  /** Radius of the edge between the side and the top, and how far the middle of the top rises above that edge. */
  round: number;
  crown: number;
}
const RUNGS = [0, 0.3, 0.55, 0.8, 1];
/** Half a cross-section, from the sill to the centre line. */
function section(s: Skin, z: number): [x: number, y: number][] {
  const [low, top] = [s.bottom(z), s.top(z)];
  const r = Math.min(s.round, (top - low) * 0.6);
  const edge = s.side(top - r, z);
  const inner = edge - r * 1.4;
  return [
    ...RUNGS.map((t): [number, number] => [s.side(lerp(low, top - r, t), z), lerp(low, top - r, t)]),
    ...[0.38, 0.75].map((t): [number, number] => [
      inner + r * 1.4 * Math.cos((t * Math.PI) / 2),
      top - r + r * Math.sin((t * Math.PI) / 2),
    ]),
    [inner, top],
    [inner * 0.5, top + s.crown * 0.75],
    [0, top + s.crown],
  ];
}
/** How far the sweep of the front and the rear moves a point of the body back. */
const swept = (x: number, z: number) => {
  const reach = Math.abs(z) / H;
  return z - Math.sign(z) * NOSE * ((2 * x) / TAXI.W) ** 2 * Math.max(0, reach - 0.55) * 2.2;
};
function skin(k: GeometryBuilder, style: Style, s: Skin, gone?: Parameters<typeof cut>[1]) {
  const position: number[] = [];
  const index: number[] = [];
  const grid = (rows: V3[][]) => {
    const from = position.length / 3;
    const across = rows[0].length;
    for (const [x, y, z] of rows.flat()) position.push(x, y, swept(x, z));
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < across; j++) {
        const a = from + i * across + j;
        index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
      }
  };
  const ring = (z: number) => {
    const half = section(s, z);
    return [
      ...half,
      ...half
        .slice(0, -1)
        .toReversed()
        .map(([x, y]): [number, number] => [-x, y]),
    ].map(([x, y]): V3 => [x, y, z]);
  };
  grid(s.stations.map(ring));
  const cap = (z: number, face: number) => {
    grid(section(s, z).map(([x, y]) => [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t): V3 => [-t * face * x, y, z])));
  };
  cap(s.stations[0], 1);
  cap(s.stations[s.stations.length - 1], -1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  k.add(style, gone ? cut(toCreasedNormals(g, 0.6), gone) : toCreasedNormals(g, 0.6));
}

const ARCH = TAXI.wheel + 0.075;
const along = (from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => lerp(from, to, i / steps));
const flank = (y: number, z = 0) => {
  const last = clamp((Math.abs(z) - (H - 0.3)) / 0.3);
  return TAXI.W / 2 - 0.045 * ((y - 0.62) / 0.38) ** 2 - 0.05 * last * last;
};
const LOWER: Skin = {
  stations: [
    ...along(H, H - 0.15, 3),
    ...along(H - 0.3, -H + 0.3, 24),
    ...along(-H + 0.15, -H, 3),
    ...TAXI.axle.flatMap((z) => Array.from({ length: 15 }, (_, i) => z + Math.cos((i / 14) * Math.PI) * ARCH)),
  ].toSorted((a, b) => b - a),
  bottom: (z) => {
    const away = Math.min(...TAXI.axle.map((axle) => Math.abs(z - axle)));
    return away < ARCH ? Math.max(LOW, TAXI.wheel + Math.sqrt(ARCH * ARCH - away * away)) : LOW;
  },
  top: curve([
    [H, 0.775],
    [H - 0.05, 0.815],
    [H - 0.2, 0.84],
    [1, 0.95],
    [-1.4, 0.955],
    [-H + 0.15, 0.925],
    [-H + 0.05, 0.9],
    [-H, 0.86],
  ]),
  side: flank,
  round: 0.055,
  crown: 0.02,
};
const pillar = (y: number) => 0.775 - (y - BELT) * 0.27;
const UPPER: Skin = {
  stations: [1.03, 0.82, 0.6, 0.4, 0.34, 0.26, 0.1, -0.3, -0.7, -0.88, -0.98, -1.05, -1.2, -1.42],
  bottom: () => BELT - 0.03,
  top: curve([
    [1.03, BELT],
    [0.4, 1.445],
    [0.26, 1.483],
    [0.1, 1.498],
    [-0.3, 1.505],
    [-0.7, 1.495],
    [-0.88, 1.476],
    [-0.98, 1.435],
    [-1.42, BELT],
  ]),
  side: pillar,
  round: 0.06,
  crown: 0.025,
};

/** A plate bent along the front (+1) or the rear (-1), standing `out` from it. */
function bent(
  k: GeometryBuilder,
  s: Style,
  face: number,
  [x, y]: readonly [number, number],
  [w, h]: readonly [number, number],
  out: number,
  thick = 0.06,
) {
  const g = new BoxGeometry(w, h, thick, Math.max(1, Math.round(w / 0.14)));
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, p.getX(i) + x, p.getY(i) + y, p.getZ(i) + face * (end(p.getX(i) + x) + out - thick / 2));
  k.add(s, g);
}
type Corner = readonly [z: number, y: number];
type Window = readonly [Corner, Corner, Corner, Corner];
/** The same flat window on both sides of the cabin. Seen from the left: front low, rear low, rear high, front high. */
function pane(k: GeometryBuilder, s: Style, corners: Window, out: number) {
  for (const side of [1, -1]) {
    const [a, b, c, d] = corners.map(([z, y]): V3 => [side * (pillar(y) + out), y, z]);
    if (side > 0) k.quad(s, a, b, c, d);
    else k.quad(s, b, a, d, c);
  }
}
type Span = readonly [from: number, to: number];
/** Something flat on the windscreen (+1) or the rear window (-1): a share of the way up, and across from -1 to 1. */
function screen(k: GeometryBuilder, s: Style, face: number, [from, to]: Span, [left, right]: Span, out: number) {
  const [base, head] = face > 0 ? [1.03, 0.4] : [-1.42, -0.98];
  const point = (t: number, across: number): V3 => {
    const z = lerp(base, head, t);
    const y = UPPER.top(z);
    const inner = pillar(y - UPPER.round) - UPPER.round * 1.4;
    return [across * inner, y + UPPER.crown * (1 - across * across) + out, z + face * out];
  };
  for (let i = 0; i < 4; i++) {
    const [a, b] = [i, i + 1].map((n) => lerp(left, right, n / 4) * face);
    k.quad(s, point(from, a), point(from, b), point(to, b), point(to, a));
  }
}

function glazing(k: GeometryBuilder) {
  for (const face of [1, -1]) {
    screen(k, TRIM, face, [0.05, 0.99], [-1.03, 1.03], 0.004);
    screen(k, GLASS, face, [0.09, 0.95], [-0.97, 0.97], 0.01);
    // the seats, as far as they show through the glass
    for (const x of [-0.5, 0.5]) {
      screen(k, SEAT, face, [0.12, 0.5], [x - 0.26, x + 0.26], 0.014);
      screen(k, SEAT, face, [0.55, 0.74], [x - 0.13, x + 0.13], 0.014);
    }
  }
  screen(k, TINT, 1, [0.85, 0.95], [-0.97, 0.97], 0.014);
  const [low, high] = [0.975, 1.4];
  // the two doors with their chrome frames, and the fixed corner of the rear one
  pane(
    k,
    CHROME,
    [
      [0.93, low - 0.016],
      [-0.22, low - 0.016],
      [-0.22, high + 0.016],
      [0.405, high + 0.016],
    ],
    0.004,
  );
  pane(
    k,
    GLASS,
    [
      [0.88, low],
      [-0.195, low],
      [-0.195, high],
      [0.4, high],
    ],
    0.01,
  );
  pane(
    k,
    CHROME,
    [
      [-0.28, low - 0.016],
      [-1.17, low - 0.016],
      [-0.93, high + 0.016],
      [-0.28, high + 0.016],
    ],
    0.004,
  );
  pane(
    k,
    GLASS,
    [
      [-0.305, low],
      [-0.8, low],
      [-0.8, high],
      [-0.305, high],
    ],
    0.01,
  );
  pane(
    k,
    GLASS,
    [
      [-0.825, low],
      [-1.13, low],
      [-0.92, high],
      [-0.825, high],
    ],
    0.01,
  );
  pane(
    k,
    SEAT,
    [
      [0.12, low],
      [-0.12, low],
      [-0.14, 1.18],
      [0.02, 1.18],
    ],
    0.014,
  );
  pane(
    k,
    SEAT,
    [
      [0, 1.2],
      [-0.11, 1.2],
      [-0.12, 1.32],
      [-0.03, 1.32],
    ],
    0.014,
  );
  pane(
    k,
    SEAT,
    [
      [-0.6, low],
      [-0.79, low],
      [-0.79, 1.19],
      [-0.7, 1.19],
    ],
    0.014,
  );
}

const [SILL, HEADER] = [0.975, 1.4];
/** The front door's window, the rear door's, and the fixed corner of the rear one. */
const WINDOWS: readonly Window[] = [
  [
    [0.88, SILL],
    [-0.195, SILL],
    [-0.195, HEADER],
    [0.4, HEADER],
  ],
  [
    [-0.305, SILL],
    [-0.8, SILL],
    [-0.8, HEADER],
    [-0.305, HEADER],
  ],
  [
    [-0.825, SILL],
    [-1.13, SILL],
    [-0.92, HEADER],
    [-0.825, HEADER],
  ],
];
/** What is left of the sides of the cabin around the windows: three pillars and a post, the sill and the edge of the roof. */
const FRAME: readonly Window[] = [
  [
    [1.05, 0.92],
    [0.87, 0.92],
    [0.38, 1.45],
    [0.44, 1.45],
  ],
  [
    [-0.19, 0.92],
    [-0.31, 0.92],
    [-0.31, 1.45],
    [-0.19, 1.45],
  ],
  [
    [-0.798, 0.92],
    [-0.827, 0.92],
    [-0.827, 1.45],
    [-0.798, 1.45],
  ],
  [
    [-1.12, 0.92],
    [-1.44, 0.92],
    [-0.97, 1.45],
    [-0.9, 1.45],
  ],
  [
    [1.03, 0.92],
    [-1.42, 0.92],
    [-1.4, SILL + 0.005],
    [0.97, SILL + 0.005],
  ],
  [
    [0.45, HEADER - 0.005],
    [-0.95, HEADER - 0.005],
    [-0.98, 1.45],
    [0.4, 1.45],
  ],
];
const TUB: Cabin = {
  wide: 0.72,
  floor: 0.29,
  sill: 0.975,
  front: 0.96,
  rear: -0.9,
  dash: 0.9,
  shelf: -1.32,
  seat: DRIVER_SEAT,
};
/** The cabin with windows to look through, instead of a closed shell with windows on it. */
function greenhouse(k: GeometryBuilder, glass: GeometryBuilder) {
  skin(k, SILVER, UPPER, (_, y) => y < 1.42);
  k.quad(LINING, [-0.66, 1.43, -1], [0.66, 1.43, -1], [0.66, 1.43, 0.42], [-0.66, 1.43, 0.42]);
  for (const [a, b, c, d] of FRAME) {
    pane(k, SILVER, [a, b, c, d], 0.002);
    // and their other side, seen across the cabin
    pane(k, LINING, [b, a, d, c], -0.025);
  }
  for (const corners of WINDOWS) {
    pane(glass, PANE, corners, 0.004);
    for (const side of [-1, 1])
      for (const [i, [z, y]] of corners.entries()) {
        const [to, up] = corners[(i + 1) % 4];
        beam(k, CHROME, [side * (pillar(y) + 0.004), y, z], [side * (pillar(up) + 0.004), up, to], 0.016);
      }
  }
  for (const face of [1, -1]) {
    const [base, head] = face > 0 ? [1.03, 0.4] : [-1.42, -0.98];
    screen(glass, PANE, face, [0.03, 0.97], [-1.03, 1.03], 0.006);
    for (const edge of [
      [0, 0.07],
      [0.93, 1],
    ] as const)
      screen(k, TRIM, face, edge, [-1.03, 1.03], 0.008);
    for (const side of [-1, 1]) beam(k, SILVER, [side * 0.755, 0.94, base], [side * 0.625, 1.45, head], 0.075);
  }
  screen(glass, { ...TINT, mat: 'glass', a: [0.75, 0, 0, 0] }, 1, [0.83, 0.94], [-1, 1], 0.01);
  cabin(k, TUB);
}

/** Bumpers, lamps and grille. The front lamps stand on the bumper, and the rear ones on the corners of the boot. */
function ends(k: GeometryBuilder) {
  for (const face of [1, -1]) {
    // the bumper goes round the corner as far as the wheel arch
    bent(k, BUMPER, face, [0, 0.53], [TAXI.W + 0.02, 0.19], 0.055, 0.1);
    for (const side of [-1, 1]) {
      const reach = face > 0 ? H - TAXI.axle[0] - ARCH : H + TAXI.axle[1] - ARCH;
      k.box(BUMPER, side * 0.83, 0.435, face * (H - reach / 2 - 0.03), 0.075, 0.19, reach - 0.06);
    }
  }
  bent(k, CHROME, 1, [0, 0.71], [0.78, 0.17], 0.012);
  bent(k, TRIM, 1, [0, 0.71], [0.735, 0.13], 0.02);
  for (let i = 0; i < 5; i++) bent(k, CHROME, 1, [0, 0.66 + i * 0.025], [0.72, 0.007], 0.028, 0.02);
  bent(k, TRIM, 1, [0, 0.35], [0.8, 0.06], 0.004);
  bent(k, CHROME, -1, [0, 0.835], [0.62, 0.03], 0.02);
  bent(k, TRIM, -1, [0, 0.725], [0.56, 0.17], 0.002);
  for (const side of [-1, 1]) {
    bent(k, CHROME, 1, [side * 0.57, 0.71], [0.35, 0.17], 0.01);
    bent(k, LAMP, 1, [side * 0.57, 0.71], [0.325, 0.145], 0.018);
    bent(k, HEAD, 1, [side * 0.55, 0.71], [0.15, 0.1], 0.024);
    bent(k, LAMP, 1, [side * 0.785, 0.71], [0.09, 0.145], 0.012);
    k.box(LAMP, side * 0.806, 0.638, H - 0.17, 0.05, 0.145, 0.17);
    bent(k, LAMP, 1, [side * 0.64, 0.345], [0.16, 0.06], 0.006);
    for (const [style, y, h] of [
      [TAIL, 0.7, 0.12],
      [LAMP, 0.785, 0.045],
      [AMBER, 0.845, 0.07],
    ] as const) {
      bent(k, style, -1, [side * 0.71, y], [0.2, h], 0.012);
      k.box(style, side * 0.803, y - h / 2, -H + 0.12, 0.05, h, 0.13);
    }
    // a flap behind each wheel
    for (const z of TAXI.axle) k.box(TRIM, side * 0.72, 0.17, z - ARCH - 0.01, 0.2, 0.22, 0.015);
  }
  k.box(PLATE_F, 0, 0.36, H + 0.062, 0.52, 0.13, 0.02);
  k.box(PLATE_R, 0, 0.66, -H - 0.018, 0.52, 0.13, 0.02);
}

/** Mouldings, door gaps, handles and mirrors. */
function sides(k: GeometryBuilder) {
  const [front, rear] = TAXI.axle;
  for (const side of [-1, 1]) {
    k.box(TRIM, side * (TAXI.W / 2 + 0.004), 0.535, (front + rear) / 2, 0.026, 0.06, front - rear - ARCH * 2);
    k.box(TRIM, side * 0.79, 0.2, (front + rear) / 2, 0.06, 0.06, front - rear - ARCH * 2);
    for (const [z, low] of [
      [0.97, 0.26],
      [-0.25, 0.26],
      [-1.13, 0.72],
    ])
      for (let i = 0; i < 4; i++) {
        const [a, b] = [i, i + 1].map((n) => lerp(low, 0.9, n / 4));
        beam(k, TRIM, [side * (flank(a) - 0.001), a, z], [side * (flank(b) - 0.001), b, z], 0.009);
      }
    for (const z of [-0.115, -0.92]) {
      k.box(TRIM, side * 0.843, 0.8, z, 0.012, 0.055, 0.16);
      k.box(CHROME, side * 0.852, 0.815, z, 0.018, 0.026, 0.125);
    }
    const mirror = new SphereGeometry(1, 12, 8).scale(0.105, 0.07, 0.055);
    k.add(TRIM, mirror.translate(side * 0.92, 1.035, 0.8));
    beam(k, TRIM, [side * 0.77, 0.98, 0.82], [side * 0.88, 1, 0.81], 0.04);
  }
  // the wipers rest at the foot of the windscreen
  for (const x of [-0.52, 0.12]) beam(k, TRIM, [x, 1.0, 1.0], [x + 0.46, 1.045, 0.945], 0.016);
}

/** The box on the roof. It is narrower at the top, and lit from inside. */
function roofSign(k: GeometryBuilder) {
  const [y, top] = [1.545, 1.675];
  const LIT = body('#fff3cf', 0.4, 0, 1.2, 4);
  k.box(TRIM, 0, 1.51, 0, 0.6, 0.035, 0.2);
  const at = (x: number, high: boolean, z: number): V3 => [
    x * (high ? 0.245 : 0.29),
    high ? top : y,
    z * (high ? 0.05 : 0.085),
  ];
  for (const [ax, az, bx, bz] of [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ])
    k.quad(LIT, at(ax, false, az), at(bx, false, bz), at(bx, true, bz), at(ax, true, az));
  k.quad(LIT, at(-1, true, 1), at(1, true, 1), at(1, true, -1), at(-1, true, -1));
}

/** With `glass`, the windows go there and the cabin has an inside. Without, they are painted on. */
export function taxi(k: GeometryBuilder, glass: GeometryBuilder | null) {
  skin(k, RED, LOWER, glass ? lid(TUB) : undefined);
  // the underside, and the insides of the wheel arches
  k.box(TRIM, 0, LOW - 0.02, 0, 1.3, 0.06, TAXI.L - 0.5);
  for (const z of TAXI.axle) k.box(TRIM, 0, LOW, z, 1.3, 0.48, ARCH * 2 + 0.1);
  if (glass) greenhouse(k, glass);
  else {
    skin(k, SILVER, UPPER);
    glazing(k);
  }
  ends(k);
  sides(k);
  roofSign(k);
}
