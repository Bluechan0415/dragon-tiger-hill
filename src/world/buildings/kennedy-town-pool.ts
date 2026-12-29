/**
 * Kennedy Town Swimming Pool (堅尼地城游泳池): Farrells' completed Phase 2
 * sweeping gunmetal standing-seam zinc whale-back shell floating over a dark
 * horizontal-louvre base and elevated outdoor 50 m pool deck.
 * Matched against Google Street View (Feb 2024) on Shing Sai Road,
 * Praya Kennedy Town and Sai Cheung Street North.
 */
import { CylinderGeometry, Matrix4 } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { lerp } from '../../core/rng';
import { roundPost, solid, triQuad } from '../colliders';
import type { Footprint } from './city';
import { metal } from './facade';

const POOL_X = -381;
const POOL_Y = 4.4;
const POOL_Z = -165;
const POOL_RY = 0.82;
const POOL_LEN = 58;
const POOL_X0 = -25;
const SEGS = 24;
const BELLY_Y = 5.0;
const BASE_Y = -1.2;
const PLINTH_Y = 0.7;
const DECK_Y = 7.6;
const BASIN_Y = 7.25;
const WATER_Y = 7.56;
const INSET = 1.8;

const zincShell = metal('#6b747b', 0.46, 0.52);
const zincRib = metal('#525b62', 0.5, 0.55);
const zincSoffit = metal('#454d53', 0.55, 0.45);
const louvreBase = metal('#2d3338', 0.65, 0.35);
const louvreSlat = metal('#464e55', 0.55, 0.45);
const darkPlinth: Style = { mat: 'concrete', c: hex('#686c6e') };
const lightConcrete: Style = { mat: 'concrete', c: hex('#cfd3ce') };
const utilityDoor = metal('#94a2ab', 0.6, 0.2);
const windowFrame = metal('#c2cbd0', 0.35, 0.6);
const glassCurtain: Style = { mat: 'glass', c: hex('#8ec2cf'), a: [0.52, 0, 0.16, 0] };
const coreWall = metal('#1f323a', 0.85, 0.1);
const etfePanel = metal('#dce7eb', 0.35, 0.15);
const etfeRib = metal('#eef2f3', 0.5, 0.1);
const poolTile = metal('#1b9ec4', 0.55, 0.1);
const poolStripe = metal('#eef6f8', 0.7, 0);
const poolWater: Style = { mat: 'glass', c: hex('#3ec4dc'), a: [0.6, 0, 0.14, 0] };
const noseColumn = metal('#5e767d', 0.5, 0.25);
const lobbyColumn: Style = { mat: 'concrete', c: hex('#deded8') };
const planterGreen = metal('#2d4a39', 0.85, 0);
const shrubGreen = metal('#3d6a42', 0.9, 0);
const mastWhite = metal('#e2e6e8', 0.45, 0.3);
const warmGlow: Style = { mat: 'neon', c: hex('#ffe6b8'), a: [0, 0, 1.25, 0] };

const lxAt = (u: number) => POOL_X0 + POOL_LEN * u;
const zN = (u: number) => -10.4 - 1.0 * Math.sin(u * Math.PI);
const zS = (u: number) => 12.6 * (1 - u) - 1.2 * u + 0.8 * Math.sin(u * Math.PI);
const zMidAt = (u: number) => (zN(u) + zS(u)) / 2;

/** True Farrells whale-back crest: low outdoor rim sweeping up to ~23.3 m world over the indoor hall. */
const crestY = (u: number) => {
  if (u < 0.35) return 9.4 + 1.2 * (u / 0.35);
  const s = (u - 0.35) / 0.65;
  return 10.6 * (1 - s) + 6.4 * s + 10.2 * Math.sin(Math.pow(s, 0.82) * Math.PI);
};

