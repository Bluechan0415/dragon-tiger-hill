/**
 * Rides the scooter through the streets in real time and times every frame the player would see, so stutter shows up
 * as well as the average. It only means something on a real graphics card.
 *
 *   GPU=1 bun run drive --webgpu --tier auto
 *   GPU=1 bun run drive --page old.html --tier high --label before
 *   GPU=1 bun run drive --browser chromium,firefox --runs 3 --seconds 20
 */
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { BROWSER_OPTIONS, browsers, compare, type Numbers } from './lib/compare';
import { type BrowserName, openGame, software } from './lib/game';

const { values } = parseArgs({
  options: {
    page: { type: 'string', default: 'dist/index.html' },
    tier: { type: 'string', default: 'auto' },
    size: { type: 'string', default: '1707x1067' },
    dpr: { type: 'string', default: '1.5' },
    seconds: { type: 'string', default: '30' },
    road: { type: 'string', default: 'QRW' },
    storm: { type: 'string' },
    webgpu: { type: 'boolean', default: false },
    /** Pretends the processor is this many times slower. */
    throttle: { type: 'string', default: '1' },
    label: { type: 'string', default: 'drive' },
    ...BROWSER_OPTIONS,
  },
});
const names = browsers(values.browser);
// Firefox has no way to slow its processor from outside
if (values.throttle !== '1' && names.includes('firefox')) throw new Error('--throttle is not available in Firefox');
const reports: object[] = [];
async function run(browser: BrowserName): Promise<Numbers> {
  const game = await openGame({
    browser,
    page: values.page,
    tier: values.tier,
    size: values.size,
    dpr: Number(values.dpr),
    webgpu: values.webgpu,
  });
  if (values.throttle !== '1') {
    const cdp = await game.page.context().newCDPSession(game.page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(values.throttle) });
  }
  const result = await game.page.evaluate(
    async ({ seconds, name, storm }) => {
      const { game: g, flow } = window;
      for (let i = 0; i < 10; i++) {
        if (g.stats().phase === 'scene') flow.send({ type: 'SKIP' });
        g.tick(1 / 30);
      }
      if (storm !== null) g.director.forecast = storm;
      const lane = g.lanes().find((l) => l.name === `${name} lane`)?.points ?? [];
      const [from, next] = [lane[40], lane[41]];
      const scooter = g.vehicleRegistry.spawn(
        'scooter',
        from[0],
        from[1] + 0.3,
        from[2],
        Math.atan2(next[0] - from[0], next[2] - from[2]),
        true,
      );
      g.player.board(scooter);
      const read = g.input.read.bind(g.input);
      let goal = 42;
      g.input.read = (riding) => {
        const intent = read(riding);
        const { position: p, heading } = g.player;
        while (goal < lane.length - 1 && Math.hypot(lane[goal][0] - p.x, lane[goal][2] - p.z) < 9) goal += 1;
        const off = Math.atan2(lane[goal][0] - p.x, lane[goal][2] - p.z) - heading;
        intent.x = Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2));
        intent.y = -0.7;
        return intent;
      };
      // what each frame spends where: the wrappers add up one frame's work, and the callback below takes it
      const spent = { step: 0, submit: 0, calls: 0 };
      const tick = g.tick.bind(g);
      g.tick = (dt) => {
        const t = performance.now();
        tick(dt);
        spent.step += performance.now() - t;
      };
      const render = g.gfx.render.bind(g.gfx);
      g.gfx.render = () => {
        const t = performance.now();
        render();
        spent.submit += performance.now() - t;
        spent.calls = g.gfx.renderer.info.render.drawCalls;
      };
      const parts: { step: number; submit: number; react: number }[] = [];
      const frames: number[] = [];
      g.loop();
      Reflect.set(window, 'reactMs', 0);
      let last = performance.now();
      const end = last + seconds * 1000;
      await new Promise<void>((done) => {
        const frame = () => {
          const now = performance.now();
          frames.push(now - last);
          parts.push({ step: spent.step, submit: spent.submit, react: Number(Reflect.get(window, 'reactMs') ?? 0) });
          spent.step = spent.submit = 0;
          Reflect.set(window, 'reactMs', 0);
          last = now;
          if (now < end) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      });
      const sorted = frames.toSorted((a, b) => a - b);
      const at = (q: number) => Number(sorted[Math.floor((sorted.length - 1) * q)].toFixed(1));
      const { width, height } = g.gfx.renderer.domElement;
      const mean = (key: 'step' | 'submit' | 'react') =>
        Number((parts.reduce((sum, p) => sum + p[key], 0) / parts.length).toFixed(3));
      const high = (key: 'step' | 'submit') => {
        const ordered = parts.map((p) => p[key]).toSorted((a, b) => a - b);
        return Number(ordered.at(Math.floor((parts.length - 1) * 0.95))?.toFixed(2));
      };
      return {
        average: Number(((seconds * 1000) / frames.length).toFixed(2)),
        p95: at(0.95),
        step: mean('step'),
        stepP95: high('step'),
        submit: mean('submit'),
        submitP95: high('submit'),
        react: mean('react'),
        drawCalls: spent.calls,
        heap: Math.round((Reflect.get(performance, 'memory')?.usedJSHeapSize ?? 0) / 1e6),
        fps: Math.round((frames.length / seconds) * 10) / 10,
        median: at(0.5),
        p99: at(0.99),
        worst: at(1),
        late: frames.filter((f) => f > 25).length,
        pixels: `${width}x${height}`,
        travelled: Math.round(Math.hypot(g.player.position.x - from[0], g.player.position.z - from[2])),
      };
    },
    { seconds: Number(values.seconds), name: values.road, storm: values.storm ? Number(values.storm) : null },
  );
  await game.close();
  process.stdout.write(
    `${values.label} ${browser}: ${result.fps} FPS, median ${result.median} ms, 95% under ${result.p95} ms, ` +
      `99% under ${result.p99} ms, worst ${result.worst} ms, ${result.late} frames over 25 ms, ${result.pixels}, ` +
      `rode ${result.travelled} m\n${game.chip}\n`,
  );
  if (software(game.chip)) process.stdout.write('A software renderer: these times compare builds, not graphics.\n');
  reports.push({ browser, chip: game.chip, ...result });
  const { pixels: _, travelled: __, heap, ...numbers } = result;
  // Firefox does not tell a page how much memory it uses
  return { ...numbers, ...(heap && { heap }), 'title s': game.loaded.title, 'play s': game.loaded.play };
}
const table = await compare(names, Number(values.runs), run);
await mkdir('reports/bench', { recursive: true });
await Bun.write(
  `reports/bench/${values.label}.json`,
  JSON.stringify(reports.length === 1 ? reports[0] : { reports, table }, null, 2),
);
