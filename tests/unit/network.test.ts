import { describe, expect, it } from 'vitest';

import { buildNetwork, nearestNode, route, turns } from '../../src/logic/network';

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
  it('finds the nearest junction', () => {
    expect(nearestNode(g, 90, 80)).toBe('c');
    expect(nearestNode(g, 8, -3)).toBe('a');
    expect(
      nearestNode(
        buildNetwork([], [], () => ({ x: 0, z: 0 })),
        0,
        0,
      ),
    ).toBeNull();
  });
  it('routes along the stretches to follow', () => {
    expect(route(g, 'a', 'c').map((s) => s.road)).toEqual(['short', 'oneway']);
    expect(route(g, 'c', 'a')).toEqual([]);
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
    expect(route(h, 's', 't').map((e) => e.road)).toEqual(['p', 'q']);
  });
});