/** 11-station rounded shell cross-section at slice `u` (NW soffit lip -> crown -> SE soffit lip). */
const sectionAt = (u: number): V3[] => {
  const x = lxAt(u);
  const zn = zN(u);
  const zs = zS(u);
  const zm = (zn + zs) / 2;
  const c = crestY(u);
  const t = Math.min(1, Math.max(0, (u - 0.82) / 0.18));
  const f = lerp(7.4, Math.min(c - 0.35, 6.0), t);
  const belly = lerp(BELLY_Y, 5.15, t);
  return [
    [x, BELLY_Y, zn + INSET], // 0: NW soffit inner lip
    [x, belly, zn - 0.35], // 1: NW curved belly
    [x, f, zn - 0.75], // 2: NW lower zinc fascia
    [x, lerp(f, c, 0.52), zn - 0.25], // 3: NW mid shell
    [x, lerp(f, c, 0.88), lerp(zn, zm, 0.28)], // 4: NW upper shoulder
    [x, c, zm], // 5: Vaulted crown
    [x, lerp(f, c, 0.88), lerp(zs, zm, 0.28)], // 6: SE upper shoulder
    [x, lerp(f, c, 0.52), zs + 0.25], // 7: SE mid shell
    [x, f, zs + 0.75], // 8: SE lower zinc fascia
    [x, belly, zs + 0.35], // 9: SE curved belly
    [x, BELLY_Y, zs - INSET], // 10: SE soffit inner lip
  ];
};

const lerpV3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const shiftZ = (p: V3, dz: number): V3 => [p[0], p[1], p[2] + dz];
const shiftY = (p: V3, dy: number): V3 => [p[0], p[1] + dy, p[2]];

/** Whether a world point lies inside the reserved Kennedy Town Swimming Pool plaza. */
export function inPoolSite(x: number, z: number) {
  const cos = Math.cos(POOL_RY);
  const sin = Math.sin(POOL_RY);
  const dx = x - POOL_X;
  const dz = z - POOL_Z;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  if (lx < -28 || lx > 36) return false;
  const u = Math.max(0, Math.min(1, (lx - POOL_X0) / POOL_LEN));
  return lz >= zN(u) - 3.5 && lz <= zS(u) + 3.5;
}

const emitQuad = (k: GeometryBuilder, st: Style, a: V3, b: V3, c: V3, d: V3, collide = true) => {
  k.quad(st, a, b, c, d);
  if (collide) triQuad(k.world(...a), k.world(...b), k.world(...c), k.world(...d));
};

const emitDoubleQuad = (k: GeometryBuilder, st: Style, a: V3, b: V3, c: V3, d: V3, collide = true) => {
  emitQuad(k, st, a, b, c, d, collide);
  emitQuad(k, st, d, c, b, a, false);
};

const addCylinderCol = (k: GeometryBuilder, st: Style, x: number, z: number, y0: number, y1: number, r: number) => {
  const h = y1 - y0;
  if (h <= 0.1) return;
  k.add(st, new CylinderGeometry(r, r * 1.04, h, 12), new Matrix4().makeTranslation(x, y0 + h / 2, z));
  roundPost(k, x, y0, z, r * 1.04, h);
};

/** Horizontal dark metal louvre slats proud of a tapered base wall between two points. */
const addLouvreSlats = (
  k: GeometryBuilder,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  outDir: number,
) => {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const nx = (outDir * -dz) / len;
  const nz = (outDir * dx) / len;
  for (let y = y0 + 0.25; y < y1 - 0.12; y += 0.45) {
    const a: V3 = [x0 + nx * 0.06, y, z0 + nz * 0.06];
    const b: V3 = [x1 + nx * 0.06, y, z1 + nz * 0.06];
    const c: V3 = [x1 + nx * 0.06, y + 0.14, z1 + nz * 0.06];
    const d: V3 = [x0 + nx * 0.06, y + 0.14, z0 + nz * 0.06];
    k.sheet(louvreSlat, a, b, c, d);
  }
};

/** Slender white floodlight mast rising beside the elevated outdoor pool deck. */
const addFloodlight = (k: GeometryBuilder, x: number, y: number, z: number) => {
  addCylinderCol(k, mastWhite, x, z, y, y + 4.5, 0.1);
  k.box(mastWhite, x, y + 4.5, z, 0.9, 0.32, 0.32);
  k.box(warmGlow, x, y + 4.46, z, 0.72, 0.1, 0.26);
};

const isWindowSlice = (i: number) => i >= 10 && i <= 19;
const isEtfeSlice = (i: number) => i >= 11 && i <= 18;
const isApertureSlice = (i: number) => i >= 1 && i <= 8;

