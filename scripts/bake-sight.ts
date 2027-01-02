/**
 * Works out which parts of the city can be seen from where, by looking around from everywhere a camera can be. The game
 * then leaves out the rest. Needs a graphics card, and has to run again whenever the scenery changes:
 * `bun run build && GPU=fast bun run sight && bun run build`. Stopped half-way, it goes on from there the next time.
 */
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';

import { getNavMeshPositionsAndIndices, importNavMesh, init } from 'recast-navigation';

import { rng } from '../src/core/rng';
import { ROADS } from '../src/world/layout';
import { ROOM, roomOf } from '../src/world/sight/sight';
import { openGame } from './lib/game';
import { prepareLook } from './lib/look';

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
const { navMesh } = importNavMesh(gunzipSync(await Bun.file('src/assets/navigation/mesh.bin').arrayBuffer()));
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
const games = await Promise.all(
  Array.from({ length: BROWSERS }, async () => {
    const { page } = await openGame({ tier: 'high', size: '64x64' });
    const view = await page.evaluateHandle(prepareLook);
    const city = await view.evaluate(({ triangles, names }) => ({
      triangles,
      names,
      prints: [...window.game.world.sight.prints()],
    }));
    return { page, view, city };
  }),
);
const [{ city }] = games;
const { triangles, names } = city;
if (games.some((g) => !Bun.deepEquals(g.city, city))) throw new Error('The browsers did not build the same city');

/** Rooms done at a time. Each part stays on disk until the end, in a folder for this city, these eyes and this way of looking. */
const PART = 1024;
const KEPT = 'reports/sight';
const folder = `${KEPT}/${Bun.hash(JSON.stringify([city, [...eyes], prepareLook.toString()])).toString(36)}`;
await mkdir(folder, { recursive: true });
const done = new Set(await readdir(folder));
const files = Array.from({ length: Math.ceil(list.length / PART) }, (_, n) => `${n}.json`);
const todo = files.filter((name) => !done.has(name));
process.stdout.write(`${files.length - todo.length} of ${files.length} parts were done before\n`);
const began = performance.now();
let ready = 0;
// every browser takes the next part from the same queue
const queue = todo.values();
await Promise.all(
  games.map(async ({ page, view }) => {
    await Array.fromAsync(queue, async (name) => {
      const from = parseInt(name) * PART;
      const part = await view.evaluate(({ look }, at) => look(...at), [
        Array.from(eyes.subarray(from * 36, (from + PART) * 36)),
        list.slice(from, from + PART).map(([key]) => key),
      ] as const);
      // under its own name only once it is whole
      await Bun.write(`${folder}/${name}.part`, JSON.stringify(part));
      await rename(`${folder}/${name}.part`, `${folder}/${name}`);
      ready++;
      const left = ((performance.now() - began) / ready) * (todo.length - ready);
      process.stdout.write(`${ready} of ${todo.length} parts, about ${Math.ceil(left / 60_000)} minutes left\n`);
    });
    await page.context().browser()?.close();
  }),
);
const parts = await Promise.all(
  files.map((name): Promise<{ kept: number[]; rows: string }> => Bun.file(`${folder}/${name}`).json()),
);
const kept = parts.flatMap((p) => p.kept);
if (kept.length < list.length * 0.9) throw new Error(`Nothing was drawn in ${list.length - kept.length} rooms`);
const rows = Buffer.concat(parts.map((p) => Uint8Array.fromBase64(p.rows)));
const stride = Math.ceil(names.length / 8);
const numbers = new Map(names.map((b, i) => [b, i]));
// neighbours side by side pack better
const known = [...kept.keys()].toSorted((a, b) => kept[a] - kept[b]);
/** The city comes in smaller meshes on the high tiers, so there is a table for each way of cutting it up. */
const pack = async (name: string, tier: 'high' | 'medium') => {
  const { page } = await openGame({ tier, size: '64x64' });
  const prints = await page.evaluate(() => [...window.game.world.sight.prints()]);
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
        // the same meshes side by side for all rooms, which packs a quarter smaller than room by room
        seen[(i >> 3) * known.length + r] |= 1 << (i & 7);
  const head = Int32Array.from([meshes.length, known.length, ...prints, ...known.map((r) => kept[r])]);
  const packed = gzipSync(Buffer.concat([new Uint8Array(head.buffer), seen]), { level: 9 });
  await Bun.write(`src/world/sight/${name}.bin`, packed);
  process.stdout.write(`${name}: ${meshes.length} meshes, ${(packed.length / 1e6).toFixed(2)} MB\n`);
};
await Promise.all([pack('fine', 'high'), pack('coarse', 'medium')]);
await rm(KEPT, { recursive: true });
process.exit(0);
