/** Belcher Bay Park, in the order shown on the district council's site plan.
 * The centre of the lawn stays open, with the trail and palms on its perimeter. */
import { BoxGeometry, CylinderGeometry, Matrix4 } from 'three/webgpu';

import { type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { move, paint } from '../buildings/arch';
import { metal } from '../buildings/facade';
import { nameBoard } from '../buildings/name-board';
import { railing, roundPost, solid, triQuad, triShape } from '../colliders';
import { terrainY } from '../layout';
import { onPraya, PRAYA } from '../praya';

const blue = metal('#196094', 0.48, 0.34);
const cream = paint('#eadcc2');
const green = metal('#459487', 0.62, 0.24);
const wood = paint('#a96b42');
const coral = paint('#ca573b');
const yellow = paint('#ffbe3b');
const lamp = paint('#ffedb9', 0.4, 0, 1.45);
const track: Style = { mat: 'brick' };
const stone: Style = { mat: 'concrete' };
const TAU = 2 * Math.PI;

function level(x: number, z: number) {
  const p = onPraya(x, z - 29);
  return terrainY(p.x, p.z);
}

function block(k: GeometryBuilder, st: Style, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(st, x, y, z, w, h, d);
  solid(k, x, y, z, w, h, d);
}

function post(k: GeometryBuilder, st: Style, x: number, y: number, z: number, r: number, h: number) {
  k.add(st, new CylinderGeometry(r, r, h, 10), move(x, y + h / 2, z));
  roundPost(k, x, y, z, r, h);
}

const point = (x: number, z: number, up = 0.021): V3 => [x, level(x, z) + up, z];

/** Thin surface courses follow the same height field as feet and wheels. */
function paving(k: GeometryBuilder) {
  const panel = (st: Style, a: V3, b: V3, c: V3, d: V3, w: number, h: number) => {
    k.quad(st, a, b, c, d, [0, 0, w, h]);
    triQuad(k.world(...a), k.world(...b), k.world(...c), k.world(...d));
  };
  const straight = (st: Style, x: number, z: number, w: number, d: number, up?: number) => {
    const nx = Math.ceil(w / 2.6),
      nz = Math.ceil(d / 2.6);
    const at = (i: number, j: number) => point(x + w * (i / nx - 0.5), z + d * (j / nz - 0.5), up);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        panel(st, at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), w / nx, d / nz);
      }
  };
  for (const side of [-1, 1]) {
    straight(track, -7, side * 10.75, 94, 2.7);
    straight(cream, -7, side * 9.32, 94, 0.16);
    const x = -7 + side * 47;
    const bend = (i: number, r: number) =>
      point(x + side * r * Math.sin((i * Math.PI) / 20), side * r * Math.cos((i * Math.PI) / 20));
    for (let j = 0; j < 20; j++) {
      panel(track, bend(j, 12.1), bend(j + 1, 12.1), bend(j + 1, 9.4), bend(j, 9.4), 1.7, 2.7);
    }
  }
  for (const x of [-50, -18, 15, 38]) straight(stone, x, 13.85, 3.8, 3.5);
  for (const x of [-18, 15]) straight(stone, x, 0, 3.8, 18.8);
  // the track bends round its west end
  straight(stone, -37, 0, 34, 18.8);
  straight(stone, -58.7, 0, 9.4, 3.8);
  straight(stone, 28, 0, 22.2, 18.8);
  straight(stone, 47.8, 0, 17.6, 3.8, 0.039);
  straight(stone, -67.6, 0, 5.3, 3.8, 0.039);
  straight(paint('#4b94a5'), -33, 0, 20, 13.8, 0.045);
  straight(paint('#d68456'), -33, 0, 12, 9.2, 0.063);
}

export function bench(k: GeometryBuilder) {
  for (const x of [-0.82, 0.82]) k.box(blue, x, -0.14, 0, 0.12, 0.57, 0.55);
  k.box(wood, 0, 0.42, 0, 2.24, 0.08, 0.56);
  for (const z of [-0.09, 0.09]) k.box(blue, 0, 0.5, z, 2.24, 0.004, 0.01);
  for (const x of [-0.86, 0.86]) k.box(blue, x, 0.46, -0.27, 0.07, 0.5, 0.07);
  for (const h of [0.63, 0.83]) k.box(wood, 0, h, -0.23, 2.24, 0.15, 0.07);
  solid(k, 0, -0.14, 0, 2.24, 0.64, 0.56);
  solid(k, 0, 0.5, -0.24, 2.24, 0.48, 0.12);
}

