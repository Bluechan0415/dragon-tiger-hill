/**
 * Bakes the hero car from Khronos' "Car Concept" (CC-BY 4.0; original model by Unity Fan, CC0).
 * Khronos marks are excluded from that licence, so the plate, wheel emblem and every texture are dropped;
 * parts are recoloured and written in the game's own vertex-colour format.
 */
import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Color, Matrix4, Vector3 } from 'three';

import { upstream } from './lib/fetch';

await MeshoptSimplifier.ready;
const URL =
  'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb';
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).readBinary(new Uint8Array(await upstream(URL)));
type Finish = [color: string, rough: number, metal: number, glow: number, lamp: number];
const FINISH: [RegExp, Finish][] = [
  [/^Paint 1/, ['#16243f', 0.24, 0.35, 0, 0]],
  [/^Paint 2/, ['#0b0d11', 0.3, 0.2, 0, 0]],
  [/^(Glass|Mirror)/, ['#0d1417', 0.05, 0.15, 0, 0]],
  [/^Headlight/, ['#eef4ff', 0.2, 0, 7, 4]],
  [/^Brakelight/, ['#ff1f12', 0.3, 0, 1, 1]],
  [/^Signallight/, ['#ff9a1f', 0.3, 0, 0.8, 4]],
  [/^Rim1/, ['#7f868c', 0.24, 0.95, 0, 0]],
  [/^Rim2/, ['#17191c', 0.4, 0.6, 0, 0]],
  [/^Disc/, ['#9aa0a4', 0.35, 0.9, 0, 0]],
  [/^Brake$/, ['#b3261c', 0.45, 0.1, 0, 0]],
  [/^Tire/, ['#0c0d0e', 0.92, 0, 0, 0]],
  [/^Interior 3/, ['#5a1f1c', 0.7, 0, 0, 0]],
  [/^Dashboard/, ['#7fd6ff', 0.5, 0, 0.7, 4]],
  [/^Hardware/, ['#8b9196', 0.3, 0.9, 0, 0]],
];
const DROP = /License|Emblem|Engine|Pedal|WheelRear|WheelFrontR|Underside/;
const col = new Color();

function gather(keep: (n: Node, name: string) => boolean, origin: [number, number, number]) {
  const [pos, extra, idx]: [number[], number[], number[]] = [[], [], []];
  for (const node of doc.getRoot().listNodes()) {
    let name = node.getName() || (node.getParentNode()?.getName() ?? '');
    if (!node.getName()) name ||= 'Tire';
    const mesh = node.getMesh();
    if (!mesh || !keep(node, name)) continue;
    const m = new Matrix4().fromArray(node.getWorldMatrix());
    const turn = new Matrix4().extractRotation(m);
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial()?.getName() ?? '';
      const [c, rough, metal, glow, lamp] = FINISH.find(([re]) => re.test(mat))?.[1] ?? ['#15181a', 0.7, 0.15, 0, 0];
      col.set(c);
      const [p, n, i] = [prim.getAttribute('POSITION'), prim.getAttribute('NORMAL'), prim.getIndices()];
      if (!p || !n || !i) continue;
      const base = pos.length / 3;
      const v = new Vector3();
      for (let k = 0; k < p.getCount(); k++) {
        v.fromArray(p.getElement(k, [])).applyMatrix4(m);
        pos.push(v.x - origin[0], v.y - origin[1], v.z - origin[2]);
        v.fromArray(n.getElement(k, [])).applyMatrix4(turn).normalize();
        extra.push(v.x, v.y, v.z, col.r, col.g, col.b, rough, metal, glow, lamp);
      }
      for (let k = 0; k < i.getCount(); k++) idx.push(base + i.getScalar(k));
    }
  }
  return { pos: Float32Array.from(pos), extra: Float32Array.from(extra), idx: Uint32Array.from(idx) };
}
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
function write(g: ReturnType<typeof gather>, tris: number, label: string) {
  const [lod] = MeshoptSimplifier.simplifyWithAttributes(
    g.idx,
    g.pos,
    3,
    g.extra,
    10,
    [0.5, 0.5, 0.5, 1, 1, 1, 0.2, 0.2, 0.2, 0.2],
    null,
    tris * 3,
    0.012,
    [],
  );
  const map = new Map<number, number>();
  const i = Uint32Array.from(lod, (q) => {
    const seen = map.get(q);
    if (seen !== undefined) return seen;
    map.set(q, map.size);
    return map.size - 1;
  });
  const [p, a] = [new Float32Array(map.size * 3), new Float32Array(map.size * 10)];
  for (const [from, to] of map) {
    p.set(g.pos.subarray(from * 3, from * 3 + 3), to * 3);
    a.set(g.extra.subarray(from * 10, from * 10 + 10), to * 10);
  }
  process.stdout.write(`${label}: ${g.idx.length / 3} → ${i.length / 3} tris\n`);
  return { p: b64(p), a: b64(a), i: b64(i) };
}
const hub: [number, number, number] = [0.98, 0.38, 1.49];
const isWheel = (n: Node) => {
  const t = n.getWorldTranslation();
  return Math.hypot(t[1] - 0.38, 0) < 0.03 && Math.abs(Math.abs(t[0]) - 0.975) < 0.03;
};
const car = write(
  gather((n, name) => !DROP.test(name) && !isWheel(n), [0, 0, 0]),
  62_000,
  'body',
);
const wheel = write(
  gather((n) => isWheel(n) && n.getWorldTranslation()[0] > 0 && n.getWorldTranslation()[2] > 1, hub),
  3600,
  'wheel',
);
await Bun.write('src/assets/car.json', JSON.stringify({ car, wheel }));