const emitBaseWalls = (k: GeometryBuilder) => {
  for (let i = 1; i <= 20; i++) {
    const u0 = i / SEGS;
    const u1 = (i + 1) / SEGS;
    const x0 = lxAt(u0);
    const x1 = lxAt(u1);
    const zn0 = zN(u0) + INSET;
    const zn1 = zN(u1) + INSET;
    const zs0 = zS(u0) - INSET;
    const zs1 = zS(u1) - INSET;

    // Ground-level concrete plinth (NW, SE, SW, NE)
    emitQuad(k, darkPlinth, [x1, BASE_Y, zn1], [x0, BASE_Y, zn0], [x0, PLINTH_Y, zn0], [x1, PLINTH_Y, zn1]);
    emitQuad(k, darkPlinth, [x0, BASE_Y, zs0], [x1, BASE_Y, zs1], [x1, PLINTH_Y, zs1], [x0, PLINTH_Y, zs0]);

    // NW Shing Sai Road dark horizontal-louvre base wall with two recessed concrete service alcoves
    const isAlcove = i === 7 || i === 8 || i === 16;
    if (isAlcove) {
      emitQuad(
        k,
        lightConcrete,
        [x1, PLINTH_Y, zn1 + 0.18],
        [x0, PLINTH_Y, zn0 + 0.18],
        [x0, 3.3, zn0 + 0.18],
        [x1, 3.3, zn1 + 0.18],
      );
      emitQuad(k, louvreBase, [x1, 3.3, zn1], [x0, 3.3, zn0], [x0, BELLY_Y, zn0], [x1, BELLY_Y, zn1]);
      addLouvreSlats(k, x0, zn0, x1, zn1, 3.3, BELLY_Y, -1);
      // Recessed pale blue-grey utility doors inside the alcove
      const d0 = lerp(0.15, 0.85, i === 8 ? 0.0 : 0.05);
      const d1 = lerp(0.15, 0.85, i === 7 ? 1.0 : 0.95);
      emitQuad(
        k,
        utilityDoor,
        [lerp(x0, x1, d1), PLINTH_Y, lerp(zn0, zn1, d1) + 0.14],
        [lerp(x0, x1, d0), PLINTH_Y, lerp(zn0, zn1, d0) + 0.14],
        [lerp(x0, x1, d0), 2.8, lerp(zn0, zn1, d0) + 0.14],
        [lerp(x0, x1, d1), 2.8, lerp(zn0, zn1, d1) + 0.14],
        false,
      );
      if (i === 7)
        emitQuad(
          k,
          lightConcrete,
          [x0, PLINTH_Y, zn0],
          [x0, PLINTH_Y, zn0 + 0.18],
          [x0, 3.3, zn0 + 0.18],
          [x0, 3.3, zn0],
          false,
        );
      if (i === 8 || i === 16)
        emitQuad(
          k,
          lightConcrete,
          [x1, PLINTH_Y, zn1 + 0.18],
          [x1, PLINTH_Y, zn1],
          [x1, 3.3, zn1],
          [x1, 3.3, zn1 + 0.18],
          false,
        );
      if (i === 16)
        emitQuad(
          k,
          lightConcrete,
          [x0, PLINTH_Y, zn0],
          [x0, PLINTH_Y, zn0 + 0.18],
          [x0, 3.3, zn0 + 0.18],
          [x0, 3.3, zn0],
          false,
        );
    } else {
      emitQuad(k, louvreBase, [x1, PLINTH_Y, zn1], [x0, PLINTH_Y, zn0], [x0, BELLY_Y, zn0], [x1, BELLY_Y, zn1]);
      addLouvreSlats(k, x0, zn0, x1, zn1, PLINTH_Y, BELLY_Y, -1);
    }

    // SE Praya Kennedy Town: SW glass entrance lobby (i = 1..7), then dark louvre service wall (i = 8..20)
    if (i <= 7) {
      const podY = 1.2;
      emitQuad(
        k,
        darkPlinth,
        [x0, BASE_Y, zs0 + 1.4],
        [x1, BASE_Y, zs1 + 1.4],
        [x1, podY, zs1 + 1.4],
        [x0, podY, zs0 + 1.4],
      );
      emitQuad(k, lightConcrete, [x0, podY, zs0 + 1.4], [x1, podY, zs1 + 1.4], [x1, podY, zs1], [x0, podY, zs0]);
      // Recessed backing wall + curtain glass lobby
      emitQuad(
        k,
        coreWall,
        [x0, podY, zs0 - 0.3],
        [x1, podY, zs1 - 0.3],
        [x1, BELLY_Y, zs1 - 0.3],
        [x0, BELLY_Y, zs0 - 0.3],
      );
      k.quad(
        warmGlow,
        [x0, podY + 0.6, zs0 - 0.2],
        [x1, podY + 0.6, zs1 - 0.2],
        [x1, podY + 1.8, zs1 - 0.2],
        [x0, podY + 1.8, zs0 - 0.2],
      );
      emitDoubleQuad(
        k,
        glassCurtain,
        [x0, podY, zs0 - 0.04],
        [x1, podY, zs1 - 0.04],
        [x1, BELLY_Y, zs1 - 0.04],
        [x0, BELLY_Y, zs0 - 0.04],
        false,
      );
      k.sheet(
        windowFrame,
        [x0, podY, zs0 + 0.02],
        [x0 + 0.12, podY, zs0 + 0.02],
        [x0 + 0.12, BELLY_Y, zs0 + 0.02],
        [x0, BELLY_Y, zs0 + 0.02],
      );
      k.sheet(
        windowFrame,
        [x0, podY + 2.1, zs0 + 0.02],
        [x1, podY + 2.1, zs1 + 0.02],
        [x1, podY + 2.22, zs1 + 0.02],
        [x0, podY + 2.22, zs0 + 0.02],
      );
      // Low green planters along the lobby terrace kerb
      if (i % 2 === 1) {
        const px = (x0 + x1) / 2;
        const pz = (zs0 + zs1) / 2 + 1.85;
        k.box(planterGreen, px, 0, pz, 2.0, 0.55, 0.7);
        k.box(shrubGreen, px, 0.55, pz, 1.85, 0.38, 0.58);
        solid(k, px, 0, pz, 2.0, 0.85, 0.7);
      }
    } else {
      emitQuad(k, louvreBase, [x0, PLINTH_Y, zs0], [x1, PLINTH_Y, zs1], [x1, BELLY_Y, zs1], [x0, BELLY_Y, zs0]);
      addLouvreSlats(k, x0, zs0, x1, zs1, PLINTH_Y, BELLY_Y, 1);
    }

    // Close SW wall (Sai Cheung St N) and NE bulkhead wall (before undercroft colonnade)
    if (i === 1) {
      emitQuad(k, darkPlinth, [x0, BASE_Y, zn0], [x0, BASE_Y, zs0], [x0, PLINTH_Y, zs0], [x0, PLINTH_Y, zn0]);
      emitQuad(k, louvreBase, [x0, PLINTH_Y, zn0], [x0, PLINTH_Y, zs0], [x0, BELLY_Y, zs0], [x0, BELLY_Y, zn0]);
      addLouvreSlats(k, x0, zn0, x0, zs0, PLINTH_Y, BELLY_Y, 1);
    }
    if (i === 20) {
      emitQuad(k, darkPlinth, [x1, BASE_Y, zs1], [x1, BASE_Y, zn1], [x1, PLINTH_Y, zn1], [x1, PLINTH_Y, zs1]);
      emitQuad(k, louvreBase, [x1, PLINTH_Y, zs1], [x1, PLINTH_Y, zn1], [x1, BELLY_Y, zn1], [x1, BELLY_Y, zs1]);
    }
  }

  // Two thick off-white columns supporting the SW entrance canopy
  for (const u of [0.08, 0.22]) {
    addCylinderCol(k, lobbyColumn, lxAt(u), zS(u) - 0.55, 1.2, BELLY_Y + 0.15, 0.42);
  }
  // Two pairs of smooth teal-grey columns supporting the cantilevered NE aerodynamic nose
  for (const u of [0.9, 0.96]) {
    addCylinderCol(k, noseColumn, lxAt(u), zN(u) + 2.0, -0.5, BELLY_Y + 0.15, 0.34);
    addCylinderCol(k, noseColumn, lxAt(u), zS(u) - 2.0, -0.5, BELLY_Y + 0.15, 0.34);
  }
};

