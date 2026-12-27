/**
 * Measures what each material costs to draw, by hiding it and timing the frame again. Times are for a CPU renderer, so
 * read them as proportions and not as what a phone would show.
 *
 *   bun run profile
 *   bun run profile --spot street --tier low --dpr 2
 */
import { parseArgs } from 'node:util';

import { browsers } from './lib/compare';
import { openGame, SPOTS } from './lib/game';

const { values } = parseArgs({
  options: {
    spot: { type: 'string', default: 'campus' },
    tier: { type: 'string', default: 'medium' },
    dpr: { type: 'string', default: '2' },
    page: { type: 'string', default: 'dist/index.html' },
    browser: { type: 'string', default: 'chromium' },
  },
});
const [browser] = browsers(values.browser);
const game = await openGame({ browser, page: values.page, tier: values.tier, dpr: Number(values.dpr) });
await game.stand(SPOTS[values.spot] ?? SPOTS['campus']);
const costs = await game.page.evaluate(async () => {
  const { game: g } = window;
  const canvas = g.gfx.renderer.domElement;
  const pixel = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const frame = async () => {
    await new Promise((done) => {
      requestAnimationFrame(done);
    });
    const from = performance.now();
    g.gfx.render();
    // reading a pixel back makes the browser finish drawing before the clock stops
    pixel?.drawImage(canvas, 0, 0, 1, 1);
    pixel?.getImageData(0, 0, 1, 1);
    return performance.now() - from;
  };
  const best = async () => {
    const times = await Array.fromAsync({ length: 5 }, frame);
    return Math.min(...times);
  };
  const groups = new Map<string, { visible: boolean }[]>();
  g.scene.traverseVisible((o) => {
    if (!('material' in o) || !o.visible) return;
    const name = Object.entries(g.world.mats).find(([, m]) => m === o.material)?.[0] ?? o.type;
    groups.set(name, [...(groups.get(name) ?? []), o]);
  });
  const all = await best();
  const out = await Array.fromAsync(groups, async ([name, list]): Promise<[string, number, number]> => {
    for (const o of list) o.visible = false;
    const cost = all - (await best());
    for (const o of list) o.visible = true;
    return [name, list.length, cost];
  });
  return { all, out: out.toSorted((a, b) => b[2] - a[2]) };
});
process.stdout.write(`${game.chip}\n`);
process.stdout.write(`whole frame ${costs.all.toFixed(0)} ms\n`);
for (const [name, count, ms] of costs.out)
  process.stdout.write(`${ms.toFixed(0).padStart(6)} ms  ${name} (${count} objects)\n`);
await game.close();
