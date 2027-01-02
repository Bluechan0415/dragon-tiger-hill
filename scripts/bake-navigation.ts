/**
 * Works out where people can walk. Recast turns the game's own collision shapes into a navigation mesh, which ships with
 * the build. Run it again whenever roads, buildings or terrain move: `bun run build && bun run navigation`.
 */
import { gzipSync } from 'node:zlib';

import { exportNavMesh, FloatArray, init, Raw } from 'recast-navigation';
import { generateTiledNavMesh } from 'recast-navigation/generators';

import { ROAD_AREA, ROAD_FLAG } from '../src/systems/navigation/navigation-facade';
import { carriageways } from '../src/world/streets/junctions';
import { launch } from './lib/game';

// The page cannot finish loading without the file this script makes, so it only waits for the scenery to be there.
const site = Bun.serve({ port: 0, fetch: () => new Response(Bun.file('dist/index.html')) });
const browser = await launch();
const page = await browser.newPage();
await page.goto(`${site.url.href}?webgl&e2e`);
await page.waitForFunction(() => 'collision' in window, null, { timeout: 240_000 });
const { p, i, stamp } = await page.evaluate(() => {
  const { positions, indices, stamp: mark } = window.collision();
  return { p: new Uint8Array(positions.buffer).toBase64(), i: new Uint8Array(indices.buffer).toBase64(), stamp: mark };
});
await browser.close();
await site.stop(true);
const bytes = (s: string) => Uint8Array.fromBase64(s).buffer;

await init();
const [CELL, HIGH] = [0.3, 0.2];
const TILE = 160;
/**
 * A corner of the grid. Recast would start at the edge of the city, so a wider map would move every cell, and floors between
 * the planters of the Main Building drop out at some alignments. From here the grid only ever grows by whole tiles.
 */
const CORNER = [-520, -3.4, -351.1167] as const;
const positions = new Float32Array(bytes(p));
const low = [Infinity, Infinity, Infinity];
const high = [-Infinity, -Infinity, -Infinity];
for (const [n, v] of positions.entries()) {
  low[n % 3] = Math.min(low[n % 3], v);
  high[n % 3] = Math.max(high[n % 3], v);
}
const from = (axis: 0 | 1 | 2, step: number) => CORNER[axis] + Math.floor((low[axis] - CORNER[axis]) / step) * step;
// The generator has a step for marking areas but leaves it empty, so it is filled in behind the step before
const roadways = carriageways().map(({ y, corners }) => {
  const outline = new FloatArray();
  outline.copy(corners.flatMap(([x, z]) => [x, y, z]));
  return { y, outline };
});
const erode = Raw.Recast.erodeWalkableArea.bind(Raw.Recast);
Raw.Recast.erodeWalkableArea = (context, radius, field) => {
  const done = erode(context, radius, field);
  for (const { y, outline } of roadways)
    Raw.Recast.markConvexPolyArea(context, outline.raw, 4, y - 1.5, y + 1.5, ROAD_AREA, field);
  return done;
};
const { success, navMesh } = generateTiledNavMesh(positions, new Uint32Array(bytes(i)), {
  cs: CELL,
  ch: HIGH,
  tileSize: TILE,
  bounds: [
    [from(0, TILE * CELL), from(1, HIGH), from(2, TILE * CELL)],
    [high[0], high[1], high[2]],
  ],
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
// and it lets nobody onto ground it does not know the name of
for (let t = 0; t < navMesh.getMaxTiles(); t++) {
  const tile = navMesh.getTile(t);
  for (let n = 0; n < (tile.header()?.polyCount() ?? 0); n++)
    if ((tile.polys(n).areaAndType() & 0x3f) === ROAD_AREA)
      navMesh.setPolyFlags(navMesh.getPolyRefBase(tile) + n, ROAD_FLAG);
}
const data = gzipSync(exportNavMesh(navMesh), { level: 9 });
await Bun.write('src/assets/navigation/mesh.bin', data);
await Bun.write('src/assets/navigation/stamp.json', `${JSON.stringify({ stamp })}\n`);
process.stdout.write(`${(data.length / 1e6).toFixed(1)} MB of navigation mesh for collision ${stamp}\n`);
