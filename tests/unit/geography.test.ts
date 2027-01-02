import { expect, it, vi } from 'vitest';

import places from '../../references/places.json';
import { toGame } from '../../scripts/lib/references';
import { NET, directions } from '../../src/actors/vehicles/road-network';
import { turns } from '../../src/logic/network';
import { PLACES, placeAt, road, roadName, roadsNear, terrainY } from '../../src/world/layout';
import { JUNCTIONS } from '../../src/world/streets/junctions';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
function place(id: string) {
  const p = PLACES.find((q) => q.id === id);
  if (!p) throw new Error(id);
  return p;
}
it('leaves the open bank above Third Street shallow enough to climb towards Bonham Road', () => {
  const x = -8.8,
    z = -100.6;
  const here = terrainY(x, z);
  const slope = Math.hypot(terrainY(x + 0.1, z) - here, terrainY(x, z + 0.1) - here) / 0.1;
  expect(slope).toBeLessThan(Math.tan(0.95));
});

it('keeps the campus and battery on the surveyed sides of Main Building', () => {
  const main = place('main');
  expect.soft(place('hhy').z, 'Hung Hing Ying to north').toBeLessThan(main.z - 20);
  expect.soft(Math.abs(place('hhy').x - main.x), 'HHY faces entrance').toBeLessThan(15);
  expect.soft(place('library').z, 'Library south').toBeGreaterThan(main.z);
  expect.soft(place('museum').x, 'Museum east').toBeGreaterThan(main.x);
  expect.soft(place('museum').z, 'Museum south').toBeGreaterThan(main.z);
  expect.soft(place('battery').x, 'Battery west').toBeLessThan(main.x);
  expect.soft(place('battery').z, 'Battery south').toBeGreaterThan(main.z);
});
it('names the forecourt after the building whose steps rise from it', () => {
  expect(placeAt(1.5, -61)?.id).toBe('main');
  expect(placeAt(1.5, -65)?.id).toBe('main');
  expect(placeAt(2.5, -66)?.id).toBe('hhy');
});
it('keeps the hilltop and the Pokfield junction on their survey controls', () => {
  const pokfield = road('PKF');
  for (const [name, actual] of [
    ['Pinewood Battery', place('battery')],
    ['Pokfield Road and Pok Fu Lam Road', { x: pokfield.x[pokfield.n - 1], z: pokfield.z[pokfield.n - 1] }],
  ] as const) {
    const control = places.map.points.find((p) => p.name === name);
    if (!control) throw new Error(name);
    const target = toGame(control, places.map);
    expect(Math.hypot(target.x - actual.x, target.z - actual.z), name).toBeLessThan(road('PFL').hw);
  }
});

function crossings(id: string, other: string[]) {
  const r = road(id);
  let last = -1;
  for (const name of other) {
    const i = r.x.findIndex((x, j) =>
      roadsNear(x, r.z[j], 3).some((n) => n.road.id === name && Math.abs(n.y - r.y[j]) < 1),
    );
    expect.soft(i, id + ' meets ' + name + ' in order').toBeGreaterThan(last);
    last = i;
  }
}
it('reaches the junctions in order across town and uphill', () => {
  crossings('DVR', ['SMI', 'NTH', 'SAN', 'HOL', 'SCH', 'COL', 'QRW', 'HIL', 'WHI', 'WAT', 'WES', 'CEN']);
  crossings('QRW', ['DVR', 'BEL', 'HIL', 'WHI', 'WAT', 'WES', 'CEN']);
  crossings('BEL', ['QRW', 'COL', 'SCH', 'HOL', 'SAN', 'NTH', 'SMI']);
  crossings('NTH', ['BEL', 'DVR', 'CRW']);
  crossings('NTS', ['BEL', 'ROK']);
  crossings('SMI', ['CRW', 'DVR', 'BEL', 'ROK', 'FOR', 'PKF', 'PFL']);
  for (const id of ['WAT', 'WES', 'CEN']) crossings(id, ['CRW', 'DVR', 'QRW', 'THI', 'PFL']);
  crossings('THI', ['WAT', 'WES', 'CEN']);
  crossings('HIG', ['WAT', 'WES', 'CEN', 'EAS']);
  expect.soft(road('PKF').z[0], 'Pokfield ends inland').toBeGreaterThan(-190);
});

