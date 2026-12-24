/**
 * Watches the crowd outside the Main Building for a minute of game time and fails if anyone teleports, stands in a
 * wall, or keeps pacing over the same few metres.
 *
 *   bun run crowd
 */
import { openGame, SPOTS } from './lib/game';

const game = await openGame({ size: '320x180' });
await game.stand(SPOTS['campus'], 900);
const report = await game.page.evaluate(() => {
  const { game: g } = window;
  const trails = new Map<
    object,
    { last: { x: number; y: number; z: number }; walked: number; places: Set<string>; ticks: number }
  >();
  let [jumps, longest, lost] = [0, 0, 0];
  const began = performance.now();
  for (let frame = 0; frame < 3600; frame++) {
    g.tick(1 / 60);
    for (const w of g.crowd.walks) {
      const { x, y, z } = w.person.root.position;
      const seen = trails.get(w);
      if (!seen) {
        trails.set(w, { last: { x, y, z }, walked: 0, places: new Set(), ticks: 0 });
        continue;
      }
      const step = Math.hypot(x - seen.last.x, y - seen.last.y, z - seen.last.z);
      longest = Math.max(longest, step);
      if (step > 0.25) jumps += 1;
      if (frame % 60 === 0 && !g.navigation.stand({ x, y, z })) lost += 1;
      seen.walked += step;
      seen.ticks += 1;
      seen.places.add(`${Math.round(x / 3)},${Math.round(z / 3)}`);
      seen.last = { x, y, z };
    }
  }
  const pacing = [...trails.values()].filter((t) => t.walked > 45 && t.places.size < 5).length;
  return { people: trails.size, jumps, longest, lost, pacing, ms: (performance.now() - began) / 3600 };
});
process.stdout.write(
  `${report.people} people over 60 s: ${report.jumps} jumps (longest step ${report.longest.toFixed(3)} m), ` +
    `${report.lost} off the walkable ground, ${report.pacing} pacing on the spot, ${report.ms.toFixed(2)} ms a tick\n`,
);
await game.close();
if (report.people < 10) process.stdout.write('too few people to judge\n');
if (report.people < 10 || report.jumps + report.lost + report.pacing > 0) process.exitCode = 1;