/** Emit one curved window panel replacing the solid zinc shell on the indoor hall sides. */
const emitArchedWindow = (k: GeometryBuilder, a: V3, b: V3, c: V3, d: V3, zm: number, m: number, i: number) => {
  const insetToward = (p: V3, dist: number): V3 => [p[0], p[1], p[2] + (zm > p[2] ? dist : -dist)];
  const coreA = insetToward(a, 0.4);
  const coreB = insetToward(b, 0.4);
  const coreC = insetToward(c, 0.4);
  const coreD = insetToward(d, 0.4);
  emitQuad(k, coreWall, coreD, coreC, coreB, coreA);

  const glA = insetToward(a, 0.08);
  const glB = insetToward(b, 0.08);
  const glC = insetToward(c, 0.08);
  const glD = insetToward(d, 0.08);
  emitDoubleQuad(k, glassCurtain, glD, glC, glB, glA, false);

  // Subtle warm interior light ribbon along lower window edge
  if (m === 2 || m === 7) {
    const low0 = m === 2 ? glA : glD;
    const low1 = m === 2 ? glB : glC;
    const hi0 = m === 2 ? lerpV3(glA, glD, 0.25) : lerpV3(glD, glA, 0.25);
    const hi1 = m === 2 ? lerpV3(glB, glC, 0.25) : lerpV3(glC, glB, 0.25);
    const s = m === 2 ? 0.12 : -0.12;
    k.quad(warmGlow, shiftZ(low1, s), shiftZ(low0, s), shiftZ(hi0, s), shiftZ(hi1, s));
  }

  // Pale-silver border trim, vertical mullions along slice boundaries, and mid transom
  const out = m <= 3 ? -0.04 : 0.04;
  k.sheet(windowFrame, shiftZ(a, out), shiftZ(b, out), shiftZ(shiftY(b, 0.14), out), shiftZ(shiftY(a, 0.14), out));
  k.sheet(windowFrame, shiftZ(d, out), shiftZ(c, out), shiftZ(shiftY(c, -0.14), out), shiftZ(shiftY(d, -0.14), out));
  k.sheet(
    windowFrame,
    shiftZ(a, out),
    shiftZ(d, out),
    shiftZ(lerpV3(d, c, 0.06), out),
    shiftZ(lerpV3(a, b, 0.06), out),
  );
  if (i === 19)
    k.sheet(
      windowFrame,
      shiftZ(b, out),
      shiftZ(c, out),
      shiftZ(lerpV3(c, d, 0.06), out),
      shiftZ(lerpV3(b, a, 0.06), out),
    );
  const mid0 = lerpV3(a, d, 0.5);
  const mid1 = lerpV3(b, c, 0.5);
  k.sheet(
    windowFrame,
    shiftZ(mid0, out),
    shiftZ(mid1, out),
    shiftZ(shiftY(mid1, 0.09), out),
    shiftZ(shiftY(mid0, 0.09), out),
  );
};

