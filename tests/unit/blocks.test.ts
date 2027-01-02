import { expect, it, vi } from 'vitest';

import { lots, probes } from '../../scripts/lib/block-fit';
import { measure, type Point } from '../../scripts/lib/outlines';
import { NET } from '../../src/actors/vehicles/road-network';
import blocks from '../../src/assets/blocks.json';
import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { COURSES } from '../../src/game/story';
import { clearance } from '../../src/logic/footprint';
import { clearOfStory } from '../../src/logic/shops';
import { fillBlocks } from '../../src/world/buildings/blocks';
import { buildCity, FOOTPRINTS, type Footprint } from '../../src/world/buildings/city';
import { SITES } from '../../src/world/buildings/kennedy-sites';
import { kennedyTownPool } from '../../src/world/buildings/kennedy-town-pool';
import { yipCheong } from '../../src/world/buildings/yip-cheong';
import { boxes, tri } from '../../src/world/colliders';
import { inBelcherBayPark, road, roadsNear, safeStreet, terrainY, verge } from '../../src/world/layout';
import { fromPraya, onPraya } from '../../src/world/praya';
import { KET_EXITS } from '../../src/world/smithfield';
import { JUNCTIONS } from '../../src/world/streets/junctions';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
vi.mock('../../src/i18n', () => ({ m: {} }));

function lot(rings: Point[][]) {
  return lots({ id: 'site', kind: 'Tower', name: '', base: 0, top: 24, storeys: 8, rings, ...measure(rings) });
}

it('keeps a skewed lot at the survey bearing and centre in either winding', () => {
  const ry = 0.37,
    c = Math.cos(ry),
    s = Math.sin(ry);
  const ring = [
    [-8, -4],
    [8, -4],
    [8, 4],
    [-8, 4],
  ].map(([x, z]) => ({ x: 17 + x * c + z * s, z: 23 - x * s + z * c }));
  for (const shape of [ring, ring.toReversed()]) {
    const [best] = lot([shape]);
    expect(best).toMatchObject({ x: 17, z: 23, w: 16, d: 8 });
    expect(best.ry).toBeCloseTo(ry, 4);
    expect(best.overlap).toBeCloseTo(1);
  }
});
const ring = (x: number, z: number) => [
  { x, z },
  { x: -x, z },
  { x: -x, z: -z },
  { x, z: -z },
];

it('does not fill an enclosed court or a narrow access strip', () => {
  expect(lot([ring(8, 8), ring(2, 2)])).toHaveLength(0);
  expect(lot([ring(0.75, 10)])).toHaveLength(0);
});

it('skips newly occupied plots without adding stale geometry or colliders', () => {
  const scene = new GeometryBuilder(),
    placed: Footprint[] = [];
  const before = boxes.length;
  fillBlocks(scene, placed, () => false);
  expect(placed).toHaveLength(0);
  expect(boxes.length).toBe(before);
  expect(Array.from(scene.drawn())).toHaveLength(0);
});

it('keeps Yip Cheong Building on the uphill side of the tram corner, off all three pavements', () => {
  const houses: Footprint[] = [];
  const start = boxes.length;
  yipCheong(new GeometryBuilder(), houses);
  const [site] = houses;
  expect(site.surveyId).toBe('3196416434T20050430');
  const hill = roadsNear(site.x, site.z, 18).find((r) => r.road.id === 'HIL');
  if (!hill) throw new Error('Missing Hill Road');
  expect(hill.side).toBe(1);
  const walls = boxes.slice(start);
  const top = Math.max(...walls.map((p) => p.y + p.hy));
  const foot = Math.min(...walls.map((p) => p.y - p.hy));
  expect(top - foot).toBeCloseTo(44.4);
  for (const { x, z } of probes(site)) {
    expect(terrainY(x, z)).toBeGreaterThanOrEqual(foot);
    expect(roadsNear(x, z, 16).every((r) => r.d > verge(r.road))).toBe(true);
    expect(clearOfStory(x, z)).toBe(true);
  }
});

buildCity(new GeometryBuilder(), 1);

