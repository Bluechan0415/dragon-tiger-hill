/** Pearl Court, 13 Belcher's Street. LandsD rings 3153716191T20050430 (A) and
 * 3155716171T20050430 (B) have the same stepped plan. Dimensions below are in
 * the Praya frame, with the depth shortened to leave room for both pavements. */
import { type GeometryBuilder, hex, type Style } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { paint } from './arch';
import type { Footprint } from './city';
import { fac, metal, roofHut } from './facade';
import { nameBoard } from './name-board';

const tile = paint('#e0e1db');
const bands = paint('#b9c4c0');
const inset = paint('#8b9998');
const vent = metal('#566061');
const white = metal('#e7e6db');
const height = 63.8;
const step = height / 23;

const recess = 1.36;

// In the Praya shop frame, +x runs west and -z leads inland. Leave the
// fifth of the six Holland Street bays open right through to the doors.
export function pearlPodium(k: GeometryBuilder, stone: Style, w: number, d: number, h: number) {
  const bay = (d - 0.5) / 6;
  const edge = w / 2;
  const block = (x: number, z: number, width: number, depth: number, bottom = -1.6) => {
    k.box(stone, x, bottom, z, width, h - bottom, depth, 'b');
    solid(k, x, bottom, z, width, h - bottom, depth);
  };
  block(-recess / 2, 0, w - recess, d);
  block(edge - recess / 2, (-d / 2 - 2 * bay) / 2, recess, d / 2 - 2 * bay);
  block(edge - recess / 2, (d / 2 - bay) / 2, recess, d / 2 + bay);
  block(edge - recess / 2, -1.5 * bay, recess, bay, 3.48);
}

/** The recessed Block B lobby on Holland Street, between Alvy's and Twelve Flavors. */
export function blockBEntrance(k: GeometryBuilder, w: number) {
  const jamb = paint('#416360', 0.43);
  const gold = metal('#cea362', 0.38, 0.44);
  const dark = metal('#29383c');
  const pane = paint('#28444b', 0.15, 0.28, 0.15);
  const warm = paint('#fff0c7', 0.48, 0, 1.35);
  const lit = paint('#d6bb8d', 0.36, 0.13, 0.44);
  const granite = paint('#c8bba4');
  const sill = w / 2 - 0.31;
  const door = -recess + 0.065;
  // Brushed metal threshold at the same grade as the two adjoining shops.
  k.box(granite, 0, -1, door / 2, w, 1.025, -door + 0.4, 'b');
  solid(k, 0, -1, door / 2, w, 1.025, -door + 0.4);
  k.box(dark, 0, 0.025, -0.68, 2.25, 0.016, 0.83);
  for (const side of [-1, 1]) {
    k.box(jamb, side * sill, -0.17, -0.45, 0.57, 3.28, 1.83);
    solid(k, side * sill, -0.17, -0.45, 0.57, 3.28, 1.83);
    for (const y of [0.12, 0.66, 1.2, 1.74, 2.28, 2.82]) k.box(dark, side * sill, y, 0.47, 0.57, 0.018, 0.021);
    k.box(gold, side * (sill - 0.22), 0.08, 0.486, 0.04, 2.97, 0.04);
    k.box(warm, side * (sill - 0.289), 2.44, -0.34, 0.035, 0.34, 0.16);
    // Two framed glass door leaves and matching fixed sidelights.
    k.box(pane, side * 0.49, 0.045, door, 0.98, 2.56, 0.085);
    k.box(lit, side * 1.36, 0.16, door, 0.74, 2.41, 0.085);
    for (const x of [0.028, 0.96, 1.71]) k.box(dark, side * x, 0, door + 0.055, 0.065, 2.92, 0.085);
    for (const y of [0.08, 0.77, 2.46])
      k.box(gold, side * 0.87, y, door + 0.082, 1.74, y === 0.08 ? 0.16 : 0.048, 0.036);
    k.box(gold, side * 0.146, 0.84, door + 0.19, 0.044, 0.84, 0.05);
    for (const y of [0.92, 1.6]) k.box(gold, side * 0.146, y, door + 0.105, 0.042, 0.046, 0.15);
    for (let i = 0; i < 7; i++) k.box(granite, side * 1.36, 0.3 + i * 0.3, door + 0.064, 0.69, 0.044, 0.038);
    k.box(lit, side * 0.49, 2.17, door + 0.049, 0.71, 0.085, 0.012);
  }
  solid(k, 0, 0, door, 3.51, 3.04, 0.12);
  k.box(lit, 0, 2.55, door, 3.43, 0.45, 0.08);
  k.box(dark, 0, 2.51, door + 0.056, 3.48, 0.074, 0.12);
  // Door phone and a lit reader on the right jamb.
  k.box(dark, sill, 1.06, 0.514, 0.25, 0.55, 0.075);
  k.box(white, sill, 1.12, 0.57, 0.18, 0.34, 0.042);
  k.box(paint('#93f7a0', 0.5, 0, 1.3), sill, 1.5, 0.568, 0.1, 0.04, 0.04);
  for (let i = 0; i < 4; i++) k.box(vent, sill, 1.15 + i * 0.053, 0.596, 0.12, 0.023, 0.016);
  k.box(jamb, 0, 3.01, 0.31, w - 0.04, 1.37, 0.54);
  solid(k, 0, 3.01, 0.31, w - 0.04, 1.37, 0.54);
  k.box(granite, 0, 2.96, -0.36, w - 0.08, 0.13, 1.97);
  solid(k, 0, 2.96, -0.36, w - 0.08, 0.13, 1.97);
  k.box(warm, 0, 2.91, -0.18, 2.72, 0.065, 0.14);
  for (const y of [3.09, 4.23]) k.box(gold, 0, y, 0.61, w - 0.14, 0.05, 0.055);
  nameBoard(k, '珍珠閣 B座', 0, 3.23, 0.59, w - 0.53, 0.92);
}

