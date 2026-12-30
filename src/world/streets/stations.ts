/** The station lift entrances and the open-sided shelter at the waterfront. */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { signUV } from '../buildings/signs';
import { railing, ramp, solid } from '../colliders';

const terracotta: Style = { mat: 'concrete', c: hex('#d58660') };
const grey: Style = { mat: 'concrete', c: hex('#949e9e') };
const trim: Style = { mat: 'prop', c: hex('#343f47'), a: [0.4, 0.6, 0, 0] };
const glazing: Style = { mat: 'glass', c: hex('#98c9cf'), a: [0.42, 0, 0.1, 0] };
const light: Style = { mat: 'neon', c: hex('#ecffff'), a: [0, 0, 3, 0] };

/** Where each station's name is among the plates of the sign atlas. */
const HKU = 0;
const SAI_YING_PUN = 8;
const HARBOURFRONT = 9;
/** A glass canopy on lit beams, with the name of the station along its outer edge. It faces south. */
function canopy(k: GeometryBuilder, plate: number, width: number, depth: number) {
  k.box(glazing, 0, 0, depth / 2, width, 0.1, depth);
  solid(k, 0, 0, depth / 2, width, 0.1, depth);
  for (let i = -3; i <= 3; i++) {
    const x = (i * (width - 0.2)) / 6;
    k.box(trim, x, -0.16, depth / 2, 0.16, 0.3, depth);
    k.box(light, x, -0.21, depth * 0.7, 0.12, 0.05, 0.38);
  }
  k.box(trim, 0, -0.15, depth, width, 0.3, 0.14);
  k.box(trim, 0, -0.8, depth, 4.4, 0.8, 0.18);
  k.quad(
    { mat: 'sign', a: [0, 0, 2.1, 0] },
    [-2.1, -0.79, depth + 0.11],
    [2.1, -0.79, depth + 0.11],
    [2.1, 0.1, depth + 0.11],
    [-2.1, 0.1, depth + 0.11],
    signUV('p', plate),
  );
}

function doors(k: GeometryBuilder) {
  for (const x of [-3, 0, 3]) {
    k.box(trim, x, 0, 0, 2.6, 3.2, 0.2);
    for (const side of [-1, 1]) k.box(grey, x + side * 0.57, 0, 0.14, 1.08, 2.55, 0.12);
    k.box(light, x, 2.85, 0.11, 0.5, 0.07, 0.05);
  }
}

// HKU A1 opens toward Pok Fu Lam Road. A2 faces the engineering
// approach, above it on the campus side. HF81 crosses on the diagonal.
export const HKU_EXITS = {
  A1: { x: -59, y: 46.68, z: -42.39 },
  A2: { x: -59, y: 56.05, z: -33.28 },
};
function liftTower(k: GeometryBuilder) {
  k.at(-59, 46.68, -38.74, 0, () => {
    k.box(grey, 0, -5, 0, 10.18, 8.92, 4.68);
    k.box(terracotta, 0, 3.92, 0, 10.18, 4.4, 4.68);
    solid(k, 0, -5, 0, 10.18, 13.32, 4.68);
    for (const s of [-1, 1]) {
      for (let i = -3; i <= 3; i++) k.box(trim, i * 1.631, 3.92, s * 2.344, 0.044, 4.4, 0.047);
      for (let i = 1; i < 8; i++) k.box(trim, 0, 3.92 + i * 0.55, s * 2.344, 10.18, 0.027, 0.029);
      k.box(trim, s * 5.05, 3.92, 0, 0.12, 4.46, 2.58);
    }
    k.at(0, 0, -2.35, Math.PI, () => {
      doors(k);
      k.at(0, 3.84, 0, 0, () => canopy(k, HKU, 10.26, 2.6));
      k.box(grey, 0, -1, 0.81, 10.16, 1, 1.66);
      solid(k, 0, -1, 0.81, 10.16, 1, 1.66);
      for (let s = 1; s <= 2; s++) {
        k.box(grey, -2.4, -1 - s * 0.16, 1.63 + (s - 0.5) * 0.26, 5.36, 1, 0.26);
        solid(k, -2.4, -1 - s * 0.16, 1.63 + (s - 0.5) * 0.26, 5.36, 1, 0.26);
      }
    });
    for (const [y, h, w, d, style] of [
      [8.32, 1.05, 10.9, 5.6, terracotta],
      [9.37, 4, 10.58, 5.42, glazing],
      [13.37, 0.59, 11.1, 5.8, grey],
      [13.96, 2.6, 8.96, 4.3, grey],
    ] as const) {
      k.box(style, 0, y, 0, w, h, d);
      solid(k, 0, y, 0, w, h, d);
    }
    k.box(trim, 0, 9.37, 0, 9.1, 3.98, 4.44);
    k.at(0, 9.37, 2.71, 0, () => doors(k));
    k.at(0, 13.06, 2.71, 0, () => canopy(k, HKU, 8.83, 1.59));
  });
}