it('keeps the whole park between Sands Street and Sai Cheung Street North free of housing', () => {
  for (const [x, z] of [
    [-487, -61],
    [-454, -90],
    [-445, -105],
    [-421, -121],
  ]) {
    expect(inBelcherBayPark(x, z), `park at ${x}, ${z}`).toBe(true);
    expect(FOOTPRINTS.some((f) => clearance(f, x, z) < 2)).toBe(false);
  }
  for (const [x, z] of [
    [-414, -146],
    [-381, -165],
    [-434, -70],
    [-511, -35],
  ]) {
    expect(inBelcherBayPark(x, z)).toBe(false);
  }
});

it('keeps the surveyed Kennedy Town lots off the footways and the three station approaches open', () => {
  for (const [name, id, height] of SITES) {
    const plots = FOOTPRINTS.filter((p) => p.surveyId === id);
    expect(plots, name).toHaveLength(1);
    expect(plots[0].h, name).toBe(height);
    for (const p of probes(plots[0])) {
      expect(
        roadsNear(p.x, p.z, 16).every((n) => n.d > verge(n.road)),
        name,
      ).toBe(true);
    }
  }
  for (const [exit, p] of Object.entries(KET_EXITS)) {
    const y = terrainY(p.x, p.z);
    expect(Math.abs(p.y - y), exit).toBeLessThan(0.4);
    const obstacles = boxes.filter((b) => b.y + b.hy > y + 0.3 && b.y - b.hy < y + 2);
    expect(
      obstacles.some((b) => clearance({ ...b, w: 2 * b.hx, d: 2 * b.hz }, p.x, p.z) < 0.8),
      exit,
    ).toBe(false);
  }
});

it('takes traffic down Holland Street from Belcher’s Street to Praya between the surveyed blocks', () => {
  const street = road('HOL');
  const edges = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === street.id);
  expect(edges.length).toBeGreaterThan(0);
  expect(edges.every((e) => e.to > e.from && street.z[e.to] < street.z[e.from])).toBe(true);
  const side = (id: string) => {
    const building = FOOTPRINTS.find((p) => p.surveyId === id);
    if (!building) throw new Error('Missing Holland Street building ' + id);
    for (const p of probes(building))
      expect(
        roadsNear(p.x, p.z, 16).every((n) => n.d > verge(n.road) && (n.road !== street || n.d > 6)),
        id,
      ).toBe(true);
    return fromPraya(building.x, building.z);
  };
  const tai = side('3151216174T20050430'),
    kin = side('3153216151T20050430');
  const a = side('3153716191T20050430'),
    b = side('3155716171T20050430');
  expect(tai.u).toBeLessThan(0);
  expect(kin.u).toBeLessThan(0);
  expect(a.u).toBeGreaterThan(3);
  expect(b.u).toBeGreaterThan(3);
  expect(tai.v).toBeLessThan(kin.v);
  expect(a.v).toBeLessThan(b.v);
});

it('leaves the four light wells and clipped corners open above both Pearl Court podium fronts', () => {
  for (const id of ['3153716191T20050430', '3155716171T20050430']) {
    const tower = FOOTPRINTS.find((p) => p.surveyId === id);
    if (!tower) throw new Error('Missing Pearl Court ' + id);
    const filled = (u: number, v: number) => {
      const c = Math.cos(tower.ry),
        s = Math.sin(tower.ry);
      const x = tower.x + u * c + v * s,
        z = tower.z - u * s + v * c;
      return boxes.some((b) => {
        if (Math.abs(b.y - 32) > b.hy) return false;
        const dx = x - b.x,
          dz = z - b.z;
        return (
          Math.abs(dx * Math.cos(b.ry) - dz * Math.sin(b.ry)) < b.hx &&
          Math.abs(dx * Math.sin(b.ry) + dz * Math.cos(b.ry)) < b.hz
        );
      });
    };
    expect(filled(0, 0)).toBe(true);
    for (const side of [-1, 1]) {
      expect(filled(side * 5.6, 0)).toBe(false);
      expect(filled(side * 5.6, 1.7)).toBe(true);
      expect(filled(0, side * 5.2)).toBe(false);
      expect(filled(1.36, side * 5.2)).toBe(true);
      expect(filled(side * 5, side * 4.5)).toBe(false);
    }
  }
});

