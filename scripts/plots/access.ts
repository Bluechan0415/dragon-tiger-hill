/**
 * Plots how far it is on foot to the nearest gun dealer, clinic and place to rob, and suggests where a new one helps most.
 * Writes reports/plots/access.svg and .png. It reads the last build.
 * Usage: bun run plot:access [how many more dealers, clinics and places to rob to suggest, 0 0 0 by default]
 */
import { z } from 'zod';

import { clearOfStory } from '../../src/logic/shops';
import { BOUNDS, closed, groundY, ROADS, roadsNear, verge } from '../../src/world/layout';
import { openGame } from '../lib/game';
import { picture } from '../lib/plot';
import { type Foot, type Point, spreadOf, walkingMap } from '../lib/walking';

const count = z.coerce.number().int().min(0).max(20).default(0);
const [dealer, clinic, shop] = z.tuple([count, count, count]).parse([2, 3, 4].map((i) => process.argv[i]));
const more = { dealer, clinic, shop };
const OUT = 'reports/plots/access';
const CAFE = { x: 60, y: 12.2, z: -199 };
/** Metres between the points people start from, which are on and beside the streets. */
const GAP = 14;
const BESIDE = 30;
/** Metres a new counter keeps from any other, so that one street does not get them all. */
const APART = 30;
const KINDS = {
  dealer: { title: 'Gun dealers', colour: '#8a3ffc' },
  clinic: { title: 'Clinics', colour: '#00857a' },
  shop: { title: 'Places to rob', colour: '#c43d2f' },
} as const;
type Kind = keyof typeof KINDS;
const kinds: Kind[] = ['dealer', 'clinic', 'shop'];

interface Spot extends Point {
  ry: number;
}
/** Every few metres along the back of each pavement, turned to the road. */
const pavement = ROADS.filter((r) => !r.elevated && r.walk >= 2).flatMap((r) =>
  Array.from({ length: Math.floor(r.n / 4) }, (_, n) => n * 4).flatMap((i) =>
    [1, -1].map((side): Spot => {
      const out = verge(r) - 0.35;
      const [nx, nz] = [-r.tz[i] * side, r.tx[i] * side];
      const [x, zz] = [r.x[i] + nx * out, r.z[i] + nz * out];
      return { x, y: groundY(x, zz), z: zz, ry: Math.atan2(-nx, -nz) };
    }),
  ),
);
const clearOfRoads = ({ x, z: zz }: Spot) =>
  closed(x, zz) < -15 && clearOfStory(x, zz) && roadsNear(x, zz, 12).every((n) => n.d > n.road.hw + 0.5);

const game = await openGame({ title: true });
const { places, free } = await game.page.evaluate((spots) => {
  const { businesses, physics } = window.game;
  const { castWorld, fronts, TRAM_STOPS, tramPlatform } = window.streets;
  const platforms = TRAM_STOPS.flatMap((s) => [tramPlatform(s, 1), tramPlatform(s, -1)]);
  /** Whether nothing solid stands where the counter, its roof and the customer would. */
  const empty = ({ x, y, z: zz, ry }: (typeof spots)[number]) => {
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    const at = (right: number, up: number, ahead: number) => ({
      x: x + c * right + s * ahead,
      y: y + up,
      z: zz - s * right + c * ahead,
    });
    const along = { x: c, y: 0, z: -s };
    const ahead = { x: s, y: 0, z: c };
    return (
      [0.5, 1.2, 2.4, 2.9].every((up) =>
        [-0.25, 0.1, 0.45].every((d) => castWorld(physics, at(-1.1, up, d), along, 2.2) === null),
      ) &&
      [-1, 0, 1].every((r) => castWorld(physics, at(r, 1, 0), ahead, 1.6) === null) &&
      [-1, 1].every((r) => castWorld(physics, at(r, 3, 0.1), { x: 0, y: -1, z: 0 }, 2.5) === null)
    );
  };
  return {
    places: businesses.places.map(({ id, trade, x, y, z: pz, ry }) => ({ id, trade, x, y, z: pz, ry })),
    free: spots.filter(
      (p) =>
        empty(p) &&
        fronts.every((f) => Math.hypot(p.x - f.x, p.z - f.z) > 5) &&
        platforms.every((f) => Math.hypot(p.x - f.x, p.z - f.z) > 9),
    ),
  };
}, pavement.filter(clearOfRoads));
await game.close();

const map = await walkingMap(CAFE);
const starts = map.spread(GAP).filter((p) => closed(p.x, p.z) < 0 && roadsNear(p.x, p.z, BESIDE).length > 0);
const reach = (from: Foot) => {
  const far = map.ways([from]);
  return Float32Array.from(starts, far);
};
const stand = (p: Point, ry = 0) => map.foot({ x: p.x + Math.sin(ry), y: p.y, z: p.z + Math.cos(ry) });
const options = free.flatMap((spot) => {
  const foot = stand(spot, spot.ry);
  return foot && map.reaches(foot) ? [{ ...spot, far: reach(foot) }] : [];
});

