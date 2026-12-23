/**
 * Works out where people can walk. Recast turns the game's own collision shapes into a navigation mesh, which ships with
 * the build. Run it again whenever roads, buildings or terrain move: `bun run build && bun run navigation`.
 */
import { exportNavMesh, init } from 'recast-navigation';
import { generateTiledNavMesh } from 'recast-navigation/generators';

import { launch } from './lib/game';

// The page cannot finish loading without the file this script makes, so it only waits for the scenery to be there.
const site = Bun.serve({ port: 0, fetch: () => new Response(Bun.file('dist/index.html')) });
const browser = await launch();
const page = await browser.newPage();
await page.goto(`${site.url.href}?webgl&e2e`);
await page.waitForFunction(() => 'collision' in window, null, { timeout: 240_000 });
const { p, i, stamp } = await page.evaluate(() => {
  const encode = (a: ArrayBufferView) => {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let s = '';
    for (let k = 0; k < b.length; k += 32_768) s += String.fromCodePoint(...b.subarray(k, k + 32_768));
    return btoa(s);
  };
  const { positions, indices, stamp: mark } = window.collision();
  return { p: encode(positions), i: encode(indices), stamp: mark };
});
await browser.close();
await site.stop(true);
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0).buffer;

await init();
const [CELL, HIGH] = [0.3, 0.2];
const { success, navMesh } = generateTiledNavMesh(new Float32Array(bytes(p)), new Uint32Array(bytes(i)), {
  cs: CELL,
  ch: HIGH,
  tileSize: 160,
  walkableRadius: Math.ceil(0.35 / CELL),
  walkableHeight: Math.ceil(1.9 / HIGH),
  walkableClimb: Math.ceil(0.42 / HIGH),
  walkableSlopeAngle: 40,
  minRegionArea: 40,
  mergeRegionArea: 80,
  maxEdgeLen: 60,
  maxSimplificationError: 1.2,
  maxVertsPerPoly: 6,
  detailSampleDist: 6,
  detailSampleMaxError: 1,
});
if (!success || !navMesh) throw new Error('No navigation mesh');
const data = exportNavMesh(navMesh);
await Bun.write('src/assets/navigation/mesh.bin', data);
await Bun.write('src/assets/navigation/stamp.json', `${JSON.stringify({ stamp })}\n`);
process.stdout.write(`${(data.length / 1e6).toFixed(1)} MB of navigation mesh for collision ${stamp}\n`);
