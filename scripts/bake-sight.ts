/**
 * Works out which parts of the city can be seen from where, by looking around from everywhere a camera can be. The game
 * then leaves out the rest. Needs a graphics card, and has to run again whenever the scenery changes:
 * `bun run build && GPU=fast bun run sight && bun run build`.
 */
import { gzipSync } from 'node:zlib';

import { getNavMeshPositionsAndIndices, importNavMesh, init } from 'recast-navigation';

import { rng } from '../src/core/rng';
import { ROADS } from '../src/world/layout';
import { ROOM, roomOf } from '../src/world/sight/sight';
import { openGame } from './lib/game';
import { look } from './lib/look';

/** Rooms a camera can be in: over all the ground people and cars reach, and some way to the side and up. */
const rooms = new Map<number, number[]>();
const add = (x: number, y: number, z: number) => {
  for (const dx of [-5, 0, 5])
    for (const dz of [-5, 0, 5])
      for (const up of [0.6, 3.5, 6.5]) {
        const at = [x + dx, y + up, z + dz] as const;
        rooms.set(
          roomOf(...at),
          ROOM.map((size, k) => Math.floor(at[k] / size) * size),
        );
      }
};
await init();
const { navMesh } = importNavMesh(new Uint8Array(await Bun.file('src/assets/navigation/mesh.bin').arrayBuffer()));
const [ground, corners] = getNavMeshPositionsAndIndices(navMesh);
for (let t = 0; t < corners.length; t += 3) {
  const [a, b, c] = [0, 1, 2].map((k) => ground.slice(corners[t + k] * 3, corners[t + k] * 3 + 3));
  const long = Math.max(...[a, b, c].map((p, k) => Math.hypot(...p.map((v, i) => v - [b, c, a][k][i]))));
  const n = Math.max(1, Math.ceil(long / 4));
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n - i; j++) {
      const [x, y, z] = [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i + (c[k] - a[k]) * j) / n);
      add(x, y, z);
    }
}
for (const r of ROADS)
  for (let i = 0; i < r.n; i++)
    for (const s of [-r.hw, 0, r.hw]) add(r.x[i] - r.tz[i] * s, r.y[i], r.z[i] + r.tx[i] * s);

const dice = rng(7);
const list = [...rooms].slice(0, Number(process.env['ROOMS'] ?? Infinity));
/** Twelve eyes in every room, spread evenly, and up to half a metre outside it. */
const eyes = Float32Array.from(
  list.flatMap(([, corner]) =>
    Array.from({ length: 12 }, (_, i) => [i % 2, Math.floor(i / 2) % 3, Math.floor(i / 6)]).flatMap(([i, k, j]) =>
      [(i + dice()) / 2, (j + dice()) / 2, (k + dice()) / 3].map(
        (share, axis) => corner[axis] - 0.5 + share * (ROOM[axis] + 1),
      ),
    ),
  ),
);
process.stdout.write(`${list.length} rooms\n`);
/** Browsers that share the work. Each needs about 2 GB of memory and one processor core. */
const BROWSERS = Number(process.env['B'] ?? 4);
const share = Math.ceil(list.length / BROWSERS);
const parts = await Promise.all(
  Array.from({ length: BROWSERS }, async (_, b) => {
    const game = await openGame({ tier: 'high', size: '64x64' });
    return game.page.evaluate(look, {
      eyes: Array.from(eyes.subarray(b * share * 36, (b + 1) * share * 36)),
      rooms: list.slice(b * share, (b + 1) * share).map(([key]) => key),
    });
  }),
);
const [{ triangles, names }] = parts;
if (parts.some((p) => p.triangles !== triangles || p.names.join() !== names.join()))
  throw new Error('The browsers did not build the same city');
const kept = parts.flatMap((p) => p.kept);
const rows = Buffer.concat(parts.map((p) => Uint8Array.fromBase64(p.rows)));
const stride = Math.ceil(names.length / 8);
const numbers = new Map(names.map((b, i) => [b, i]));
// neighbours side by side pack better
const known = [...kept.keys()].toSorted((a, b) => kept[a] - kept[b]);
/** The city comes in smaller meshes on the high tiers, so there is a table for each way of cutting it up. */
const pack = async (name: string, tier: 'high' | 'medium') => {
  const { page } = await openGame({ tier, size: '64x64' });
  const stamp = await page.evaluate(() => window.game.world.sight.stamp());
  const cut = await page.evaluate(() =>
    window.game.world.sight.sorted().map(({ blocks }) => ({ triangles: blocks.length, blocks: [...new Set(blocks)] })),
  );
  if (cut.reduce((sum, a) => sum + a.triangles, 0) !== triangles) throw new Error(`${tier} builds another city`);
  const meshes = cut.map(({ blocks }) => blocks.map((b) => numbers.get(b) ?? 0));
  const long = Math.ceil(meshes.length / 8);
  const seen = new Uint8Array(long * known.length);
  for (const [r, from] of known.entries())
    for (const [i, blocks] of meshes.entries())
      if (blocks.some((b) => rows[from * stride + (b >> 3)] & (1 << (b & 7))))
        seen[r * long + (i >> 3)] |= 1 << (i & 7);
  const head = Int32Array.from([meshes.length, known.length, stamp, ...known.map((r) => kept[r])]);
  const packed = gzipSync(Buffer.concat([new Uint8Array(head.buffer), seen]), { level: 9 });
  await Bun.write(`src/world/sight/${name}.bin`, packed);
  process.stdout.write(`${name}: ${meshes.length} meshes, ${(packed.length / 1e6).toFixed(2)} MB\n`);
};
await Promise.all([pack('fine', 'high'), pack('coarse', 'medium')]);
process.stdout.write(`${kept.length} rooms, and ${list.length - kept.length} are inside something\n`);
process.exit(0);
