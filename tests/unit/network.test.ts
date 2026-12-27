import { describe, expect, it } from 'vitest';

import { buildNetwork, route, turns } from '../../src/logic/network';

/**
 * a and b are joined by a short road and a long one. b also has a one-way street to c, and `lane` ends in a dead end.
 */
const roads = [
  { id: 'short', n: 51, step: 2 },
  { id: 'long', n: 201, step: 2 },
  { id: 'oneway', n: 51, step: 2, oneWay: true },
  { id: 'lane', n: 51, step: 2 },
];
const junctions = [
  {
    id: 'b',
    x: 100,
    z: 0,
    stops: [
      { road: 'short', i: 50 },
      { road: 'long', i: 200 },
      { road: 'oneway', i: 0 },
    ],
  },
  {
    id: 'a',
    x: 0,
    z: 0,
    stops: [
      { road: 'short', i: 0 },
      { road: 'long', i: 0 },
      { road: 'lane', i: 0 },
    ],
  },
  { id: 'c', x: 100, z: 100, stops: [{ road: 'oneway', i: 50 }] },
];
const g = buildNetwork(roads, junctions, (road, i) => ({ x: road === 'lane' ? -i * 2 : 0, z: 0 }));

/** One road, with its only junction at sample `i`. */
const at = (i: number) =>
  buildNetwork([{ id: 'r', n: 51, step: 2 }], [{ id: 'j', x: 0, z: 0, stops: [{ road: 'r', i }] }], () => ({
    x: 0,
    z: 0,
  }));

describe('network', () => {
  it('joins junctions in both directions unless the street is one-way', () => {
    expect(g.hasDirectedEdge('a', 'b')).toBe(true);
    expect(g.hasDirectedEdge('b', 'a')).toBe(true);
    expect(g.hasDirectedEdge('b', 'c')).toBe(true);
    expect(g.hasDirectedEdge('c', 'b')).toBe(false);
  });
  it('keeps the road, sample range and length on each stretch', () => {
    expect(g.getEdgeAttributes('b', 'a')).toEqual({ road: 'short', from: 50, to: 0, length: 100 });
    expect(g.getEdgeAttributes('a', 'b')).toEqual({ road: 'short', from: 0, to: 50, length: 100 });
  });
  it('closes loose ends with a dead-end node', () => {
    expect(g.getNodeAttributes('lane:50')).toEqual({ x: -100, z: 0, open: false });
    expect(g.getNodeAttribute('a', 'open')).toBe(true);
    expect(g.order).toBe(4);
  });
  it('adds a node at the start of a road when only its end meets a junction', () => {
    const h = buildNetwork(
      [{ id: 'r', n: 51, step: 2 }],
      [{ id: 'j', x: 0, z: 0, stops: [{ road: 'r', i: 50 }] }],
      () => ({
        x: 1,
        z: 2,
      }),
    );
    expect(h.getNodeAttributes('r:0')).toEqual({ x: 1, z: 2, open: false });
    expect(h.getEdgeAttributes('r:0', 'j')).toMatchObject({ from: 0, to: 50 });
  });
  it('treats a junction within 12 metres of the end as the end', () => {
    expect(at(5).hasNode('r:0')).toBe(false);
    expect(at(6).hasNode('r:0')).toBe(true);
  });
});

describe('driving', () => {
  it('offers onward turns without U-turns or forbidden streets', () => {
    const edge = g.directedEdge('a', 'b') ?? '';
    expect(turns(g, edge, () => true).map((e) => g.target(e))).toEqual(['c']);
    expect(turns(g, edge, (r) => r !== 'oneway')).toEqual([]);
  });
  it('starts and stops part of the way along a street', () => {
    expect(route(g, { road: 'short', i: 20 }, { road: 'oneway', i: 10 })).toEqual([
      { road: 'short', from: 20, to: 50, length: 60 },
      { road: 'oneway', from: 0, to: 10, length: 20 },
    ]);
  });
  it('stays on one street when both spots are on it, whichever way round', () => {
    expect(route(g, { road: 'short', i: 5 }, { road: 'short', i: 45 })).toEqual([
      { road: 'short', from: 5, to: 45, length: 80 },
    ]);
    expect(route(g, { road: 'short', i: 45 }, { road: 'short', i: 5 })).toEqual([
      { road: 'short', from: 45, to: 5, length: 80 },
    ]);
  });
  it('drives through a street in the middle', () => {
    const drive = route(g, { road: 'lane', i: 10 }, { road: 'oneway', i: 50 });
    expect(drive.map((s) => [s.road, s.from, s.to])).toEqual([
      ['lane', 10, 0],
      ['short', 0, 50],
      ['oneway', 0, 50],
    ]);
  });
  it('gives up when a one-way street leaves no way back', () => {
    expect(route(g, { road: 'oneway', i: 25 }, { road: 'short', i: 10 })).toEqual([]);
    expect(route(g, { road: 'nowhere', i: 0 }, { road: 'short', i: 10 })).toEqual([]);
  });
  it('takes the shorter way round', () => {
    const h = buildNetwork(
      [
        { id: 'direct', n: 301, step: 2 },
        { id: 'p', n: 51, step: 2 },
        { id: 'q', n: 51, step: 2 },
      ],
      [
        {
          id: 's',
          x: 0,
          z: 0,
          stops: [
            { road: 'direct', i: 0 },
            { road: 'p', i: 0 },
          ],
        },
        {
          id: 'm',
          x: 0,
          z: 0,
          stops: [
            { road: 'p', i: 50 },
            { road: 'q', i: 0 },
          ],
        },
        {
          id: 't',
          x: 0,
          z: 0,
          stops: [
            { road: 'direct', i: 300 },
            { road: 'q', i: 50 },
          ],
        },
      ],
      () => ({ x: 0, z: 0 }),
    );
    expect(route(h, { road: 'p', i: 0 }, { road: 'q', i: 50 }).map((e) => e.road)).toEqual(['p', 'q']);
  });
});

