/**
 * Photographs a list of places in one browser session and puts them on one contact sheet.
 *
 *   bun run tour                                         every named place, phone tier
 *   bun run tour --tier high --spots street,campus --minutes 1200 --storm 0.6
 *   bun run tour --spots "98,55.3,-40,0;60,12.4,-187,1.57" --page old.html --out reports/before.jpg
 */
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { openGame, SPOTS } from './lib/game';

const { values } = parseArgs({
  options: {
    spots: { type: 'string', default: Object.keys(SPOTS).join(',') },
    page: { type: 'string', default: 'dist/index.html' },
    tier: { type: 'string', default: 'medium' },
    size: { type: 'string', default: '844x390' },
    dpr: { type: 'string', default: '1' },
    minutes: { type: 'string' },
    storm: { type: 'string' },
    columns: { type: 'string', default: '2' },
    out: { type: 'string', default: 'reports/tour.jpg' },
  },
});
const places = values.spots.includes(';') || /^-?\d/.test(values.spots)
  ? values.spots.split(';').map((s) => s.split(',').map(Number))
  : values.spots.split(',').map((name) => [...(SPOTS[name] ?? SPOTS['street'])]);
const game = await openGame({ page: values.page, tier: values.tier, size: values.size, dpr: Number(values.dpr) });
const shots: Buffer[] = [];
for (const [x, y, z, heading] of places) {
  await game.stand(
    [x, y, z, heading],
    values.minutes ? Number(values.minutes) : undefined,
    values.storm ? Number(values.storm) : undefined,
  );
  shots.push(await game.picture());
}
const [width, height] = values.size.split('x').map(Number);
const columns = Math.min(Number(values.columns), shots.length);
await mkdir(dirname(values.out), { recursive: true });
await sharp({
  create: {
    width: columns * width,
    height: Math.ceil(shots.length / columns) * height,
    channels: 3,
    background: '#000',
  },
})
  .composite(
    await Promise.all(
      shots.map(async (s, i) => ({
        input: await sharp(s).resize(width, height).toBuffer(),
        left: (i % columns) * width,
        top: Math.floor(i / columns) * height,
      })),
    ),
  )
  .jpeg({ quality: 86 })
  .toFile(values.out);
for (const c of new Set(game.complaints)) process.stderr.write(`${c}\n`);
await game.close();
