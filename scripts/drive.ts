/**
 * Rides the scooter through the streets in real time and times every frame the player would see, so stutter shows up
 * as well as the average. It only means something on a real graphics card.
 *
 *   GPU=1 bun run drive --webgpu --tier auto
 *   GPU=1 bun run drive --page old.html --tier high --label before
 */
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { openGame } from './lib/game';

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
  },
});
const game = await openGame({
  page: values.page,
  tier: values.tier,
  size: values.size,
  dpr: Number(values.dpr),
  webgpu: values.webgpu,
});
const cdp = await game.page.context().newCDPSession(game.page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(values.throttle) });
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
    const frames: number[] = [];
    g.loop();
    let last = performance.now();
    const end = last + seconds * 1000;
    await new Promise<void>((done) => {
      const frame = () => {
        const now = performance.now();
        frames.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
    const sorted = frames.toSorted((a, b) => a - b);
    const at = (q: number) => Number(sorted[Math.floor((sorted.length - 1) * q)].toFixed(1));
    const { width, height } = g.gfx.renderer.domElement;
    return {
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
  `${values.label}: ${result.fps} FPS, median ${result.median} ms, 99% under ${result.p99} ms, worst ${result.worst} ms, ` +
    `${result.late} frames over 25 ms, ${result.pixels}, rode ${result.travelled} m\n`,
);
await mkdir('reports/bench', { recursive: true });
await Bun.write(`reports/bench/${values.label}.json`, JSON.stringify(result, null, 2));
