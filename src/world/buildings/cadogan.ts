/** The three towers of The Merton, Manhattan Heights, and Cadogan.
 * Separate the estate crowns and external lift cores from the window
 * grid, which follows each individual Lands Department height record. */
import { type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { bench } from '../landscape/belcher-bay-park';
import { groundY } from '../layout';
import { paint } from './arch';
import { metal } from './facade';
import type { Site } from './kennedy-sites';
import { nameBoard } from './name-board';
import { mass } from './western-civic';

const sea = paint('#44848a', 0.28, 0.31),
  glass = paint('#2f5366', 0.26, 0.45),
  ivory = paint('#deded2'),
  steel = metal('#88999b');
const light = paint('#ffe4b4', 0.45, 0, 1.5);
export function cadoganElevation(
  k: GeometryBuilder,
  site: Site,
  w: number,
  d: number,
  h: number,
  pitch: number,
  trim: Style,
) {
  const name = site[0];
  if (name.startsWith('泓都')) {
    for (const s of [-1, 1]) {
      // Paired returns with a recessed, sea-green centre and curved-looking
      // staggered corner bays. Tower 3 has a much deeper footprint.
      k.at(0, 0, (s * d) / 2, s === 1 ? 0 : Math.PI, () => {
        mass(k, sea, 0, 0, 0.13, w * 0.17, h, 0.41);
        for (let f = 0; f < h / pitch - 0.5; f++) {
          k.box(glass, 0, f * pitch + 0.39, 0.35, w * 0.127, pitch * 0.64, 0.07);
          k.box(ivory, 0, f * pitch + 0.23, 0.37, w * 0.183, 0.16, 0.11);
        }
        for (const t of [-1, 1]) {
          mass(k, ivory, t * w * 0.34, 0, 0.29, 0.46, h + 1.65, 0.79);
          mass(k, trim, t * w * 0.36, h + 1.63, -0.64, w * 0.228, 1.12, 2.14);
        }
      });
      mass(k, sea, s * (w / 2 + 0.01), 0, 0, 0.41, h + 2.4, d * 0.36);
    }
  } else if (name === '高逸華軒') {
    for (const s of [-1, 1]) {
      k.at(0, 0, (s * d) / 2, s === 1 ? 0 : Math.PI, () => {
        for (const x of [-w * 0.42, 0, w * 0.42]) {
          mass(k, trim, x, 0, 0.4, w * 0.115, h + 1.9, 0.89);
          mass(k, glass, x, 0, 0.84, w * 0.093, h, 0.14);
          for (let f = 0; f < h / pitch - 0.5; f++) k.box(steel, x, f * pitch + 0.2, 0.92, w * 0.096, 0.18, 0.09);
        }
      });
      mass(k, ivory, s * w * 0.38, h, 0, 0.72, 5.41, d * 0.93);
    }
    mass(k, trim, 0, h + 4.85, 0, w * 0.81, 0.74, d * 0.86);
  } else if (name === '加多近山') {
    // The narrow glass blade faces Cadogan Street, with the balconies on
    // the returns and a projecting frame across the roof garden.
    for (const s of [-1, 1]) {
      mass(k, ivory, -w / 2, 0, s * d * 0.35, 1.08, h + 4.1, 0.54);
      mass(k, trim, 0, h + 3.68, s * d * 0.35, w + 1.14, 0.63, 0.57);
      mass(k, steel, w / 2, 0, s * d * 0.35, 0.64, h + 4.1, 0.54);
    }
    mass(k, trim, -w / 2, h + 3.68, 0, 1.08, 0.63, d * 0.75);
    for (let f = 0; f < h / pitch - 0.5; f++) {
      k.box(glass, -w / 2 - 0.21, f * pitch, 0, 0.12, 0.92, d * 0.58);
      k.box(steel, -w / 2 - 0.31, f * pitch + 0.91, 0, 0.09, 0.09, d * 0.58);
    }
  }
}

export function cadoganGarden(k: GeometryBuilder) {
  // Town Planning Board site photographs (July 2017). Leave the two
  // pedestrian gates open between the former works site and the terminus.
  const rail = metal('#287267'),
    sand = paint('#c8b482');
  function at(u: number, v: number, ry: number, build: () => void) {
    const [x, , z] = k.world(u, 0, v);
    k.at(u, groundY(x, z), v, ry, build);
  }
  at(-126.2, 17.4, 0, () => {
    mass(k, sand, 0, -1, 0, 12.3, 1.26, 28.7);
    for (const s of [-1, 1]) {
      for (const dx of [-4.55, 4.55]) k.at(dx, 0.26, s * 10.1, dx < 0 ? Math.PI / 2 : -Math.PI / 2, () => bench(k));
      k.at(0, 0.26, 14.21 * s, 0, () => fence(12.18));
      for (const z of [-8.33, 8.33]) k.at(s * 6.03, 0.26, z, Math.PI / 2, () => fence(11.83));
    }
    k.at(6.09, 0.26, -5.48, Math.PI / 2, () => {
      mass(k, rail, 0, 0, 0.15, 4.63, 1.26, 0.13);
      nameBoard(k, '加多近街臨時花園', 0, 0.23, 0.28, 4.41, 0.89);
    });
    for (const z of [-12.8, 12.8]) {
      mass(k, steel, 0, 0.26, z, 0.12, 4.63, 0.12);
      k.box(light, 0, 4.88, z, 0.52, 0.17, 0.52);
    }
  });
  // Street plates on the rail above the tram terminus and the Davis Street turn.
  for (const [u, v, label] of [
    [-119, 12, '加多近街'],
    [-52, 12.89, '爹核士街'],
  ] as const)
    at(u, v, Math.PI, () => {
      mass(k, rail, 0, -0.17, 0, 0.08, 3.03, 0.08);
      nameBoard(k, label, 0, 2.55, 0.1, 1.9, 0.54);
    });
  function fence(length: number) {
    for (let x = -length / 2; x <= length / 2; x += 0.21) k.box(rail, x, 0, 0, 0.048, 1.24, 0.05);
    for (const y of [0.09, 0.61, 1.19]) mass(k, rail, 0, y, 0, length, 0.06, 0.08);
  }
}