/** Low blue rail and paired concrete lanterns at the Praya entrances. */
function entrance(k: GeometryBuilder) {
  for (const x of [-50, -18, 15, 38]) {
    for (const side of [-1, 1]) {
      const u = x + side * 2.39;
      k.at(u, level(u, 14), 14, 0, () => {
        post(k, cream, 0, -0.3, 0, 0.39, 1.96);
        for (const y of [0.1, 1.6, 2.16]) k.add(blue, new CylinderGeometry(0.46, 0.46, 0.095, 12), move(0, y, 0));
        post(k, lamp, 0, 1.65, 0, 0.3, 0.51);
        for (const i of [-1, 1]) for (const j of [-1, 1]) k.box(cream, i * 0.25, 1.65, j * 0.25, 0.11, 0.53, 0.11);
        k.add(cream, new CylinderGeometry(0.28, 0.45, 0.18, 12), move(0, 2.29, 0));
      });
    }
  }
  for (const [a, b] of [
    [-65, -52.4],
    [-47.6, -20.4],
    [-15.6, 12.6],
    [17.4, 35.6],
    [40.4, 51],
  ]) {
    const n = Math.ceil((b - a) / 2);
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n,
        v = a + ((b - a) * (i + 1)) / n;
      const y = level(u, 14),
        h = level(v, 14);
      k.box(blue, u, y - 0.15, 14, 0.09, 1.2, 0.09);
      for (let j = 1; j < 8; j++)
        k.box(blue, u + ((v - u) * j) / 8, y + ((h - y) * j) / 8 + 0.16, 14, 0.036, 0.82, 0.036);
      for (const dy of [0.13, 0.94]) k.box(blue, (u + v) / 2, (h + y) / 2 + dy, 14, v - u + 0.06, 0.07, 0.085);
      railing(k.world(u, y, 14), k.world(v, h, 14));
    }
  }
  k.at(-10.9, level(-10.9, 14), 14, 0, () => {
    block(k, green, 0, 0.28, 0, 5.05, 1.46, 0.17);
    nameBoard(k, '卑路乍灣公園', 0, 0.38, 0.095, 4.84, 1.24);
  });
}

function beacon(k: GeometryBuilder) {
  post(k, cream, 0, -0.16, 0, 1.98, 0.63);
  post(k, green, 0, 0.44, 0, 1.9, 0.2);
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 18;
    const pot = new CylinderGeometry(0.16, 0.21, 0.23, 6);
    const offset = move(1.55 * Math.cos(a), 0.71, 1.55 * Math.sin(a));
    k.add(i % 2 ? coral : yellow, pot, offset);
    triShape(k, pot, offset);
  }
  k.add(cream, new CylinderGeometry(0.59, 1.18, 3.6, 12), move(0, 2.4, 0));
  roundPost(k, 0, 0.46, 0, 0.92, 3.75);
  for (const y of [4.16, 5.22]) k.add(blue, new CylinderGeometry(0.95, 0.95, 0.13, 16), move(0, y, 0));
  post(k, lamp, 0, 4.2, 0, 0.4, 1);
  roundPost(k, 0, 4.1, 0, 0.95, 1.18);
  for (let i = 0; i < 8; i++)
    k.box(blue, 0.76 * Math.cos((TAU * i) / 8), 4.2, 0.76 * Math.sin((TAU * i) / 8), 0.06, 1.08, 0.06);
  const roof = new CylinderGeometry(0.12, 1, 0.48, 12);
  k.add(coral, roof, move(0, 5.51, 0));
  triShape(k, roof, move(0, 5.51, 0));
  post(k, blue, 0, 5.72, 0, 0.05, 0.7);
}

