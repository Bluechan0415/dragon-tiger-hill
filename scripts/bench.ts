/**
 * Measures what a frame costs, from the first draw call until the graphics chip has finished. On the default software
 * renderer the times are only good for comparing one build with another. With GPU=1 they are real.
 *
 *   bun run bench                                             the phone tier, at a phone's own resolution
 *   bun run bench --page old.html --tier medium --label before
 *   GPU=1 bun run bench --size 1707x1067 --dpr 1.5 --tier high --webgpu
 */
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { HARDWARE, openGame, SPOTS } from './lib/game';

const { values } = parseArgs({
  options: {
    page: { type: 'string', default: 'dist/index.html' },
    tier: { type: 'string', default: 'auto' },
    size: { type: 'string', default: '844x390' },
    dpr: { type: 'string', default: '2' },
    label: { type: 'string', default: 'now' },
    spots: { type: 'string', default: 'street,campus,battery,pier' },
    minutes: { type: 'string' },
    storm: { type: 'string' },
    webgpu: { type: 'boolean', default: false },
  },
});
const opened = performance.now();
const game = await openGame({
  page: values.page,
  tier: values.tier,
  size: values.size,
  dpr: Number(values.dpr),
  touch: values.size === '844x390',
  webgpu: values.webgpu,
});
const loaded = (performance.now() - opened) / 1000;
const chip = await game.page.evaluate(async () => {
  const { backend } = window.game.gfx.renderer;
  const gl = Reflect.get(backend, 'gl');
  if (gl) return String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL));
  const info = Reflect.get(backend, 'device')?.adapterInfo;
  return `WebGPU ${info?.vendor} ${info?.architecture} ${info?.description}`;
});
process.stdout.write(`${chip}\nReady after ${loaded.toFixed(1)} s\n`);
const names = values.spots.split(',');
const rows = await Array.fromAsync(names, async (name) => {
  await game.stand(
    SPOTS[name] ?? SPOTS['street'],
    values.minutes ? Number(values.minutes) : undefined,
    values.storm ? Number(values.storm) : undefined,
  );
  const measured = await game.page.evaluate(
    async (count) => {
      const { game: g } = window;
      const { renderer } = g.gfx;
      const gl = Reflect.get(renderer.backend, 'gl');
      const device = Reflect.get(renderer.backend, 'device');
      // passes are drawn once per browser frame, and both waits return only when the chip has finished
      const draw = async () => {
        await new Promise((done) => {
          requestAnimationFrame(done);
        });
        const t = performance.now();
        g.gfx.render();
        const cpu = performance.now() - t;
        if (gl) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        } else await device.queue.onSubmittedWorkDone();
        return { cpu, all: performance.now() - t };
      };
      // a real chip needs a while to leave its idle clock
      await Array.fromAsync({ length: count }, draw);
      renderer.info.autoReset = false;
      renderer.info.reset();
      await draw();
      const { drawCalls, triangles } = renderer.info.render;
      renderer.info.autoReset = true;
      const runs = await Array.fromAsync({ length: count }, draw);
      const middle = (key: 'cpu' | 'all') => runs.map((r) => r[key]).toSorted((p, q) => p - q)[Math.floor(count / 2)];
      const t = performance.now();
      for (let i = 0; i < 60; i++) g.tick(1 / 60);
      const tick = (performance.now() - t) / 60;
      const { width, height } = renderer.domElement;
      return {
        frame: Number(middle('all').toFixed(1)),
        submit: Number(middle('cpu').toFixed(1)),
        tick: Number(tick.toFixed(2)),
        drawCalls,
        triangles,
        pixels: `${width}x${height}`,
        megabytes: Math.round(renderer.info.memory.total / 1e6),
      };
    },
    HARDWARE ? 60 : 3,
  );
  process.stdout.write(
    `${name.padEnd(10)} ${measured.pixels} frame ${measured.frame} ms, submit ${measured.submit} ms, ` +
      `tick ${measured.tick} ms, ${measured.drawCalls} draw calls, ${measured.triangles} triangles, ` +
      `${measured.megabytes} MB\n`,
  );
  return { name, ...measured };
});
for (const c of new Set(game.complaints)) process.stderr.write(`${c}\n`);
await game.close();
await mkdir('reports/bench', { recursive: true });
await Bun.write(`reports/bench/${values.label}.json`, JSON.stringify({ chip, loaded, rows }, null, 2));