function stack(k: GeometryBuilder, seed: number) {
  const windows = (size: number) => fac(hex('#d9dcd6'), seed, 0.58, 0, size, step, size * 0.76, 1.64);
  // The body and each pair of wings stop short of the other pair. The
  // recesses between the flats stay open to the podium all the way down.
  const wing = (x: number, z: number, w: number, d: number, style: Style) => {
    k.box(style, x, 0, z, w, height, d, 'tb');
    solid(k, x, 0, z, w, height, d);
    k.box(tile, x, height, z, w, 0.28, d, 'b');
    solid(k, x, height, z, w, 0.28, d);
  };
  wing(0, 0, 7.18, 7.44, windows(1.83));
  for (const side of [-1, 1]) {
    wing(3.94 * side, 0, 0.7, 1.14, inset);
    wing(0, 3.99 * side, 1.54, 0.54, inset);
    for (const end of [-1, 1]) {
      wing(5.04 * side, 1.665 * end, 2.9, 2.19, windows(2.19));
      wing(1.455 * side, 4.76 * end, 1.37, 2.08, windows(1.37));
      wing(2.865 * side, 4.265 * end, 1.45, 1.09, windows(1.45));
      // Pipes follow the full height of the light wells, in the shade behind the window bays.
      k.box(vent, 4.38 * side, 0, 0.46 * end, 0.12, height, 0.12);
      k.box(inset, 0.67 * side, 0, 4.31 * end, 0.12, height, 0.12);
      k.box(tile, 6.49 * side, 0, 2.68 * end, 0.12, height, 0.16);
      k.box(tile, 2.11 * side, 0, 5.77 * end, 0.14, height, 0.16);
      // The paired stacks of broad windows overlook Holland Street and Sai Hong Lane.
      k.at(6.49 * side, 0, 1.665 * end, (side * Math.PI) / 2, () => {
        for (let j = 0; j < 23; j++) {
          const y = j * step;
          k.box(bands, 0, y + 0.17, 0.062, 2.17, 0.19, 0.19, 'nb');
          k.box(white, 0, y + 0.49, 0.024, 0.045, 1.58, 0.06, 'nb');
          if ((j + end * side) % 4 === 0) continue;
          const dx = side * end * 0.5;
          k.box(white, dx, y + 0.04, 0.24, 0.82, 0.47, 0.44, 'n');
          k.box(vent, dx, y + 0.11, 0.47, 0.68, 0.32, 0.035, 'n');
        }
      });
      for (let j = 0; j < 23; j++) {
        const y = j * step;
        k.box(bands, 1.455 * side, y + 0.13, 5.87 * end, 1.38, 0.2, 0.18);
        if (j % 3 === 0) continue;
        k.box(white, 2.92 * side, y + 0.05, 5.01 * end, 0.72, 0.43, 0.41);
        k.box(vent, 2.92 * side, y + 0.1, 5.22 * end, 0.61, 0.31, 0.05);
      }
    }
  }
  k.box(roofHut, 0, height + 0.28, 0, 4.64, 2.56, 4.36);
  solid(k, 0, height + 0.28, 0, 4.64, 2.56, 4.36);
  k.box(bands, 0, height + 2.84, 0, 4.94, 0.24, 4.66);
  solid(k, 0, height + 2.84, 0, 4.94, 0.24, 4.66);
  for (const s of [-1, 1]) {
    k.box(inset, 2.33 * s, height + 0.88, 0, 0.08, 1.2, 2.84);
    for (let j = 0; j < 6; j++) k.box(white, 2.4 * s, height + 0.9 + j * 0.2, 0, 0.1, 0.052, 2.8);
  }
}

export function pearlCourt(k: GeometryBuilder, plots: Footprint[], ry: number, a: string, b: string) {
  // A looks onto Praya. B stands behind it, across the open court on the shop roof.
  for (const [surveyId, z, seed] of [
    [a, 20.96, 0.365],
    [b, 36.43, 0.736],
  ] as const) {
    k.at(16.48, 5.1, z, 0, () => {
      const [x, , pz] = k.world(0, 0, 0);
      plots.push({ surveyId, x, z: pz, ry, w: 12.98, d: 11.6, h: 68.9 });
      stack(k, seed);
    });
  }
  // Glazed rear of the shops and the louvred services along the pedestrian lane.
  k.at(16.775, 0, 43.59, 0, () => {
    k.box(bands, 0, 4.2, 0.32, 14.35, 0.75, 0.87);
    solid(k, 0, 4.2, 0.32, 14.35, 0.75, 0.87);
    for (const side of [-1, 1]) {
      k.box(paint('#304b59'), side * 3.39, 0.45, 0.03, 6.53, 3.72, 0.12);
      solid(k, side * 3.39, 0.45, 0.03, 6.53, 3.72, 0.12);
      for (let i = 0; i < 6; i++) k.box(white, side * (0.27 + 1.24 * i), 0.5, 0.12, 0.075, 3.67, 0.09);
      k.box(white, side * 3.39, 3.41, 0.12, 6.5, 0.095, 0.09);
    }
  });
  for (const z of [18, 24, 34, 40]) {
    k.box(inset, 23.98, 1.24, z, 0.13, 2.4, 3.7);
    for (let j = 0; j < 10; j++) k.box(vent, 24.07, 1.36 + j * 0.23, z, 0.1, 0.094, 3.62);
  }
}