function wall(u: number, v: number, eye = 6.35) {
  const { x, z } = onPraya(u, v);
  return boxes.some((b) => {
    const c = Math.cos(b.ry),
      s = Math.sin(b.ry),
      dx = x - b.x,
      dz = z - b.z;
    return Math.abs(b.y - eye) < b.hy && Math.abs(dx * c - dz * s) < b.hx && Math.abs(dx * s + dz * c) < b.hz;
  });
}

it('has a walk-up recess for Block B between Alvy’s and Twelve Flavors on Holland Street', () => {
  // The two shopfronts stay at the building line. Beyond the threshold
  // the paired doors close off the private lobby.
  expect(wall(10.1, 31.62)).toBe(true);
  expect(wall(10.1, 41)).toBe(true);
  for (const v of [35.67, 36.31, 36.95]) {
    expect(wall(10.1, v)).toBe(false);
    expect(wall(11.1, v)).toBe(true);
  }
});

it('faces Hoi Tao with the open hillside, sitting-out area and former Western Fire Station', () => {
  const hoi = FOOTPRINTS.find((f) => f.surveyId === '3160316189T20050430');
  const fire = FOOTPRINTS.find((f) => f.surveyId === '3168716266T20050430');
  if (!hoi || !fire) throw new Error('Missing Belcher’s Street frontage');
  expect(hoi.h).toBeCloseTo(50.9);
  expect(fire.h).toBeCloseTo(16.2);
  for (const site of [hoi, fire]) {
    for (const p of probes(site))
      expect(
        roadsNear(p.x, p.z, 16).every((n) => n.d > verge(n.road)),
        site.surveyId,
      ).toBe(true);
  }
  for (const f of FOOTPRINTS) {
    const { u, v } = fromPraya(f.x, f.z);
    if (u > 8 && u < 92 && v > 46 && v < 79) throw new Error('The wooded slope is occupied at ' + f.x + ', ' + f.z);
  }
});

it('keeps Sai Cheung Street North two-way but only takes cars inland from Praya to Belcher’s Street', () => {
  const street = road('SCH');
  const legs = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === street.id);
  const south = legs.find((e) => e.to === street.n - 1);
  if (!south) throw new Error('Missing turn into Belcher’s Street');
  expect(legs.some((e) => e.to < e.from && e.from > south.from)).toBe(false);
  expect(legs.some((e) => e.to < e.from && e.from === south.from)).toBe(true);
  const j = Math.round((south.from + south.to) / 2);
  const car = safeStreet(street.x[j] - 2 * street.tz[j], street.z[j] + 2 * street.tx[j], true);
  expect(car.heading).toBeCloseTo(Math.atan2(street.tx[j], street.tz[j]));
});

it('recesses the Lung Cheung Garden parking barrier between solid piers on Sai Cheung Street', () => {
  expect(wall(56.8, 22, 5.6)).toBe(false);
  expect(wall(56.8, 18, 5.6)).toBe(true);
  expect(wall(56.8, 26, 5.6)).toBe(true);
  expect(wall(54, 22, 5.6)).toBe(true);
});

it('keeps the tram crossing, Collinson Street and the Westwood frontage on the same coastal plain', () => {
  const col = road('COL'),
    bel = road('BEL');
  expect(Math.max(...col.y) - Math.min(...col.y)).toBeLessThan(1);
  expect(Math.max(...bel.y)).toBeLessThan(6);
  const i = Math.floor(col.n / 2);
  const recovered = safeStreet(col.x[i], col.z[i]);
  expect(Math.hypot(recovered.x - col.x[i], recovered.z - col.z[i])).toBeLessThan(0.1);
  expect(recovered.heading).toBeCloseTo(Math.atan2(col.tx[i], col.tz[i]));
  for (const [x, z] of [
    [-316, -96],
    [-307, -112],
    [-310, -132],
  ])
    expect(terrainY(x, z)).toBeLessThan(6);
  const edges = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === 'COL' || e.road === 'BEL');
  expect(edges.some((e) => e.road === 'COL')).toBe(true);
  expect(edges.every((e) => e.from < e.to)).toBe(true);
  for (const id of [
    '3164316308T20050430',
    '3167116307T20050430',
    '3166816335T20050430',
    '3167416359T20050430',
    '3168516378T20050430',
    '3168416404T20050430',
  ]) {
    const tower = FOOTPRINTS.find((p) => p.surveyId === id);
    if (!tower) throw new Error('Missing survey tower ' + id);
    for (const p of probes(tower))
      expect(
        roadsNear(p.x, p.z, 16).every((n) => n.d > verge(n.road)),
        id,
      ).toBe(true);
  }
});

