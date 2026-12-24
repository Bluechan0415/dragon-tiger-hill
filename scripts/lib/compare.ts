/** Runs a measurement in one browser or both, several times over, and prints the median and the spread. */
import type { BrowserName } from './game';

export const BROWSER_OPTIONS = {
  browser: { type: 'string', default: 'chromium' },
  runs: { type: 'string', default: '1' },
} as const;

export function browsers(list: string): BrowserName[] {
  return list.split(',').map((name) => {
    if (name === 'chromium' || name === 'firefox') return name;
    throw new Error(`--browser takes chromium, firefox or both with a comma, not ${name}`);
  });
}

export type Numbers = Record<string, number>;

const middle = (sorted: readonly number[]) =>
  ((sorted[Math.floor((sorted.length - 1) / 2)] ?? 0) + (sorted[Math.ceil((sorted.length - 1) / 2)] ?? 0)) / 2;

const show = (n: number) => String(Number(n.toFixed(2)));

/** The browsers take turns, and swap who goes first, so that a busy spell of the computer hits both alike. */
export async function compare(
  names: readonly BrowserName[],
  runs: number,
  measure: (b: BrowserName) => Promise<Numbers>,
) {
  const turns = Array.from({ length: runs }, (_, i) => (i % 2 ? names.toReversed() : names)).flat();
  const results = new Map<BrowserName, Numbers[]>(names.map((name) => [name, []]));
  await turns.reduce(async (before, name) => {
    await before;
    results.get(name)?.push(await measure(name));
  }, Promise.resolve());
  const [first = 'chromium', second] = names;
  const metrics = [...new Set([...results.values()].flat().flatMap((r) => Object.keys(r)))];
  const table = metrics.map((metric) => {
    const cells = names.map((name) => {
      const sorted = (results.get(name) ?? []).flatMap((r) => r[metric] ?? []).toSorted((a, b) => a - b);
      return { count: sorted.length, median: middle(sorted), low: sorted[0] ?? 0, high: sorted.at(-1) ?? 0 };
    });
    return { metric, cells };
  });
  process.stdout.write(
    `\n${''.padEnd(22)}${names.map((n) => n.padEnd(24)).join('')}${second ? `${second}/${first}` : ''}\n`,
  );
  for (const { metric, cells } of table) {
    const [a, b] = cells;
    process.stdout.write(
      `${metric.padEnd(22)}${cells.map((c) => (c.count ? `${show(c.median)} (${show(c.low)}-${show(c.high)})` : 'not available').padEnd(24)).join('')}` +
        `${b?.count && a?.median ? (b.median / a.median).toFixed(2) : ''}\n`,
    );
  }
  return table;
}
