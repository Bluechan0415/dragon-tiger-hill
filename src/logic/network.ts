/** Road network as a directed graph: traffic picks turns from it and the GPS runs shortest paths over it. */
import { DirectedGraph } from 'graphology';
import { bidirectional } from 'graphology-shortest-path/dijkstra';

export interface Stretch {
  road: string;
  from: number;
  to: number;
  length: number;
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
  oneWay?: boolean;
  closed?: boolean;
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
    for (const i of [0, r.n - 1]) {
      if (stops.some((s) => Math.abs(s.i - i) * r.step < 12)) continue;
      const node = `${r.id}:${i}`;
      g.addNode(node, { ...end(r.id, i), open: false });
      if (i === 0) stops.unshift({ node, i });
      else stops.push({ node, i });
    }
    for (let q = 0; q + 1 < stops.length; q++) {
      const [a, b] = [stops[q], stops[q + 1]];
      const length = (b.i - a.i) * r.step;
      if (a.node === b.node || g.hasDirectedEdge(a.node, b.node)) continue;
      g.addDirectedEdge(a.node, b.node, { road: r.id, from: a.i, to: b.i, length });
      if (!r.oneWay && !g.hasDirectedEdge(b.node, a.node))
        g.addDirectedEdge(b.node, a.node, { road: r.id, from: b.i, to: a.i, length });
    }
  }
  return g;
}

/** Onward choices at the end of a stretch: never an instant U-turn, never a road traffic may not use. */
export function turns(g: Network, edge: string, allowed: (road: string) => boolean): string[] {
  const [from, node] = [g.source(edge), g.target(edge)];
  return g.outEdges(node).filter((e) => g.target(e) !== from && allowed(g.getEdgeAttribute(e, 'road')));
}

export function nearestNode(g: Network, x: number, z: number): string | null {
  let best: string | null = null;
  let d = Infinity;
  g.forEachNode((id, a) => {
    const q = (a.x - x) ** 2 + (a.z - z) ** 2;
    if (q < d) [d, best] = [q, id];
  });
  return best;
}
/** Shortest drive between two junctions, as the stretches to follow. */
export function route(g: Network, from: string, to: string): Stretch[] {
  const path = bidirectional(g, from, to, 'length');
  if (!path) return [];
  return path.slice(1).flatMap((id, i) => {
    const e = g.directedEdge(path[i], id);
    return e ? [g.getEdgeAttributes(e)] : [];
  });
}