it('keeps Phase I clear of the tram pavement and the full umbrella route between rings', () => {
  const estate = FOOTPRINTS.filter((f) => f.surveyId === '3189416428P20060312' || f.surveyId === '3189816436T20050430');
  expect(estate).toHaveLength(2);
  const sky = COURSES['sky'];
  for (const site of estate) {
    for (const { x, z } of probes(site)) {
      expect(clearOfStory(x, z)).toBe(true);
      expect(roadsNear(x, z, 16).every((n) => n.d > verge(n.road))).toBe(true);
    }
    for (let i = 1; i < sky.length; i++) {
      const [x, , z] = sky[i - 1];
      const [u, , v] = sky[i];
      const steps = Math.ceil(Math.hypot(u - x, v - z));
      for (let n = 0; n <= steps; n++) {
        const t = n / steps;
        // A glide ring accepts the player up to eleven metres off its centre.
        expect(clearance(site, x + (u - x) * t, z + (v - z) * t)).toBeGreaterThan(11);
      }
    }
  }
});

it('builds each baked plot once, clear of streets and missions and solid to the roof', () => {
  expect(blocks.length).toBeGreaterThan(0);
  for (const b of blocks) {
    const id = b.surveyId;
    expect(
      FOOTPRINTS.filter((f) => f.surveyId === id),
      id,
    ).toHaveLength(1);
    const solids = boxes.filter((p) => p.x === b.x && p.z === b.z);
    expect(Math.max(...solids.map((p) => p.y + p.hy)), id).toBeCloseTo(b.high + b.h);
    expect(Math.min(...solids.map((p) => p.y - p.hy)), id).toBeLessThan(b.low);
    for (const { x, z } of probes(b)) {
      const y = terrainY(x, z);
      if (
        y < b.low ||
        y > b.high ||
        !clearOfStory(x, z) ||
        roadsNear(x, z, 17).some((r) => r.d < verge(r.road)) ||
        roadsNear(x, z, 15, true).some((r) => r.d < r.road.hw)
      )
        throw new Error(`Re-bake ${id}: site changed at ${x}, ${z}`);
    }
  }
});
it('closes the pool shell, including the underside, deck cutout and both end caps', () => {
  const offset = tri.i.length;
  kennedyTownPool(new GeometryBuilder(), []);
  const edges = new Map<string, number>();
  const vertices = tri.i.slice(offset).map((i) => tri.v.slice(i * 3, i * 3 + 3).join(','));
  for (let i = 0; i < vertices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = vertices[i + j],
        b = vertices[i + ((j + 1) % 3)];
      const key = a < b ? a + '|' + b : b + '|' + a;
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  expect(edges.size).toBeGreaterThan(0);
  expect([...edges].filter(([, balance]) => balance !== 0)).toEqual([]);
});

it('joins the eastbound Bonham flyover only at its ends and clears the Hill Road intersection', () => {
  const ramp = road('BOF');
  const joins = JUNCTIONS.filter((j) => j.links.some((l) => l.road === ramp));
  expect(joins.map((j) => j.links.find((l) => l.road !== ramp)?.road.id)).toEqual(['PFL', 'PFL']);
  const spans = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === ramp.id);
  expect(spans).toHaveLength(1);
  expect(ramp.x[spans[0].to]).toBeGreaterThan(ramp.x[spans[0].from]);
  const fork = JUNCTIONS.find((q) => ['PFL', 'HUP', 'PFN'].every((id) => q.links.some((l) => l.road.id === id)));
  if (!fork) throw new Error('Missing St Anthony intersection under Bonham Road');
  const deck = roadsNear(fork.x, fork.z, 5, true).find((n) => n.road === ramp);
  expect((deck?.y ?? -Infinity) - fork.y).toBeGreaterThan(6);
});