it('routes uphill along Whitty Street and keeps through traffic out of its northern yard', () => {
  const r = road('WHI');
  const links = NET.edges()
    .map((edge) => NET.getEdgeAttributes(edge))
    .filter((s) => s.road === r.id);
  expect(links).toHaveLength(1);
  const { from, to } = links[0];
  expect(roadsNear(r.x[from], r.z[from], 2).some((n) => n.road.id === 'DVR')).toBe(true);
  expect(roadsNear(r.x[to], r.z[to], 2).some((n) => n.road.id === 'QRW')).toBe(true);
  expect(r.y[to]).toBeGreaterThan(r.y[from]);
  // Interior corners on OSM ways 26409145 and 24210563, either side of the tram line.
  for (const [x, z] of [
    [-84.8, -238.2],
    [-72.4, -195.3],
    [-64.6, -169.3],
  ])
    expect(roadsNear(x, z, r.hw).some((n) => n.road === r)).toBe(true);
});

it('keeps the chase alignment continuous from Bonham Road to Pok Fu Lam Road', () => {
  const r = road('PFL');
  expect(
    roadName(
      r,
      r.x.findIndex((x) => x < 200),
    ),
  ).toMatchObject({ id: 'BON', zh: '般咸道' });
  expect(
    roadName(
      r,
      r.x.findIndex((x) => x < -40),
    ),
  ).toMatchObject({ id: 'PFL', zh: '薄扶林道' });
  expect(directions({ x: 205, y: 40, z: -80 }, { x: -60, y: 46, z: -54 }).every((e) => e.road === 'PFL')).toBe(true);
});
it('changes the surface street name once at the surveyed bend west of Hung Hing Ying', () => {
  // OSM node 499019105 joins ways 23394198 and 84809531 at ground level.
  const corner = toGame({ lat: 22.2847712, lon: 114.1372971 }, places.map);
  const r = road('PFL');
  const splits = Array.from(r.x.keys()).filter((i) => i > 0 && roadName(r, i - 1).id !== roadName(r, i).id);
  expect(splits).toHaveLength(1);
  const [i] = splits;
  expect(Math.hypot(r.x[i] - corner.x, r.z[i] - corner.z)).toBeLessThan(2);
  expect(roadName(r, i - 1)).toMatchObject({ name: 'Bonham Road', zh: '般咸道' });
  expect(roadName(r, i)).toMatchObject({ name: 'Pok Fu Lam Road', zh: '薄扶林道' });
  expect(r.tx[i]).toBeLessThan(0);
  expect(r.tz[i]).toBeGreaterThan(0);
});
it('leaves Centre Street open below Queen’s Road and routes through traffic around the escalators', () => {
  const r = road('CEN');
  const links = NET.edges()
    .map((e) => NET.getEdgeAttributes(e))
    .filter((e) => e.road === r.id);
  expect(links.length).toBeGreaterThan(0);
  expect(Math.max(...links.flatMap((e) => [r.z[e.from], r.z[e.to]]))).toBeLessThan(-221);
  const route = directions({ x: 273, y: 7.4, z: -224 }, { x: 269, y: 39, z: -69 });
  expect(route.some((e) => ['WES', 'WAT', 'EAS'].includes(e.road))).toBe(true);
});
it('joins Pokfield and Smithfield at grade and connects both ends of Water Street', () => {
  crossings('PKF', ['SMI', 'PFL']);
  crossings('SMI', ['CRW', 'DVR', 'BEL', 'ROK', 'PKF', 'PFL']);
  const streets = road('WAT');
  // The surveyed x=45 is halfway between samples on Connaught Road.
  // Follow the same snapped junctions used by the driving graph.
  const points = ['CRW', 'DVR', 'QRW', 'THI', 'HIG', 'PFL'].map((street) => {
    const joint = JUNCTIONS.find((j) => ['WAT', street].every((id) => j.links.some((l) => l.road.id === id)));
    const at = joint?.links.find((l) => l.road === streets);
    if (!joint || !at) throw new Error('Missing Water Street junction at ' + street);
    return { joint, i: at.i };
  });
  expect(points[0].i).toBe(0);
  expect(points[5].i).toBe(streets.n - 1);
  // Water Street is one-way northbound below Third Street and two-way uphill to Bonham/Pok Fu Lam.
  const watEdges = NET.edges()
    .map((e) => NET.getEdgeAttributes(e))
    .filter((s) => s.road === streets.id);
  expect(watEdges.some((s) => s.from === points[0].i && s.to === points[1].i)).toBe(false);
  expect(watEdges.some((s) => s.from === points[3].i && s.to === points[4].i)).toBe(true);
  expect(watEdges.some((s) => s.from === points[4].i && s.to === points[5].i)).toBe(true);
  expect(watEdges.some((s) => s.from === points[5].i && s.to === points[4].i)).toBe(true);
  expect(watEdges.some((s) => s.from === points[4].i && s.to === points[3].i)).toBe(true);
  const path = directions(points[5].joint, points[0].joint).filter((s) => s.length > 0);
  expect(path).toHaveLength(5);
  expect(path.every((s) => s.road === streets.id)).toBe(true);
  const rev = points.toReversed();
  expect(path.map((s) => [s.from, s.to])).toEqual(rev.slice(1).map((p, i) => [rev[i].i, p.i]));
});