/** HF81 turns at the upper landing. Stairs reach the opposite footway,
 * leaving the cross-campus walk on the south side of the road. */
function footbridge(k: GeometryBuilder) {
  const deck = 56.05;
  const span = Math.hypot(28, 30);
  k.at(-79, deck, -44.3, Math.atan2(28, 30), () => {
    k.box(terracotta, 0, -1.05, 0, 3.81, 0.95, span);
    k.box(grey, 0, -0.1, 0, 3.86, 0.1, span);
    solid(k, 0, -1.05, 0, 3.81, 1.05, span);
    k.box(glazing, 0, 3.7, 0, 4.1, 0.14, span);
    solid(k, 0, 3.7, 0, 4.1, 0.14, span);
    for (const x of [-1.81, 1.81]) {
      const end = span / 2 - 2.24;
      k.box(grey, x, 0, 0, 0.17, 0.92, 2 * end);
      k.box(trim, x, 1.05, 0, 0.12, 0.11, 2 * end);
      k.box(trim, x, 3.59, 0, 0.16, 0.19, span);
      railing(k.world(x, 0, -end), k.world(x, 0, end), 0.4);
      for (let i = -4; i <= 4; i++) k.box(trim, x, 0.92, i * 4.42, 0.14, 2.8, 0.14);
    }
  });
  // Landings and the stair on the school side.
  for (const [x, z, w, d] of [
    [-62.95, -31, 14, 10],
    [-93.16, -59.3, 4.71, 3.37],
  ]) {
    k.at(x, deck, z, 0, () => {
      k.box(terracotta, 0, -1.04, 0, w, 1.016, d);
      solid(k, 0, -1.04, 0, w, 1.04, d);
      k.box(glazing, 0, 3.58, 0, w, 0.11, d);
      solid(k, 0, 3.58, 0, w, 0.11, d);
      if (x === -62.95) {
        const rail = (x0: number, z0: number, x1: number, z1: number) => {
          const cx = (x0 + x1) / 2;
          const cz = (z0 + z1) / 2;
          const lenX = Math.max(0.17, Math.abs(x1 - x0));
          const lenZ = Math.max(0.17, Math.abs(z1 - z0));
          k.box(grey, cx, 0, cz, lenX, 0.92, lenZ);
          k.box(trim, cx, 1.05, cz, lenX === 0.17 ? 0.12 : lenX, 0.11, lenZ === 0.17 ? 0.12 : lenZ);
          k.box(trim, x0, 0.92, z0, 0.14, 2.66, 0.14);
          k.box(trim, x1, 0.92, z1, 0.14, 2.66, 0.14);
          railing(k.world(x0, 0, z0), k.world(x1, 0, z1), 0.4);
        };
        rail(6.91, -4.9, 6.91, 4.9);
        rail(-6.91, -0.2, -6.91, 4.9);
        rail(-3.6, -4.91, -1.5, -4.91);
      }
    });
  }
  const run = 15.5,
    steps = 52;
  k.at(-95.5, deck, -59.3, 0, () => {
    ramp(...k.world(0, 0, 0), ...k.world(-run, -9.06, 0), 1.455);
    for (let i = 0; i < steps; i++) {
      const h = (9.06 * (i + 0.5)) / steps;
      k.box(grey, (-run * (i + 0.5)) / steps, -h - 0.7, 0, run / steps, 0.7, 2.91);
    }
    for (const s of [-1, 1]) {
      const z = s * 1.45;
      k.sheet(trim, [0, 1.08, z], [-run, -7.98, z], [-run, -7.9, z], [0, 1.16, z]);
      railing(k.world(0, 0, z), k.world(-run, -9.06, z));
      for (let i = 0; i <= 10; i++) k.box(trim, (-run * i) / 10, (-9.06 * i) / 10 - 0.24, z, 0.08, 1.31, 0.08);
    }
    k.box(grey, 2.12, -12, 0, 1.04, 11, 1.06);
    solid(k, 2.12, -12, 0, 1.04, 11, 1.06);
  });
}