it('connects the west end of Third Street to the two-way Pok Fu Lam Road below Bonham', () => {
  for (const other of ['THI', 'WAT']) {
    const links = JUNCTIONS.filter((j) => ['PFN', other].every((id) => j.links.some((l) => l.road.id === id)));
    expect(links, other).toHaveLength(1);
  }
  const route = NET.edges().map((e) => NET.getEdgeAttributes(e));
  const lower = route.filter((e) => e.road === 'PFN');
  expect(lower.some((e) => e.to < e.from)).toBe(true);
  expect(lower.some((e) => e.to > e.from)).toBe(true);
  for (const name of ['HUP', 'THI']) {
    const run = route.filter((e) => e.road === name);
    expect(run.length).toBeGreaterThan(0);
    expect(run.every((e) => e.from < e.to)).toBe(true);
  }
});

it('keeps Sands Street one-way inland and Rock Hill Street one-way westbound', () => {
  const san = road('SAN');
  const sanEdges = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === san.id);
  expect(sanEdges.length).toBeGreaterThan(0);
  expect(sanEdges.every((e) => e.to > e.from && san.z[e.to] > san.z[e.from])).toBe(true);
  const rok = road('ROK');
  const rokEdges = NET.edges()
    .map((id) => NET.getEdgeAttributes(id))
    .filter((e) => e.road === rok.id);
  expect(rokEdges.length).toBeGreaterThan(0);
  expect(rokEdges.every((e) => e.to > e.from && rok.x[e.to] < rok.x[e.from])).toBe(true);
  for (const r of [san, rok]) {
    const j = Math.floor(r.n / 2);
    const car = safeStreet(r.x[j] - 2 * r.tz[j], r.z[j] + 2 * r.tx[j], true);
    expect(car.heading).toBeCloseTo(Math.atan2(r.tx[j], r.tz[j]));
  }
});

it('connects the one-way Kennedy Town loop through Davis and Cadogan streets', () => {
  const streets = NET.edges().map((e) => NET.getEdgeAttributes(e));
  for (const id of ['CAD', 'DVN', 'DVS', 'DVT', 'FOR']) {
    const parts = streets.filter((e) => e.road === id);
    expect(parts.length, id).toBeGreaterThan(0);
    expect(
      parts.every((e) => e.to > e.from),
      id,
    ).toBe(true);
    const r = road(id);
    expect(id === 'FOR' ? Math.sign(r.x[r.n - 1] - r.x[0]) : Math.sign(r.z[r.n - 1] - r.z[0]), id).toBe(
      id === 'DVS' ? 1 : -1,
    );
  }
  const catchick = streets.filter((e) => e.road === 'DVR' && road(e.road).x[e.from] < -535);
  expect(catchick.length).toBeGreaterThan(1);
  expect(catchick.every((e) => e.to > e.from)).toBe(true);
  expect(road('CAD').x[0]).toBeLessThan(-660);
  for (const id of ['BEL', 'FOR', 'DVR'])
    expect(
      JUNCTIONS.some((j) => j.links.some((l) => l.road.id === 'CAD') && j.links.some((l) => l.road.id === id)),
      id,
    ).toBe(true);
});

it('keeps the seaward side of the Des Voeux Road West bend clear beside Kennedy Town Swimming Pool', () => {
  const removed = new Set(['3174916474T20120301', '3171716457T20050430']);
  for (const f of FOOTPRINTS) {
    expect(removed.has(f.surveyId ?? '')).toBe(false);
    const onSeawardBend =
      (f.x > -356 && f.x < -334 && f.z > -225 && f.z < -200) || (f.x > -330 && f.x < -290 && f.z > -275 && f.z < -245);
    expect(onSeawardBend, `unexpected building at ${f.x}, ${f.z}`).toBe(false);
  }
});