/** What a set of distances costs: long walks count far more than short ones. */
const cost = (near: Float32Array) => near.reduce((sum, d) => sum + Math.min(d, 1500) ** 2, 0);
const closer = (sets: readonly Float32Array[]) => {
  const near = new Float32Array(starts.length).fill(Infinity);
  for (const set of sets) for (let i = 0; i < near.length; i++) if (set[i] < near[i]) near[i] = set[i];
  return near;
};
const taken: Point[] = [...places];
const say = (near: Float32Array) => {
  const { median, p90, worst } = spreadOf([...near]);
  return `middle ${median} m, 90 % within ${p90} m, farthest ${worst} m`;
};
const print = (line: string) => process.stdout.write(`${line}\n`);
print(`${starts.length} starting points, ${options.length} free places on the pavements`);

const results = kinds.map((kind) => {
  const now = places
    .filter((p) => p.trade === kind)
    .flatMap((p) => {
      const foot = stand(p, p.ry);
      if (!foot || !map.reaches(foot)) print(`${p.id} is off the walking map`);
      return foot ? [{ ...p, far: reach(foot) }] : [];
    });
  const fixed = closer(now.map((p) => p.far));
  print(`\n${KINDS[kind].title}: ${now.length} now, ${say(fixed)}`);
  const chosen: typeof options = [];
  const allowed = (o: Point, rest: readonly Point[]) =>
    [...taken, ...rest].every((t) => Math.hypot(t.x - o.x, t.z - o.z) > APART);
  const best = (rest: typeof options) => {
    const near = closer([fixed, ...rest.map((o) => o.far)]);
    return options
      .filter((o) => allowed(o, rest))
      .reduce((a, b) => (cost(closer([near, a.far])) <= cost(closer([near, b.far])) ? a : b));
  };
  for (let n = 1; n <= more[kind]; n++) {
    chosen.push(best(chosen));
    // each of them moves while the others stay, until nobody gains by it
    for (let moved = true, round = 0; moved && round < 6; round++) {
      moved = false;
      for (let i = 0; i < chosen.length; i++) {
        const better = best(chosen.toSpliced(i, 1));
        moved ||= better !== chosen[i];
        chosen[i] = better;
      }
    }
    print(`  ${n} more: ${say(closer([fixed, ...chosen.map((o) => o.far)]))}`);
  }
  for (const { x, y, z: zz, ry } of chosen)
    print(
      `    ${x.toFixed(1)}, ${y.toFixed(1)}, ${zz.toFixed(1)} facing ${ry.toFixed(2)} on ${roadsNear(x, zz, 15)[0].road.name}`,
    );
  taken.push(...chosen);
  return { kind, now, chosen, near: closer([fixed, ...chosen.map((o) => o.far)]) };
});

/** Metres on foot, nearest first, and the blue for each: the darker, the farther. */
const STEPS = [
  [100, '#cfe3fa'],
  [200, '#9cc5f3'],
  [300, '#5f9fe8'],
  [400, '#2b6fc2'],
  [Infinity, '#123a6b'],
] as const;
const shade = (d: number) => STEPS.find(([most]) => d <= most)?.[1];
const [WIDE, TALL, TOP] = [1040, 470, 60];
const scale = WIDE / (BOUNDS.maxX - BOUNDS.minX);
const px = (v: number) => ((v - BOUNDS.minX) * scale).toFixed(1);
const pz = (v: number) => ((v - BOUNDS.minZ) * scale).toFixed(1);
const streets = ROADS.map(
  (r) => `<path d="M${Array.from({ length: r.n }, (_, i) => `${px(r.x[i])} ${pz(r.z[i])}`).join('L')}"/>`,
).join('');
const pin = ({ x, z: zz }: Point, colour: string, fill: string) =>
  `<circle cx="${px(x)}" cy="${pz(zz)}" r="8" fill="${fill}" stroke="${colour}" stroke-width="3"/>`;
const panels = results.map(({ kind, now, chosen, near }, n) => {
  const { title, colour } = KINDS[kind];
  const { median, p90 } = spreadOf([...near]);
  return `<g transform="translate(20 ${TOP + n * (TALL + 50)})">
<text y="-14" font-size="22" font-weight="600" fill="#1c1c1a">${title}: ${now.length + chosen.length}</text>
<text x="${WIDE}" y="-14" font-size="18" fill="#62625e" text-anchor="end">Median ${median} m, 90th percentile ${p90} m</text>
<g fill="none" stroke="#dcdcd7" stroke-width="5">${streets}</g>
${starts.map((p, i) => `<circle cx="${px(p.x)}" cy="${pz(p.z)}" r="3.4" fill="${shade(near[i])}"/>`).join('')}
${now.map((p) => pin(p, '#fff', colour)).join('')}${chosen.map((p) => pin(p, colour, '#fff')).join('')}
</g>`;
});
const height = TOP + 3 * (TALL + 50) + 20;
const key = STEPS.map(([most, colour], i) => {
  const label = Number.isFinite(most) ? `up to ${most} m` : 'farther';
  return `<circle cx="${30 + i * 130}" cy="${height - 24}" r="7" fill="${colour}"/><text x="${44 + i * 130}" y="${height - 18}" font-size="17" fill="#62625e">${label}</text>`;
}).join('');
const body = `<rect width="${WIDE + 40}" height="${height}" fill="#fff"/>${panels.join('\n')}${key}
<text x="${WIDE + 20}" y="${height - 18}" font-size="17" fill="#62625e" text-anchor="end">Walking distance to the nearest one</text>`;
await picture(OUT, WIDE + 40, height, body);
print(`\n${OUT}.png`);
