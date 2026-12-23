/** Bakes the weapons from Quaternius' "50 Low Poly Guns" (CC0), scaled to metres with the barrel along +Z. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

import { upstream } from './lib/fetch';
import { pack } from './lib/pack';

const FROM =
  'https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/q-guns50-';
const GUNS: Record<string, [file: string, scale: number]> = {
  pistol: ['pistol-2', 0.118],
  smg: ['submachinegun-1', 0.135],
  shotgun: ['shotgun-1', 0.155],
  rifle: ['assaultrifle-1', 0.205],
};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const out: Record<string, ReturnType<typeof pack>> = {};
await Array.fromAsync(Object.entries(GUNS), async ([name, [file, scale]]) => {
  const doc = await io.readBinary(new Uint8Array(await upstream(`${FROM}${file}.glb`)));
  const [pos, extra, idx]: [number[], number[], number[]] = [[], [], []];
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const [p, n, i] = [prim.getAttribute('POSITION'), prim.getAttribute('NORMAL'), prim.getIndices()];
      if (!p || !n || !i) continue;
      // the originals are nearly black, which disappears at night
      const [r, g, b] = (prim.getMaterial()?.getBaseColorFactor() ?? [0.05, 0.05, 0.05]).map((c) => c * 1.9 + 0.012);
      const base = pos.length / 3;
      for (let k = 0; k < p.getCount(); k++) {
        const at: number[] = p.getElement(k, [0, 0, 0]);
        pos.push(-at[2] * scale, at[1] * scale, at[0] * scale);
        const normal: number[] = n.getElement(k, [0, 0, 0]);
        extra.push(-normal[2], normal[1], normal[0], r, g, b, 0.42, 0.6, 0, 0);
      }
      for (let k = 0; k < i.getCount(); k++) idx.push(base + i.getScalar(k));
    }
  out[name] = pack(
    { pos: Float32Array.from(pos), extra: Float32Array.from(extra), idx: Uint32Array.from(idx) },
    900,
    name,
  );
});
await Bun.write('src/assets/guns.json', JSON.stringify(out));