const emitShellAndRoof = (k: GeometryBuilder, sections: V3[][]) => {
  for (let i = 0; i < SEGS; i++) {
    const s0 = sections[i];
    const s1 = sections[i + 1];
    const u = (i + 0.5) / SEGS;
    const zm = zMidAt(u);
    const inHallWin = isWindowSlice(i);
    const inEtfe = isEtfeSlice(i);
    const inAperture = isApertureSlice(i);

    for (let m = 0; m < 10; m++) {
      // Omit crown panels over the SW elevated outdoor pool sky aperture
      if (inAperture && (m === 4 || m === 5)) continue;
      const a = s0[m];
      const b = s1[m];
      const c = s1[m + 1];
      const d = s0[m + 1];

      // Elongated arched curtain-wall window along both tall sides of the indoor hall
      if (inHallWin && (m === 2 || m === 3 || m === 6 || m === 7)) {
        emitArchedWindow(k, a, b, c, d, zm, m, i);
        continue;
      }

      const st = m === 0 || m === 9 ? zincSoffit : inEtfe && (m === 4 || m === 5) ? etfePanel : zincShell;
      emitQuad(k, st, d, c, b, a);

      // Recessed dark horizontal louvre vent band embedded under the tall window on lower fascia
      if (inHallWin && (m === 1 || m === 8)) {
        const dz = m === 1 ? -0.05 : 0.05;
        for (const f of [0.35, 0.55, 0.75]) {
          const p0 = shiftZ(lerpV3(a, d, f), dz);
          const p1 = shiftZ(lerpV3(b, c, f), dz);
          k.sheet(louvreBase, p0, p1, shiftY(p1, 0.14), shiftY(p0, 0.14));
        }
      }

      // Standing-seam zinc ribs (or crisp white ribs on ETFE skylight) at every slice boundary
      if (i > 0 && m >= 1 && m <= 8) {
        const ribSt = inEtfe && (m === 4 || m === 5) ? etfeRib : zincRib;
        const off: V3 = m === 4 || m === 5 ? [0, 0.04, 0] : [0, 0.02, m < 4 ? -0.04 : 0.04];
        const r0: V3 = [a[0], a[1] + off[1], a[2] + off[2]];
        const r1: V3 = [d[0], d[1] + off[1], d[2] + off[2]];
        const r2: V3 = [d[0] + 0.08, d[1] + off[1], d[2] + off[2]];
        const r3: V3 = [a[0] + 0.08, a[1] + off[1], a[2] + off[2]];
        k.sheet(ribSt, r0, r1, r2, r3);
      }
    }

    // Close inner aperture walls straight down to elevated outdoor pool deck (y = DECK_Y)
    if (inAperture) {
      const nw0 = s0[4];
      const nw1 = s1[4];
      const se0 = s0[6];
      const se1 = s1[6];
      emitQuad(k, zincSoffit, [nw0[0], DECK_Y, nw0[2]], [nw1[0], DECK_Y, nw1[2]], nw1, nw0);
      emitQuad(k, zincSoffit, [se1[0], DECK_Y, se1[2]], [se0[0], DECK_Y, se0[2]], se0, se1);
      // Clear glass safety balustrade along the low outdoor rim crest
      emitDoubleQuad(k, glassCurtain, nw1, nw0, shiftY(nw0, 1.25), shiftY(nw1, 1.25));
      emitDoubleQuad(k, glassCurtain, se0, se1, shiftY(se1, 1.25), shiftY(se0, 1.25));
      k.sheet(windowFrame, shiftY(nw0, 1.25), shiftY(nw1, 1.25), shiftY(nw1, 1.32), shiftY(nw0, 1.32));
      k.sheet(windowFrame, shiftY(se0, 1.25), shiftY(se1, 1.25), shiftY(se1, 1.32), shiftY(se0, 1.32));
    }
    if (i === 1) {
      const nw = s0[4];
      const se = s0[6];
      const cr = s0[5];
      emitQuad(k, zincSoffit, [cr[0], DECK_Y, cr[2]], [nw[0], DECK_Y, nw[2]], nw, cr);
      emitQuad(k, zincSoffit, [se[0], DECK_Y, se[2]], [cr[0], DECK_Y, cr[2]], cr, se);
    }
    if (i === 8) {
      const nw = s1[4];
      const se = s1[6];
      const cr = s1[5];
      emitQuad(k, zincSoffit, [nw[0], DECK_Y, nw[2]], [cr[0], DECK_Y, cr[2]], cr, nw);
      emitQuad(k, zincSoffit, [cr[0], DECK_Y, cr[2]], [se[0], DECK_Y, se[2]], se, cr);
    }
  }

  // Close SW end cap (i = 0) and NE aerodynamic bullnose cap (i = SEGS)
  const capSW = sections[0];
  const capNE = sections[SEGS];
  for (let m = 0; m < 5; m++) {
    emitQuad(k, zincShell, capSW[m], capSW[10 - m], capSW[9 - m], capSW[m + 1]);
    emitQuad(k, zincShell, capNE[m + 1], capNE[9 - m], capNE[10 - m], capNE[m]);
  }
};

