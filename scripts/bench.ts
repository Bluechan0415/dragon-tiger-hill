/**
 * Measures what a frame costs on a phone-sized screen. Everything is drawn by SwiftShader on the CPU, so the times are
 * only good for comparing one build with another, which is what they are for.
 *
 *   bun run bench                       the phone tier, at the phone's own resolution
 *   bun run bench --page old.html --tier medium --label before
 */
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { chromium } from '@playwright/test';

const { values } = parseArgs({
  options: {
    page: { type: 'string', default: 'dist/index.html' },
    tier: { type: 'string', default: 'auto' },
    dpr: { type: 'string', default: '2' },
    label: { type: 'string', default: 'now' },
  },
});
const site = Bun.serve({ port: 0, fetch: () => new Response(Bun.file(values.page)) });
const browser = await chromium.launch({
  executablePath: process.env['CHROMIUM_PATH'] || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: Number(values.dpr),
  hasTouch: true,
  isMobile: true,
});
const page = await context.newPage();
await page.addInitScript((tier) => {
  localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state: { settings: { tier } }, version: 0 }));
}, values.tier);
await page.goto(`${site.url.href}?webgl&e2e`);
await page.waitForFunction(() => 'game' in window, null, { timeout: 240_000 });
await page.getByRole('button').first().click();
await page.waitForFunction(() => window.game.stats().phase !== 'title');

const SPOTS: Record<string, readonly [number, number, number, number]> = {
  street: [60, 12.4, -187, 1.57],
  campus: [98, 55.3, -40, 0],
  battery: [200, 162.3, 392, 3.14],
  pier: [20, 3.6, -326, 1.57],
};
const rows = await Array.fromAsync(Object.entries(SPOTS), async ([name, at]) => {
  const measured = await page.evaluate(async ([x, y, z, heading]) => {
    const { game, flow } = window;
    for (let i = 0; i < 10; i++) {
      if (game.stats().phase === 'scene') flow.send({ type: 'SKIP' });
      game.tick(1 / 30);
    }
    game.player.teleport(x, y, z, heading);
    game.rig.snap(game.player.position, heading);
    for (let i = 0; i < 90; i++) game.tick(1 / 30);
    const { renderer } = game.gfx;
    const gl = Reflect.get(renderer.backend, 'gl');
    // passes are drawn once per browser frame, and reading a pixel back waits for the GPU to finish
    const draw = async () => {
      await new Promise((done) => {
        requestAnimationFrame(done);
      });
      const t = performance.now();
      game.gfx.render();
      const cpu = performance.now() - t;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return { cpu, all: performance.now() - t };
    };
    await draw();
    await draw();
    renderer.info.autoReset = false;
    renderer.info.reset();
    await draw();
    const { drawCalls, triangles } = renderer.info.render;
    const runs = [await draw(), await draw(), await draw(), await draw(), await draw()];
    const middle = (key: 'cpu' | 'all') => runs.map((r) => r[key]).toSorted((p, q) => p - q)[2];
    const t = performance.now();
    for (let i = 0; i < 60; i++) game.tick(1 / 60);
    const tick = (performance.now() - t) / 60;
    const { width, height } = renderer.domElement;
    return {
      frame: Math.round(middle('all')),
      submit: Number(middle('cpu').toFixed(1)),
      tick: Number(tick.toFixed(2)),
      drawCalls,
      triangles,
      pixels: `${width}x${height}`,
      megabytes: Math.round(renderer.info.memory.total / 1e6),
    };
  }, at);
  return { name, ...measured };
});
await browser.close();
await site.stop(true);
for (const r of rows)
  process.stdout.write(
    `${r.name.padEnd(8)} ${r.pixels} frame ${r.frame} ms, submit ${r.submit} ms, tick ${r.tick} ms, ` +
      `${r.drawCalls} draw calls, ${r.triangles} triangles, ${r.megabytes} MB\n`,
  );
await mkdir('reports/bench', { recursive: true });
await Bun.write(`reports/bench/${values.label}.json`, JSON.stringify(rows, null, 2));
