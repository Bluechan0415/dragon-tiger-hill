/**
 * Measures what a frame costs, from the first draw call until the graphics chip has finished. On the default software
 * renderer the times are only good for comparing one build with another. With GPU=1 they are real.
 *
 *   bun run bench                                             the phone tier, at a phone's own resolution
 *   bun run bench --page old.html --tier medium --label before
 *   GPU=1 bun run bench --size 1707x1067 --dpr 1.5 --tier high --webgpu
 *   GPU=1 bun run bench --browser chromium,firefox --runs 3
 *   bun run bench --browser chromium,firefox --guard     fails if Firefox is given much more to draw
 */
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { BROWSER_OPTIONS, browsers, compare, type Numbers } from './lib/compare';
import { type BrowserName, HARDWARE, openGame, software, SPOTS } from './lib/game';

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
    guard: { type: 'boolean', default: false },
    ...BROWSER_OPTIONS,
  },
});
const names = browsers(values.browser);
async function run(browser: BrowserName) {
  const opened = performance.now();
  const game = await openGame({
    browser,
    page: values.page,
    tier: values.tier,
    size: values.size,
    dpr: Number(values.dpr),
    touch: values.size === '844x390',
    webgpu: values.webgpu,
  });
  const loaded = (performance.now() - opened) / 1000;
  const { chip, loaded: stages } = game;
  process.stdout.write(`${browser}: ${chip}\nReady after ${loaded.toFixed(1)} s\n`);
  if (software(chip)) process.stdout.write('A software renderer: these times compare builds, not graphics.\n');
  const spots = values.spots.split(',');
  const rows = await Array.fromAsync(spots, async (name) => {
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
        const at = (key: 'cpu' | 'all', q: number) => {
          const sorted = runs.map((r) => r[key]).toSorted((a, b) => a - b);
          return Number(sorted.at(Math.floor((count - 1) * q))?.toFixed(1));
        };
        const t = performance.now();
        for (let i = 0; i < 60; i++) g.tick(1 / 60);
        const tick = (performance.now() - t) / 60;
        const { width, height } = renderer.domElement;
        return {
          frame: at('all', 0.5),
          average: Number((runs.reduce((sum, r) => sum + r.all, 0) / count).toFixed(1)),
          p95: at('all', 0.95),
          p99: at('all', 0.99),
          longest: at('all', 1),
          submit: at('cpu', 0.5),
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
  const heap = await game.page.evaluate(() => Reflect.get(performance, 'memory')?.usedJSHeapSize);
  await game.close();
  return { chip, loaded, stages, heap, rows };
}
const reports: Awaited<ReturnType<typeof run>>[] = [];
const numbers = async (browser: BrowserName): Promise<Numbers> => {
  const report = await run(browser);
  reports.push(report);
  const { stages, heap, rows } = report;
  return {
    'title s': stages.title,
    'play s': stages.play,
    // Firefox does not tell a page how much memory it uses
    ...(heap && { 'JS heap MB': heap / 1e6 }),
    ...Object.fromEntries(
      rows.flatMap(({ name, ...row }) =>
        Object.entries(row).flatMap(([k, v]) => (typeof v === 'number' ? [[`${name} ${k}`, v] as const] : [])),
      ),
    ),
  };
};
const table = await compare(names, Number(values.runs), numbers);
if (new Set(reports.map((r) => r.chip.replace(/,? *D3D.*$/u, ''))).size > 1)
  process.stdout.write('The browsers drew on different chips: see CHROME_ARGS in docs/performance.md.\n');
// times differ by the machine, but both browsers are handed the same scenes: only the counts are worth failing on
if (values.guard) {
  const more = table.filter(
    ({ metric, cells: [a, b] }) => /drawCalls|triangles/u.test(metric) && a && b && b.median > a.median * 1.25,
  );
  if (more.length) {
    process.stderr.write(`The second browser drew over a quarter more: ${more.map((r) => r.metric).join(', ')}\n`);
    process.exitCode = 1;
  }
}
await mkdir('reports/bench', { recursive: true });
const [only] = reports;
await Bun.write(
  `reports/bench/${values.label}.json`,
  JSON.stringify(reports.length === 1 ? only : { reports, table }, null, 2),
);