const emitOutdoorDeck = (k: GeometryBuilder, sections: V3[][]) => {
  for (let i = 1; i <= 8; i++) {
    const s0 = sections[i];
    const s1 = sections[i + 1];
    const x0 = s0[4][0];
    const x1 = s1[4][0];
    const zn0 = s0[4][2];
    const zn1 = s1[4][2];
    const zs0 = s0[6][2];
    const zs1 = s1[6][2];
    const isPool = i >= 2 && i <= 7;
    if (!isPool) {
      emitQuad(k, lightConcrete, [x0, DECK_Y, zs0], [x1, DECK_Y, zs1], [x1, DECK_Y, zn1], [x0, DECK_Y, zn0]);
      continue;
    }
    const pn0 = lerp(zn0, zs0, 0.16);
    const pn1 = lerp(zn1, zs1, 0.16);
    const ps0 = lerp(zn0, zs0, 0.84);
    const ps1 = lerp(zn1, zs1, 0.84);
    // Sun-deck aprons flanking the pool basin
    emitQuad(k, lightConcrete, [x0, DECK_Y, pn0], [x1, DECK_Y, pn1], [x1, DECK_Y, zn1], [x0, DECK_Y, zn0]);
    emitQuad(k, lightConcrete, [x0, DECK_Y, zs0], [x1, DECK_Y, zs1], [x1, DECK_Y, ps1], [x0, DECK_Y, ps0]);
    // Recessed turquoise pool floor, 4 white lane stripes, and solid translucent water
    emitQuad(k, poolTile, [x0, BASIN_Y, ps0], [x1, BASIN_Y, ps1], [x1, BASIN_Y, pn1], [x0, BASIN_Y, pn0], false);
    for (const f of [0.25, 0.42, 0.58, 0.75]) {
      const l0 = lerp(pn0, ps0, f) - 0.1;
      const r0 = lerp(pn0, ps0, f) + 0.1;
      const l1 = lerp(pn1, ps1, f) - 0.1;
      const r1 = lerp(pn1, ps1, f) + 0.1;
      k.quad(
        poolStripe,
        [x0, BASIN_Y + 0.03, r0],
        [x1, BASIN_Y + 0.03, r1],
        [x1, BASIN_Y + 0.03, l1],
        [x0, BASIN_Y + 0.03, l0],
      );
    }
    emitQuad(k, poolWater, [x0, WATER_Y, ps0], [x1, WATER_Y, ps1], [x1, WATER_Y, pn1], [x0, WATER_Y, pn0]);
    // Inward-facing basin walls
    emitQuad(k, poolTile, [x0, BASIN_Y, pn0], [x1, BASIN_Y, pn1], [x1, DECK_Y, pn1], [x0, DECK_Y, pn0], false);
    emitQuad(k, poolTile, [x1, BASIN_Y, ps1], [x0, BASIN_Y, ps0], [x0, DECK_Y, ps0], [x1, DECK_Y, ps1], false);
    if (i === 2)
      emitQuad(k, poolTile, [x0, BASIN_Y, ps0], [x0, BASIN_Y, pn0], [x0, DECK_Y, pn0], [x0, DECK_Y, ps0], false);
    if (i === 7)
      emitQuad(k, poolTile, [x1, BASIN_Y, pn1], [x1, BASIN_Y, ps1], [x1, DECK_Y, ps1], [x1, DECK_Y, pn1], false);
  }
  // Four white stadium floodlight masts around the outdoor pool rim
  for (const i of [2, 7]) {
    addFloodlight(k, sections[i][4][0], sections[i][4][1], sections[i][4][2]);
    addFloodlight(k, sections[i][6][0], sections[i][6][1], sections[i][6][2]);
  }
};

export function kennedyTownPool(k: GeometryBuilder, plots: Footprint[]) {
  const sections = Array.from({ length: SEGS + 1 }, (_, i) => sectionAt(i / SEGS));
  k.at(POOL_X, POOL_Y, POOL_Z, POOL_RY, () => {
    emitBaseWalls(k);
    emitShellAndRoof(k, sections);
    emitOutdoorDeck(k, sections);

    for (const [idx, u] of [0.22, 0.56, 0.84].entries()) {
      const lx = lxAt(u);
      const w = idx === 0 ? 22 : idx === 1 ? 22 : 14;
      const d = zS(u) - zN(u);
      const lz = zMidAt(u);
      const [wx, , wz] = k.world(lx, 0, lz);
      plots.push({
        x: wx,
        z: wz,
        ry: POOL_RY,
        w,
        d,
        h: idx === 0 ? 11 : idx === 1 ? 19 : 11,
        ...(idx === 1 ? { surveyId: '3157816340T20110614' } : {}),
      });
    }
  });
}
