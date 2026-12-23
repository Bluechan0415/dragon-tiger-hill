/**
 * Photographs a list of places in one browser session and puts them on one contact sheet.
 *
 *   bun run tour                                         every named place, phone tier
 *   bun run tour --tier high --spots street,campus --minutes 1200 --storm 0.6
 *   bun run tour --spots "98,55.3,-40,0;60,12.4,-187,1.57" --page old.html --out reports/before.jpg
 */
import { parseArgs } from 'node:util';

import { openGame, SPOTS } from './lib/game';
import { contactSheet } from './lib/sheet';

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
const listed = values.spots.includes(';') || /^-?\d/.test(values.spots);
const places: readonly (readonly number[])[] = listed
  ? values.spots.split(';').map((s) => s.split(',').map(Number))
  : values.spots.split(',').map((name) => SPOTS[name] ?? SPOTS['street']);
const game = await openGame({ page: values.page, tier: values.tier, size: values.size, dpr: Number(values.dpr) });
const shots = await Array.fromAsync(places, async ([x, y, z, heading]) => {
  await game.stand(
    [x, y, z, heading],
    values.minutes ? Number(values.minutes) : undefined,
    values.storm ? Number(values.storm) : undefined,
  );
  return game.picture();
});
const [width, height] = values.size.split('x').map(Number);
await contactSheet(
  values.out,
  shots.map((image) => ({ image })),
  [width, height],
  Number(values.columns),
);
for (const c of new Set(game.complaints)) process.stderr.write(`${c}\n`);
await game.close();
