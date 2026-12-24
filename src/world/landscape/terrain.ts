import { BufferAttribute, BufferGeometry, Group, type Material, Mesh } from 'three/webgpu';

import { BOUNDS, HEIGHTS, HNX, HNZ, SIZE } from '../layout';

const px = (i: number) => BOUNDS.minX + (i / (HNX - 1)) * SIZE.x;
const pz = (j: number) => BOUNDS.minZ + (j / (HNZ - 1)) * SIZE.z;
const h = (i: number, j: number) =>
  HEIGHTS[Math.min(HNZ - 1, Math.max(0, j)) * HNX + Math.min(HNX - 1, Math.max(0, i))];

/** The same height grid the physics uses, split into tiles so it can be frustum-culled. */
export function buildTerrain(material: Material): Group {
  const group = new Group();
  const T = 80;
  for (let tj = 0; tj < HNZ - 1; tj += T)
    for (let ti = 0; ti < HNX - 1; ti += T) {
      const [w, d] = [Math.min(T, HNX - 1 - ti), Math.min(T, HNZ - 1 - tj)];
      const n = (w + 1) * (d + 1);
      const pos = new Float32Array(n * 3);
      const nor = new Float32Array(n * 3);
      const idx: number[] = [];
      for (let j = 0; j <= d; j++)
        for (let i = 0; i <= w; i++) {
          const [gi, gj, o] = [ti + i, tj + j, j * (w + 1) + i];
          pos.set([px(gi), h(gi, gj), pz(gj)], o * 3);
          const [dx, dz] = [h(gi - 1, gj) - h(gi + 1, gj), h(gi, gj - 1) - h(gi, gj + 1)];
          const l = Math.hypot(dx, 6.5, dz);
          nor.set([dx / l, 6.5 / l, dz / l], o * 3);
          if (i < w && j < d) idx.push(o, o + w + 1, o + 1, o + 1, o + w + 1, o + w + 2);
        }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('normal', new BufferAttribute(nor, 3));
      g.setIndex(idx);
      const mesh = Object.assign(new Mesh(g, material), { name: 'terrain' });
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  return group;
}
