/**
 * Fetches the photographed surfaces (Poly Haven and ambientCG, all CC0), levels their colour so the game can tint them,
 * and packs colour and normal maps as WebP.
 */
import { mkdir } from 'node:fs/promises';

import sharp from 'sharp';

import { upstream } from './lib/fetch';

const RAW = 'https://raw.githubusercontent.com/zuujis-cc0';
const haven = (repo: string, sha: string, name: string) => ({
  colour: `${RAW}/polyhaven-textures-${repo}/${sha}/${name}/1k/${name}_diff_1k.jpg`,
  normal: `${RAW}/polyhaven-textures-${repo}/${sha}/${name}/1k/${name}_nor_gl_1k.jpg`,
});
const ambient = (repo: string, sha: string, name: string) => ({
  colour: `${RAW}/ambientcg-materials-${repo}/${sha}/${name}/1K-JPG/${name}_1K-JPG_Color.jpg`,
  normal: `${RAW}/ambientcg-materials-${repo}/${sha}/${name}/1K-JPG/${name}_1K-JPG_NormalGL.jpg`,
});
const B2 = ['brick-and-block-2', '013b5fb83ffbd348e47fc11a0f5b272fee5a1bf8'] as const;
const B3 = ['brick-and-block-3', 'c38d10b5c39db4c05d5e9356cc899b528ff2219c'] as const;
const GROUND = ['ground-and-terrain-2', '55bd14aa239c929c780783d4d0209498db53572c'] as const;

/** Average colour each surface should end up with, 0 to 255 per channel. Greys take the building's own paint. */
const SURFACES: Record<
  string,
  { from: { colour: string; normal: string }; mean: [number, number, number]; keep: number }
> = {
  brick: { from: haven(...B3, 'red_brick'), mean: [142, 72, 56], keep: 1 },
  stone: { from: haven(...B3, 'medieval_blocks_03'), mean: [214, 206, 194], keep: 0.55 },
  rubble: { from: haven(...B2, 'japanese_stone_wall'), mean: [128, 126, 118], keep: 1 },
  paver: { from: haven(...B2, 'concrete_pavers_02'), mean: [158, 104, 84], keep: 1 },
  concrete: {
    from: haven('concrete', 'aec5170acc4bcfe672a09f5103e2bb5f016db73d', 'concrete_floor_worn_001'),
    mean: [206, 203, 196],
    keep: 1,
  },
  walk: { from: haven(...B3, 'pavement_04'), mean: [134, 131, 126], keep: 1 },
  asphalt: {
    from: ambient('asphalt', '0b3aaed053f6d3e0f4cdd450841546e9e6c470a7', 'Asphalt015'),
    mean: [92, 94, 98],
    keep: 1,
  },
  grass: {
    from: ambient('grass', '17bf05d58901a9d712bf6ecd6f5342eb2f64194d', 'Grass001'),
    mean: [84, 104, 48],
    keep: 1,
  },
  forest: { from: haven(...GROUND, 'forrest_ground_01'), mean: [78, 82, 50], keep: 1 },
};
const OUT = 'src/assets/surfaces';
await mkdir(OUT, { recursive: true });
await Array.fromAsync(Object.entries(SURFACES), async ([name, { from, mean, keep }]) => {
  const colour = sharp(Buffer.from(await upstream(from.colour)))
    .resize(1024, 1024)
    .removeAlpha();
  const { channels } = await colour.clone().stats();
  // `keep` below 1 flattens the photograph's contrast around its new average
  const gain = channels.map((c, i) => (mean[i] / c.mean) * keep);
  await colour
    .linear(
      gain,
      channels.map((c, i) => mean[i] - gain[i] * c.mean),
    )
    .webp({ quality: 82 })
    .toFile(`${OUT}/${name}-color.webp`);
  await sharp(Buffer.from(await upstream(from.normal)))
    .resize(1024, 1024)
    .removeAlpha()
    .webp({ quality: 80 })
    .toFile(`${OUT}/${name}-normal.webp`);
});
