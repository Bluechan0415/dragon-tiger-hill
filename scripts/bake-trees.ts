/**
 * Grows trees with ez-tree at build time and bakes them to a compact, quantised JSON asset.
 * Shipping the library itself would add ~4 MB of bark and leaf textures the game never uses.
 */
import './lib/dom';

const { Tree } = await import('@dgreenheck/ez-tree');

interface Species {
  seed: number;
  height: number;
  levels: number;
  children: [number, number];
  length: [number, number, number];
  radius: number;
  angle: [number, number];
  gnarl: number;
  leaves: number;
  leafSize: number;
  up: number;
}
const SPECIES: Record<string, Species> = {
  banyan: {
    seed: 14,
    height: 13,
    levels: 2,
    children: [9, 4],
    length: [11, 17, 9],
    radius: 1.7,
    angle: [62, 55],
    gnarl: 0.22,
    leaves: 5,
    leafSize: 7.6,
    up: 0.012,
  },
  street: {
    seed: 5,
    height: 8.5,
    levels: 2,
    children: [7, 4],
    length: [16, 11, 6],
    radius: 0.75,
    angle: [56, 50],
    gnarl: 0.1,
    leaves: 4,
    leafSize: 5.4,
    up: 0.02,
  },
  forest: {
    seed: 31,
    height: 11,
    levels: 1,
    children: [11, 0],
    length: [21, 11, 0],
    radius: 0.8,
    angle: [58, 0],
    gnarl: 0.1,
    leaves: 7,
    leafSize: 8.4,
    up: 0.02,
  },
  shrub: {
    seed: 8,
    height: 1.7,
    levels: 1,
    children: [6, 0],
    length: [4, 6, 0],
    radius: 0.3,
    angle: [60, 0],
    gnarl: 0.2,
    leaves: 5,
    leafSize: 4.6,
    up: 0.02,
  },
};

const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
function bake(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  uv: ArrayLike<number>,
  index: ArrayLike<number>,
  scale: number,
  round: boolean,
) {
  const n = position.length / 3;
  const p = new Int16Array(n * 3);
  const m = new Int8Array(n * 3);
  const t = new Uint8Array(n * 2);
  let top = 0;
  for (let i = 1; i < n * 3; i += 3) top = Math.max(top, position[i]);
  for (let i = 0; i < n; i++) {
    const q = [0, 1, 2].map((a) => position[i * 3 + a]);
    // leaves get spherical normals so canopies shade as one soft volume
    const v = round ? [q[0], (q[1] - top * 0.55) * 1.2, q[2]] : [0, 1, 2].map((a) => normal[i * 3 + a]);
    const l = Math.hypot(...v) || 1;
    for (let a = 0; a < 3; a++) {
      p[i * 3 + a] = Math.round(q[a] * scale * 1000);
      m[i * 3 + a] = Math.round((v[a] / l) * 127);
    }
    t[i * 2] = Math.round((uv[i * 2] % 1.0001) * 255);
    t[i * 2 + 1] = Math.round((uv[i * 2 + 1] % 1.0001) * 255);
  }
  return { p: b64(p), n: b64(m), t: b64(t), i: b64(Uint16Array.from(Array.from(index))) };
}

const out: Record<string, unknown> = {};
for (const [name, s] of Object.entries(SPECIES)) {
  const tree = new Tree();
  const o = tree.options;
  o.seed = s.seed;
  o.branch.levels = s.levels;
  Object.assign(o.branch.children, { 0: s.children[0], 1: s.children[1] });
  Object.assign(o.branch.length, { 0: s.length[0], 1: s.length[1], 2: s.length[2] });
  Object.assign(o.branch.radius, { 0: s.radius, 1: 0.55, 2: 0.5 });
  Object.assign(o.branch.angle, { 1: s.angle[0], 2: s.angle[1] });
  Object.assign(o.branch.gnarliness, { 0: s.gnarl * 0.5, 1: s.gnarl, 2: s.gnarl });
  Object.assign(o.branch.sections, { 0: 4, 1: 3, 2: 2 });
  Object.assign(o.branch.segments, { 0: 6, 1: 4, 2: 3 });
  Object.assign(o.branch.start, { 1: 0.38, 2: 0.25 });
  o.branch.force.strength = s.up;
  Object.assign(o.leaves, {
    count: s.leaves,
    start: 0.3,
    size: s.leafSize,
    sizeVariance: 0.45,
    angle: 48,
    billboard: 'double',
  });
  tree.generate();
  const [wood, leaf] = [tree.branchesMesh.geometry, tree.leavesMesh.geometry];
  wood.computeBoundingBox();
  leaf.computeBoundingBox();
  const scale = s.height / Math.max(wood.boundingBox?.max.y ?? 1, leaf.boundingBox?.max.y ?? 1);
  const grab = (g: typeof wood, round: boolean) =>
    bake(
      g.getAttribute('position').array,
      g.getAttribute('normal').array,
      g.getAttribute('uv').array,
      g.getIndex()?.array ?? [],
      scale,
      round,
    );
  out[name] = { wood: grab(wood, false), leaf: grab(leaf, true) };
  process.stdout.write(
    `${name}: ${(wood.getIndex()?.count ?? 0) / 3} wood + ${(leaf.getIndex()?.count ?? 0) / 3} leaf triangles\n`,
  );
}
const json = JSON.stringify(out);
await Bun.write('src/assets/trees.json', json);
process.stdout.write(`trees.json ${(json.length / 1024).toFixed(0)} KB\n`);
