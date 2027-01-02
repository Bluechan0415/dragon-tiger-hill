/**
 * Plots health regeneration, using `mend` from the game. Writes reports/plots/healing.svg and .png.
 * Usage: bun run plot:healing [health to start from, 10 by default]
 */
import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';
import { z } from 'zod';

import { mend } from '../../src/logic/vitals';

const from = z.coerce
  .number()
  .min(1)
  .max(90)
  .parse(process.argv[2] ?? 10);
const OUT = 'reports/plots/healing';
const INK = '#1c1c1a';
const DIM = '#62625e';
const LINE = '#e8e8e5';
const BLUE = '#257de0';

const marks = Array.from({ length: 10 }, (_, i) => (i + 1) * 10).filter((health) => health > from);
/** Health for each frame after the last wound, until it is full. */
function heal(fighting: boolean) {
  const curve = [from];
  for (let health = from; health < 100; curve.push(health)) health = mend(health, curve.length / 60, 1 / 60, fighting);
  return curve;
}
const reached = (curve: number[], health: number) => curve.findIndex((h) => h >= health) / 60;
/** Health a second at full rate. Just below the mark, as nothing is added at 100. */
const rate = (health: number) => (mend(health - 0.01, 99, 0.01, false) - (health - 0.01)) / 0.01;

const calm = heal(false);
const fight = heal(true);
const wait = calm.findIndex((h) => h > from) / 60;
const end = calm.length / 60;
const plot = { left: 46, right: 702, top: 62, bottom: 340 };
const x = (seconds: number) => plot.left + (seconds / end) * (plot.right - plot.left);
const y = (health: number) => plot.bottom - (health / 100) * (plot.bottom - plot.top);

const text = (at: [number, number], words: string, { size = 14, fill = DIM, anchor = 'start', weight = 500 } = {}) =>
  `<text x="${at[0].toFixed(1)}" y="${at[1].toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${words}</text>`;
const rule = (height: number, left = plot.left, colour = LINE) =>
  `<path d="M${left} ${height}H${plot.right}" stroke="${colour}"/>`;

const path = calm.map((health, i) => `${x(i / 60).toFixed(1)} ${y(health).toFixed(1)}`).join('L');
/** Every multiple of `step` from 0 up to `most`. */
const steps = (step: number, most: number) => Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step);
/** Lines both ways, `step` seconds and `step` health apart. */
const grid = (step: number, colour: string) =>
  `<path d="${steps(step, 100)
    .map((h) => `M${plot.left} ${y(h).toFixed(1)}H${plot.right}`)
    .join('')}${steps(step, end)
    .map((t) => `M${x(t).toFixed(1)} ${plot.top}V${plot.bottom}`)
    .join('')}" stroke="${colour}" stroke-width=".8"/>`;
const graph = [
  `<rect x="${plot.left}" y="${plot.top}" width="${x(wait) - plot.left}" height="${plot.bottom - plot.top}" fill="#f0f0ed"/>`,
  `<path d="M${path}V${plot.bottom}H${plot.left}Z" fill="${BLUE}" fill-opacity=".09"/>`,
  grid(2, '#dfe3e7'),
  grid(10, '#aab1b8'),
  ...steps(10, 100).map((h) => text([plot.left - 8, y(h) + 4], `${h}`, { size: 13, anchor: 'end' })),
  ...steps(10, end).map((t) => text([x(t), plot.bottom + 17], `${t}`, { size: 13, anchor: 'middle' })),
  text([(plot.left + plot.right) / 2, plot.bottom + 34], 'Time since last damage (s)', { anchor: 'middle' }),
  `<path d="M${path}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-linejoin="round"/>`,
  ...marks.map((health) => {
    const seconds = reached(calm, health);
    const label = `${seconds.toFixed(1)} s`;
    const at: [number, number] = health === 100 ? [plot.right, y(health) - 11] : [x(seconds) + 9, y(health) + 15];
    return (
      `<circle cx="${x(seconds).toFixed(1)}" cy="${y(health)}" r="5" fill="${BLUE}" stroke="#fff" stroke-width="2"/>` +
      text(at, label, { fill: INK, anchor: health === 100 ? 'end' : 'start' })
    );
  }),
];

const rows: [string, string[]][] = [
  ['Health (HP)', marks.map(String)],
  ['Time, out of combat (s)', marks.map((health) => reached(calm, health).toFixed(1))],
  ['Time, in combat (s)', marks.map((health) => reached(fight, health).toFixed(1))],
  ['Rate (HP/s)', marks.map((health) => rate(health).toFixed(2))],
];
const table = rows.flatMap(([name, cells], i) => {
  const height = 412 + i * 34;
  const weight = i ? 500 : 600;
  return [
    text([18, height], name, { fill: i ? DIM : INK, weight }),
    ...cells.map((cell, k) =>
      text([plot.right - (cells.length - 1 - k) * 56, height], cell, { fill: INK, anchor: 'end', weight }),
    ),
    i < rows.length - 1 ? rule(height + 12, 18, i ? LINE : '#b9b9b4') : '',
  ];
});

/** The font of the game, carried inside the picture. */
const faces = await Promise.all(
  [500, 600].map(async (weight) => {
    const font = Buffer.from(await Bun.file(`src/assets/fonts/barlow-${weight}.woff2`).arrayBuffer()).toString(
      'base64',
    );
    return `@font-face{font-family:'Barlow Semi Condensed';font-weight:${weight};src:url(data:font/woff2;base64,${font})}`;
  }),
);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 530" width="720" height="530" font-family="Barlow Semi Condensed">
<style>${faces.join('')}</style>
<rect width="720" height="530" fill="#fff"/>
${[
  text([plot.left, 30], `Health regeneration from ${from} HP`, { size: 19, fill: INK, weight: 600 }),
  ...graph,
  text([plot.left, plot.top - 8], `${wait.toFixed(0)} s delay`, { size: 13 }),
  ...table,
].join('\n')}
</svg>
`;
await mkdir('reports/plots', { recursive: true });
await Bun.write(`${OUT}.svg`, svg);
const browser = await chromium.launch({ executablePath: process.env['CHROMIUM_PATH'] || undefined });
const page = await browser.newPage({ viewport: { width: 720, height: 530 }, deviceScaleFactor: 8 / 3 });
await page.setContent(`<body style="margin:0">${svg}`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${OUT}.png` });
await browser.close();
process.stdout.write(
  `${rows.map(([name, cells]) => `${name.padEnd(26)}${cells.map((c) => c.padStart(6)).join('')}`).join('\n')}\n${OUT}.png\n`,
);
