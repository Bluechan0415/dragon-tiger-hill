/** Road network as a directed graph: traffic picks turns from it and the GPS runs shortest paths over it. */
import { DirectedGraph } from 'graphology';
import { bidirectional } from 'graphology-shortest-path/dijkstra';

export interface Stretch {
  road: string;
  from: number;
  to: number;
  length: number;
  /** Only trams may drive this way: part of the stretch is one-way against it. */
  tramsOnly?: true;
}
export interface NodeSpec {
  id: string;
  x: number;
  z: number;
  stops: readonly { road: string; i: number }[];
}
export interface RoadSpec {
  id: string;
  n: number;
  step: number;
  oneWay?: boolean | ((i: number) => boolean | 'reverse');
  /** First and last sample that can be driven, where that is not the whole road. */
  ends?: readonly [number, number];
}
export type Network = DirectedGraph<{ x: number; z: number; open: boolean }, Stretch>;

/** Joins junctions that share a road, in sample order; loose road ends become dead-end nodes. */
export function buildNetwork(
  roads: readonly RoadSpec[],
  junctions: readonly NodeSpec[],
  end: (road: string, i: number) => { x: number; z: number },
): Network {
  const g: Network = new DirectedGraph();
  for (const j of junctions) g.addNode(j.id, { x: j.x, z: j.z, open: true });
  for (const r of roads) {
    const stops = junctions
      .flatMap((j) => j.stops.filter((s) => s.road === r.id).map((s) => ({ node: j.id, i: s.i })))
      .toSorted((a, b) => a.i - b.i);
    const ends = r.ends ?? [0, r.n - 1];
    for (const i of ends) {
      if (stops.some((s) => Math.abs(s.i - i) * r.step < 12)) continue;
      const node = `${r.id}:${i}`;
      g.addNode(node, { ...end(r.id, i), open: false });
      if (i === ends[0]) stops.unshift({ node, i });
      else stops.push({ node, i });
    }
    for (let q = 0; q + 1 < stops.length; q++) {
      const [a, b] = [stops[q], stops[q + 1]];
      const length = (b.i - a.i) * r.step;
      if (a.node === b.node) continue;
      const flow = typeof r.oneWay === 'function' ? r.oneWay(Math.floor((a.i + b.i) / 2)) : r.oneWay;
      // the first and last samples lie in the junctions, where another direction may begin
      const against = Array.from({ length: b.i - a.i - 7 }, (_, k) => a.i + 4 + k).some(
        (i) => typeof r.oneWay === 'function' && r.oneWay(i) === 'reverse',
      );
      if (flow !== 'reverse' && !g.hasDirectedEdge(a.node, b.node))
        g.addDirectedEdge(a.node, b.node, {
          road: r.id,
          from: a.i,
          to: b.i,
          length,
          ...(against && { tramsOnly: true }),
        });
      if (flow !== true && !g.hasDirectedEdge(b.node, a.node))
        g.addDirectedEdge(b.node, a.node, { road: r.id, from: b.i, to: a.i, length });
    }
  }
  return g;
}

/** Onward choices at the end of a stretch: never an instant U-turn, never a road traffic may not use. */
export function turns(g: Network, edge: string, allowed: (road: string) => boolean): string[] {
  const [from, node] = [g.source(edge), g.target(edge)];
  return g.outEdges(node).filter((e) => {
    const { road, tramsOnly } = g.getEdgeAttributes(e);
    return g.target(e) !== from && !tramsOnly && allowed(road);
  });
}

/** A spot on a street: sample `i` of a road. */
export interface OnStreet {
  road: string;
  i: number;
}
/** Shortest drive from one spot on the streets to another, as the stretches to follow, cut to start and end there. */
export function route(g: Network, from: OnStreet, to: OnStreet): Stretch[] {
  const through = (p: OnStreet) =>
    g.edges().filter((id) => {
      const e = g.getEdgeAttributes(id);
      return !e.tramsOnly && e.road === p.road && Math.min(e.from, e.to) <= p.i && p.i <= Math.max(e.from, e.to);
    });
  const cut = (s: Stretch, a: number, b: number): Stretch => ({
    road: s.road,
    from: a,
    to: b,
    length: (s.length * Math.abs(b - a)) / Math.max(1, Math.abs(s.to - s.from)),
  });
  const total = (list: readonly Stretch[]) => list.reduce((sum, s) => sum + s.length, 0);
  let best: Stretch[] = [];
  const offer = (list: Stretch[]) => {
    if (!best.length || total(list) < total(best)) best = list;
  };
  const ends = through(to);
  for (const first of through(from)) {
    const a = g.getEdgeAttributes(first);
    for (const last of ends) {
      const b = g.getEdgeAttributes(last);
      if (first === last && (to.i - from.i) * (a.to - a.from) >= 0) {
        offer([cut(a, from.i, to.i)]);
        continue;
      }
      const path = bidirectional(g, g.target(first), g.source(last), (_, e) => (e.tramsOnly ? Infinity : e.length));
      if (!path) continue;
      const between = path.slice(1).flatMap((id, k) => {
        const e = g.directedEdge(path[k], id);
        return e ? [g.getEdgeAttributes(e)] : [];
      });
      offer([cut(a, from.i, a.to), ...between, cut(b, b.from, to.i)]);
    }
  }
  return best;
}