it('puts Western Market east of the dried seafood district and carries the tram past Queen Street', () => {
  const market = place('western-market');
  expect(Math.hypot(market.x - 762.7, market.z + 251.2)).toBeLessThan(9);
  for (const [x, z] of [
    [428, -285],
    [488, -281],
    [571, -274],
    [615, -302],
    [681, -296],
    [774, -246],
  ]) {
    expect(
      roadsNear(x, z, 9).some((n) => n.road.id === 'DVR'),
      String(x),
    ).toBe(true);
  }
  for (const [street, way] of [
    ['KOS', 1],
    ['SUT', 1],
    ['QST', 1],
    ['MOR', 1],
    ['CLE', 1],
    ['QRW', -1],
  ] as const) {
    const spans = NET.edges()
      .map((e) => NET.getEdgeAttributes(e))
      .filter((e) => e.road === street);
    expect(spans.length, street).toBeGreaterThan(0);
    expect(
      spans.every((e) => (e.to - e.from) * way > 0),
      street,
    ).toBe(true);
  }
});
it('keeps the Bonham ramp separate from the lower Hill Road bend and connects the tram to Connaught Road', () => {
  const fly = road('BOF');
  expect(Math.abs(fly.x[0] + 68)).toBeLessThan(10);
  expect(roadsNear(-70, -64, 6).some((n) => n.road.id === 'HUP')).toBe(true);
  for (const id of ['KON', 'HIN']) {
    for (const to of ['DVR', 'CRW'])
      expect(JUNCTIONS.some((j) => [id, to].every((code) => j.links.some((l) => l.road.id === code)))).toBe(true);
  }
});

it('sends cars only west along Morrison Street, and trams both ways', () => {
  const r = road('DVR');
  const corner = r.x.findIndex((x, i) => x > 774 && r.z[i] > -250);
  const along = NET.edges().filter((e) => {
    const { road: id, from, to } = NET.getEdgeAttributes(e);
    return id === 'DVR' && (corner - from) * (corner - to) < 0;
  });
  const east = along.find((e) => NET.getEdgeAttribute(e, 'to') > corner) ?? '';
  expect(along).toHaveLength(2);
  expect(NET.inEdges(NET.source(east)).flatMap((e) => turns(NET, e, () => true))).not.toContain(east);
  const spot = (i: number) => ({ x: r.x[i], y: r.y[i], z: r.z[i] });
  const runs = (a: number, b: number) => directions(spot(a), spot(b)).filter((s) => s.road === 'DVR' && s.length > 0);
  expect(runs(corner + 40, corner - 60).some((s) => s.from > corner && s.to < corner)).toBe(true);
  expect(runs(corner - 60, corner + 40).some((s) => s.from < corner && s.to > corner)).toBe(false);
});