describe('a road that is closed before its end', () => {
  it('ends at the last sample that is open', () => {
    const coast = buildNetwork([{ id: 'coast', n: 51, step: 2, ends: [9, 50] }], [], (_, i) => ({ x: i * 2, z: 0 }));
    expect(coast.edges().map((e) => coast.getEdgeAttributes(e))).toEqual([
      { road: 'coast', from: 9, to: 50, length: 82 },
      { road: 'coast', from: 50, to: 9, length: 82 },
    ]);
  });
});

/** `main` has junctions at its ends and middle, listed out of order. `ring` leaves x and comes back to it. */
const town = () =>
  buildNetwork(
    [
      { id: 'main', n: 51, step: 2 },
      { id: 'again', n: 51, step: 2 },
      { id: 'ring', n: 51, step: 2 },
    ],
    [
      {
        id: 'z',
        x: 100,
        z: 1,
        stops: [
          { road: 'main', i: 50 },
          { road: 'again', i: 50 },
        ],
      },
      {
        id: 'x',
        x: 0,
        z: 2,
        stops: [
          { road: 'main', i: 0 },
          { road: 'again', i: 0 },
          { road: 'ring', i: 0 },
          { road: 'ring', i: 50 },
        ],
      },
      { id: 'y', x: 50, z: 3, stops: [{ road: 'main', i: 25 }] },
    ],
    () => ({ x: 0, z: 0 }),
  );
const stretches = (h: ReturnType<typeof town>) =>
  h.edges().map((e) => `${h.source(e)}-${h.target(e)} ${h.getEdgeAttribute(e, 'length')}`);

describe('a street with several junctions', () => {
  it('joins each junction to the next one along, once, and never to itself', () => {
    const h = town();
    // `again` joins x straight to z, past y, which it does not stop at
    expect(stretches(h).toSorted()).toEqual(['x-y 50', 'x-z 100', 'y-x 50', 'y-z 50', 'z-x 100', 'z-y 50']);
    expect(h.getNodeAttributes('x')).toEqual({ x: 0, z: 2, open: true });
    expect(h.order).toBe(3);
  });
  it('cuts a drive to the stretches it really uses', () => {
    const h = town();
    expect(route(h, { road: 'main', i: 30 }, { road: 'main', i: 40 })).toEqual([
      { road: 'main', from: 30, to: 40, length: 20 },
    ]);
    expect(route(h, { road: 'main', i: 10 }, { road: 'main', i: 40 })).toEqual([
      { road: 'main', from: 10, to: 25, length: 30 },
      { road: 'main', from: 25, to: 40, length: 30 },
    ]);
  });
  it('measures part of a stretch that starts part of the way along its road', () => {
    const coast = buildNetwork([{ id: 'coast', n: 51, step: 2, ends: [9, 50] }], [], () => ({ x: 0, z: 0 }));
    expect(route(coast, { road: 'coast', i: 19 }, { road: 'coast', i: 29 })).toEqual([
      { road: 'coast', from: 19, to: 29, length: 20 },
    ]);
  });
  it('never drives back up a one-way street, but is already there on the spot', () => {
    expect(route(g, { road: 'oneway', i: 40 }, { road: 'oneway', i: 10 })).toEqual([]);
    expect(route(g, { road: 'oneway', i: 10 }, { road: 'oneway', i: 10 })).toEqual([
      { road: 'oneway', from: 10, to: 10, length: 0 },
    ]);
  });
});
