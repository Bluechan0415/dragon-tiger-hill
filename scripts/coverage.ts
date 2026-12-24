/**
 * Measures how much of each part of the game the tests run, and writes the numbers as badges.
 * Needs `bun run test` and browser tests with COVERAGE=1 first. `bun run coverage [folder]`.
 */
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

import { eachMapping, TraceMap } from '@jridgewell/trace-mapping';
import { $ } from 'bun';

import { scriptId } from './lib/coverage';

const out = process.argv[2] ?? 'reports/badges';
const AREAS = {
  logic: 'rules',
  actors: 'people and vehicles',
  world: 'world',
  systems: 'systems',
  ui: 'interface',
  core: 'rendering core',
  game: 'game loop',
  state: 'state',
};
// The same build as the tested page, byte for byte, with a map beside it. The map is never in an uploaded folder.
const build = 'reports/coverage-build';
/** A path of the unit report, which is absolute, or of the source map, which starts from the build folder. */
const name = (path: string) => relative('src', resolve(build, path)).replaceAll('\\', '/');
await $`bunx vite build --sourcemap hidden --outDir ${build}`.quiet();
const html = await readFile(join(build, 'index.html'), 'utf8');
const script = /<script type="module" crossorigin>([\s\S]*?)<\/script>/u.exec(html)?.[1];
if (!script) throw new Error('No script in the page');
const mapFile = (await readdir(build)).find((file) => file.endsWith('.js.map'));
if (!mapFile) throw new Error('No source map beside the page');

const id = scriptId(script);
const runs = (await readdir('reports/v8')).filter((file) => file.startsWith(id));
if (runs.length === 0) throw new Error(`No browser run of this build (${id}). Build, then test with COVERAGE=1.`);
const ran = new Uint8Array(script.length);
for (const run of await Promise.all(runs.map((file) => readFile(join('reports/v8', file))))) {
  for (const [i, byte] of gunzipSync(run).entries()) if (byte) ran[i] = 1;
}

/** For each file in the page: the lines the build kept, and whether any of their code ran in a browser. */
const browser = new Map<string, Map<number, boolean>>();
const starts = [0];
for (let i = script.indexOf('\n'); i >= 0; i = script.indexOf('\n', i + 1)) starts.push(i + 1);
const map = new TraceMap(await readFile(join(build, mapFile), 'utf8'));
eachMapping(map, ({ generatedLine, generatedColumn, source, originalLine }) => {
  if (source === null) return;
  const file = name(source);
  const lines = browser.get(file) ?? new Map<number, boolean>();
  browser.set(file, lines);
  const hit = ran[(starts[generatedLine - 1] ?? 0) + generatedColumn] === 1;
  lines.set(originalLine, hit || lines.get(originalLine) === true);
});

interface FileCoverage {
  statementMap: Record<string, { start: { line: number } }>;
  s: Record<string, number>;
}
const unit: Record<string, FileCoverage> = JSON.parse(await readFile('reports/coverage/coverage-final.json', 'utf8'));
const sum = () => ({ covered: 0, total: 0 });
const merged = new Map(Object.keys(AREAS).map((area) => [area, sum()]));
const rulesByUnit = sum();
for (const [path, { statementMap, s }] of Object.entries(unit)) {
  const file = name(path);
  const area = file.split('/')[0] ?? '';
  const total = merged.get(area);
  if (!total) continue;
  const lines = new Map<number, boolean>();
  for (const [key, { start }] of Object.entries(statementMap)) {
    lines.set(start.line, (s[key] ?? 0) > 0 || lines.get(start.line) === true);
  }
  const page = browser.get(file);
  for (const [line, byUnit] of lines) {
    if (area === 'logic') {
      rulesByUnit.total += 1;
      rulesByUnit.covered += Number(byUnit);
    }
    // a line the minifier folded away cannot be seen in the browser, so it only counts if a unit test ran it
    if (!byUnit && page && !page.has(line)) continue;
    total.total += 1;
    total.covered += Number(byUnit || page?.get(line) === true);
  }
}

const percent = ({ covered, total }: { covered: number; total: number }) => Math.floor((1000 * covered) / total) / 10;
/** The one scale of every badge, also in docs/quality.md. */
const colour = (value: number) =>
  (
    [
      [90, 'brightgreen'],
      [75, 'green'],
      [60, 'yellowgreen'],
      [40, 'yellow'],
      [20, 'orange'],
    ] as const
  ).find(([least]) => value >= least)?.[1] ?? 'red';

const numbers: Record<string, { label: string; percent: number; covered: number; total: number }> = {
  unit: { label: 'unit coverage', ...rulesByUnit, percent: percent(rulesByUnit) },
};
const mutationReport = 'reports/mutation/mutation.json';
if (existsSync(mutationReport)) {
  const report: { files: Record<string, { mutants: { status: string }[] }> } = JSON.parse(
    await readFile(mutationReport, 'utf8'),
  );
  const mutants = Object.values(report.files).flatMap((f) => f.mutants);
  const count = (...statuses: string[]) => mutants.filter((m) => statuses.includes(m.status)).length;
  const killed = count('Killed', 'Timeout');
  const score = { covered: killed, total: killed + count('Survived', 'NoCoverage') };
  numbers['mutation'] = { label: 'mutation score', ...score, percent: percent(score) };
}
for (const [area, label] of Object.entries(AREAS)) {
  const total = merged.get(area) ?? sum();
  numbers[area] = { label, ...total, percent: percent(total) };
}

await mkdir(out, { recursive: true });
await writeFile(join(out, 'summary.json'), JSON.stringify(numbers, null, 2));
await Promise.all(
  Object.entries(numbers).map(([key, { label, percent: value }]) =>
    writeFile(
      join(out, `${key}.json`),
      JSON.stringify({ schemaVersion: 1, label, message: `${value}%`, color: colour(value) }),
    ),
  ),
);
const table = [
  '| Measure | Percent | Lines or mutants |',
  '| --- | --- | --- |',
  ...Object.values(numbers).map((n) => `| ${n.label} | ${n.percent}% | ${n.covered} of ${n.total} |`),
  '',
].join('\n');
process.stdout.write(table);
if (process.env['GITHUB_STEP_SUMMARY']) await appendFile(process.env['GITHUB_STEP_SUMMARY'], table);