function amphitheatre(k: GeometryBuilder) {
  // A circular stage under the shallow green canopy, with fan-shaped tiers facing it.
  const stage = new CylinderGeometry(4.2, 4.2, 0.68, 40);
  const base = move(0, -0.01, 0);
  k.add(cream, stage, base);
  triShape(k, stage, base);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    post(k, cream, 3.73 * Math.cos(a), 0.3, 3.73 * Math.sin(a), 0.14, 3.55);
  }
  for (const [y, r1, r2, h] of [
    [3.84, 4.96, 4.96, 0.2],
    [4.52, 1.18, 5.12, 1.2],
    [5.25, 0.2, 1.25, 0.37],
  ]) {
    const roof = new CylinderGeometry(r1, r2, h, 32);
    const offset = move(0, y, 0);
    k.add(y === 3.84 ? cream : green, roof, offset);
    triShape(k, roof, offset);
  }
  for (let j = 0; j < 4; j++)
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.146,
        r = 6.1 + j * 0.89,
        h = (j + 1) * 0.27;
      k.at(-r * Math.cos(a), 0, r * Math.sin(a), a, () => {
        block(k, cream, 0, -0.38, 0, 0.89, h + 0.38, 0.147 * r);
        k.box(j % 2 ? wood : coral, 0, h, 0, 0.66, 0.021, 0.134 * r);
      });
    }
}

function playArea(k: GeometryBuilder) {
  for (const x of [-3.4, 3.4]) {
    for (const dx of [-1, 1]) for (const z of [-1, 1]) post(k, blue, x + dx, -0.2, z, 0.085, 3.82);
    block(k, yellow, x, 1.12, 0, 2.23, 0.27, 2.24);
    const roof = new CylinderGeometry(0.16, 1.97, 1.06, 4);
    const offset = new Matrix4().makeRotationY(Math.PI / 4).setPosition(x, 4.02, 0);
    k.add(coral, roof, offset);
    triShape(k, roof, offset);
    const tilt = new Matrix4().makeRotationX(0.36).setPosition(x, 0.76, 2.65);
    const chute = new BoxGeometry(1.32, 0.13, 3.59);
    k.add(yellow, chute, tilt);
    triShape(k, chute, tilt);
    for (const s of [-1, 1])
      k.add(coral, new BoxGeometry(0.1, 0.28, 3.58), tilt.clone().multiply(move(s * 0.64, 0.15, 0)));
  }
  block(k, coral, 0, 1.16, 0, 4.65, 0.21, 1.5);
  for (const z of [-0.73, 0.73]) {
    k.box(blue, 0, 2.18, z, 4.7, 0.1, 0.1);
    for (let i = -8; i <= 8; i++) k.box(blue, i * 0.27, 1.34, z, 0.05, 0.88, 0.05);
    railing(k.world(-2.35, 1.36, z), k.world(2.35, 1.36, z));
  }
  for (const x of [-4.27, -2.53]) post(k, blue, x, -0.1, -1.86, 0.065, 2.4);
  for (let i = 0; i < 5; i++) block(k, yellow, -3.4, -0.1, -2.8 + i * 0.36, 1.75, 0.39 + i * 0.23, 0.4);
}

export function belcherBayPark(k: GeometryBuilder) {
  k.at(PRAYA.x, 0, PRAYA.z, PRAYA.ry, () =>
    k.at(0, 0, -29, 0, () => {
      paving(k);
      entrance(k);
      k.at(-53, level(-53, 0), 0, 0, () => beacon(k));
      k.at(-33, level(-33, 0), 0, 0, () => playArea(k));
      k.at(28, level(28, 0), 0, 0, () => amphitheatre(k));
      for (const x of [-44, -21, -8, 5, 35])
        for (const s of [-1, 1]) {
          k.at(x, level(x, 8.4 * s), 8.4 * s, s > 0 ? Math.PI : 0, () => bench(k));
        }
      for (const x of [-48, -25, -3, 19, 37])
        for (const z of [-12.9, 12.9]) {
          const y = level(x, z);
          post(k, blue, x, y - 0.18, z, 0.074, 3.66);
          k.add(lamp, new CylinderGeometry(0.32, 0.17, 0.48, 8), move(x, y + 3.64, z));
          k.add(blue, new CylinderGeometry(0.09, 0.39, 0.18, 8), move(x, y + 3.96, z));
          const [wx, , wz] = k.world(x, y, z);
          addLight(wx, wz, 8, '#ffedca', 0.44);
        }
    }),
  );
}
