/**
 * Bakes the hero car from Khronos' "Car Concept" (CC-BY 4.0; original model by Unity Fan, CC0).
 * Khronos marks are excluded from that licence, so the plate, the emblem on the steering wheel and every texture are
 * dropped. The colours are the ones of the original's carmine version, written in the game's own vertex-colour format.
 * The windows are a mesh of their own, because they are drawn see-through.
 */
import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { Color, Matrix4, Vector3 } from 'three';

import { upstream } from './lib/fetch';
import { pack } from './lib/pack';

const URL =
  'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb';
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).readBinary(new Uint8Array(await upstream(URL)));
type Finish = [color: string, rough: number, metal: number, glow: number, lamp: number];
const FINISH: [RegExp, Finish][] = [
  [/^Paint 1/, ['#c00d12', 0.25, 0.65, 0, 0]],
  [/^Paint 2/, ['#1b1c1f', 0.3, 0.6, 0, 0]],
  // see-through, so what follows is how much it hides and how much it glows
  [/^Glass/, ['#6f8088', 0.42, 0, 0, 0]],
  [/^Mirror/, ['#c9ced0', 0.05, 0.95, 0, 0]],
  [/^Headlight/, ['#eef4ff', 0.2, 0, 7, 4]],
  [/^Brakelight/, ['#ff1f12', 0.3, 0, 1, 1]],
  [/^Signallight/, ['#ff9a1f', 0.3, 0, 0.8, 4]],
  [/^Interior 3/, ['#8a1512', 0.55, 0, 0, 0]],
  [/^Dashboard/, ['#7fd6ff', 0.5, 0, 0.7, 4]],
  [/^Hardware/, ['#8b9196', 0.3, 0.9, 0, 0]],
];
const DROP = /License|Emblem|Engine|Pedal|Underside/;
const col = new Color();

function gather(keep: (n: Node, name: string, material: string) => boolean) {
  const [pos, extra, idx]: [number[], number[], number[]] = [[], [], []];
  for (const node of doc.getRoot().listNodes()) {
    let name = node.getName() || (node.getParentNode()?.getName() ?? '');
    if (!node.getName()) name ||= 'Tire';
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = new Matrix4().fromArray(node.getWorldMatrix());
    const turn = new Matrix4().extractRotation(m);
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial()?.getName() ?? '';
      if (!keep(node, name, mat)) continue;
      const [c, rough, metal, glow, lamp] = FINISH.find(([re]) => re.test(mat))?.[1] ?? ['#15181a', 0.7, 0.15, 0, 0];
      col.set(c);
      const [p, n, i] = [prim.getAttribute('POSITION'), prim.getAttribute('NORMAL'), prim.getIndices()];
      if (!p || !n || !i) continue;
      const base = pos.length / 3;
      const v = new Vector3();
      for (let k = 0; k < p.getCount(); k++) {
        v.fromArray(p.getElement(k, [])).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        v.fromArray(n.getElement(k, [])).applyMatrix4(turn).normalize();
        extra.push(v.x, v.y, v.z, col.r, col.g, col.b, rough, metal, glow, lamp);
      }
      for (let k = 0; k < i.getCount(); k++) idx.push(base + i.getScalar(k));
    }
  }
  return { pos: Float32Array.from(pos), extra: Float32Array.from(extra), idx: Uint32Array.from(idx) };
}
const isGlass = (material: string) => material === 'Glass';
const isWheel = (n: Node) => {
  const t = n.getWorldTranslation();
  return Math.hypot(t[1] - 0.38, 0) < 0.03 && Math.abs(Math.abs(t[0]) - 0.975) < 0.03;
};
// what shapes the car gets most of the triangles: together, the wipers and the cabin took three quarters of them
const isPaint = (material: string) => /^(Paint|Headlight|Brakelight|Signallight)/.test(material);
const paint = pack(
  gather((n, name, mat) => !DROP.test(name) && !isWheel(n) && isPaint(mat)),
  44_000,
  'paint',
);
const trim = pack(
  gather((n, name, mat) => !DROP.test(name) && !isWheel(n) && !isPaint(mat) && !isGlass(mat)),
  11_000,
  'trim',
  0.03,
);
const glass = pack(
  gather((_, _name, mat) => isGlass(mat)),
  1600,
  'glass',
);
await Bun.write('src/assets/car.json', JSON.stringify({ paint, trim, glass }));