function saiYingPun(k: GeometryBuilder) {
  k.at(404, 8.46, -243, 0.36, () => {
    k.box(grey, 0, -2.5, 0, 13, 6.5, 9);
    k.box(terracotta, 0, 4, 0, 13, 2.4, 9);
    k.box(trim, 0, 6.4, 0, 13.15, 0.22, 9.15);
    solid(k, 0, -2.5, 0, 13, 9.12, 9);
    k.at(0, 0, 4.5, 0, () => doors(k));
    k.at(0, 4, 4.5, 0, () => canopy(k, SAI_YING_PUN, 10, 3.1));
    for (let i = 0; i < 5; i++) {
      const [z, h] = [4.7 + i * 0.4, 1.5 - 0.185 * i];
      k.box(grey, 0, -1.5, z, 10, h, 0.4);
      solid(k, 0, -1.5, z, 10, h, 0.4);
    }
  });
}
/** Bonham Road exit C, on the downhill pavement. Based on MTR's
 * street map and OSM node 7617293457. The lift bank faces the hill. */
function bonhamExit(k: GeometryBuilder) {
  k.at(334, 38.16, -80.9, 0.095, () => {
    k.box(grey, 0, -3.2, 0, 11.4, 9.4, 8);
    solid(k, 0, -3.2, 0, 11.4, 9.4, 8);
    k.box(glazing, 0, 4.08, 0, 11.65, 2.04, 8.12);
    k.box(trim, 0, 6.2, 0, 11.8, 0.25, 8.35);
    solid(k, 0, 6.2, 0, 11.8, 0.25, 8.35);
    k.at(0, 0, 4, 0, () => doors(k));
    k.at(0, 4, 4, 0, () => canopy(k, SAI_YING_PUN, 10.8, 2.5));
    k.box(grey, 0, -1.6, 4.8, 10.8, 1.6, 1.65);
    solid(k, 0, -1.6, 4.8, 10.8, 1.6, 1.65);
  });
}
/** There is no railway at the pier, but you can travel from there too. */
function harbourfront(k: GeometryBuilder) {
  k.at(12, 3.24, -328, 0, () => {
    for (const x of [-3, 3]) {
      k.box(trim, x, 0, 0, 0.18, 3.5, 0.18);
      solid(k, x, 0, 0, 0.18, 3.5, 0.18);
    }
    k.at(0, 3.5, 0, 0, () => canopy(k, HARBOURFRONT, 6.5, 2.6));
  });
}

export function buildStations(k: GeometryBuilder) {
  liftTower(k);
  footbridge(k);
  saiYingPun(k);
  bonhamExit(k);
  harbourfront(k);
}
