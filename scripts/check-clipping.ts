/**
 * Looks for ground that clips. It pulls the finished geometry out of a build and asks six questions with
 * three-mesh-bvh, half a metre at a time:
 *
 *   poke      does the hillside show through a road, pavement or floor?
 *   flicker   do two surfaces lie so close together that the depth buffer cannot separate them?
 *   blocked   does anything solid stand in a traffic lane or on the mission routes?
 *   hole      looking around from the road, is the nearest face one that points away, and so is not drawn?
 *   snag      does an invisible collision shape stand in a lane, where a car would stop dead?
 *   uneven    is the ground you stand on more than a step above or below the paving you see?
 *
 *   bun run clipping              report, and fail if anything is found
 *   bun run clipping --list 40    show more places
 */
import { parseArgs } from 'node:util';

import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

import { openGame } from './lib/game';

const { values } = parseArgs({
  options: { page: { type: 'string', default: 'dist/index.html' }, list: { type: 'string', default: '12' } },
});
const game = await openGame({ page: values.page, tier: 'high', title: true, size: '320x180' });
const { meshes, lanes, solid } = await game.page.evaluate(() => {
  const { positions, indices } = window.collision();
  return {
    meshes: window.game.survey().map((m) => ({
      name: m.name,
      p: new Uint8Array(m.position.buffer).toBase64(),
      i: new Uint8Array(m.index.buffer).toBase64(),
    })),
    lanes: window.game.lanes(),
    solid: { p: new Uint8Array(positions.buffer).toBase64(), i: new Uint8Array(indices.buffer).toBase64() },
  };
});
await game.close();

const bytes = (s: string) => Uint8Array.fromBase64(s).buffer;
const COVER = new Set(['road', 'walk', 'paver', 'tile']);
const SOFT = new Set(['leaf', 'glass', 'decal', 'neon', 'sign']);
const join = (keep: (name: string) => boolean) => {
  const [p, i, owner]: [number[], number[], string[]] = [[], [], []];
  for (const m of meshes) {
    if (!keep(m.name)) continue;
    const base = p.length / 3;
    for (const v of new Float32Array(bytes(m.p))) p.push(v);
    for (const v of new Uint32Array(bytes(m.i))) {
      i.push(base + v);
      if (i.length % 3 === 0) owner.push(m.name);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(i);
  return { bvh: new MeshBVH(g, { indirect: true }), owner, g };
};
const shapes = new BufferGeometry();
shapes.setAttribute('position', new BufferAttribute(new Float32Array(bytes(solid.p)), 3));
shapes.setIndex(new BufferAttribute(new Uint32Array(bytes(solid.i)), 1));
const physical = new MeshBVH(shapes, { indirect: true });
const land = join((n) => n === 'terrain');
const cover = join((n) => COVER.has(n));
const built = join((n) => n !== 'terrain' && !SOFT.has(n));
/** Shop signs are lettered on both sides, so they hide the open front of the box they hang on. */
const visible = join((n) => n !== 'terrain' && (n === 'sign' || !SOFT.has(n)));

const KINDS = ['poke', 'flicker', 'blocked', 'hole', 'snag', 'uneven'] as const;
interface Finding {
  kind: (typeof KINDS)[number];
  what: string;
  x: number;
  y: number;
  z: number;
  by: number;
}
const found: Finding[] = [];
const ray = new Ray();
const DOWN = new Vector3(0, -1, 0);
const { g } = cover;
const at = (v: number, out: Vector3) => out.fromBufferAttribute(g.attributes['position'], v);
const [a, b, c, n, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const seen = new Set<string>();
let looked = 0;
for (let t = 0; t < cover.owner.length; t++) {
  at(g.index?.getX(t * 3) ?? 0, a);
  at(g.index?.getX(t * 3 + 1) ?? 0, b);
  at(g.index?.getX(t * 3 + 2) ?? 0, c);
  n.subVectors(b, a).cross(q.subVectors(c, a));
  const area = n.length() / 2;
  if (area < 0.02 || n.normalize().y < 0.7) continue;
  const steps = Math.min(40, Math.ceil(Math.sqrt(area) / 0.5));
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < steps - i; j++) {
      const [u, v] = [(i + 0.33) / steps, (j + 0.33) / steps];
      q.copy(a)
        .multiplyScalar(1 - u - v)
        .addScaledVector(b, u)
        .addScaledVector(c, v);
      const key = `${cover.owner[t]}|${Math.round(q.x * 2)}|${Math.round(q.z * 2)}|${Math.round(q.y)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      looked += 1;
      ray.origin.set(q.x, q.y + 1.6, q.z);
      ray.direction.copy(DOWN);
      const ground = land.bvh.raycastFirst(ray, DoubleSide);
      if (ground && ground.distance < 1.6 - 0.005)
        found.push({ kind: 'poke', what: cover.owner[t], x: q.x, y: q.y, z: q.z, by: 1.6 - ground.distance });
      else if (ground && ground.distance < 1.6 + 0.035)
        found.push({
          kind: 'flicker',
          what: `${cover.owner[t]} on terrain`,
          x: q.x,
          y: q.y,
          z: q.z,
          by: ground.distance - 1.6,
        });
      const floor = physical.raycastFirst(ray, DoubleSide);
      const step = floor ? 1.6 - floor.distance : -9;
      // a bench or planter standing on the paving is drawn at the height it is felt, which is fine
      const top = built.bvh.raycastFirst(ray, DoubleSide);
      const furniture = floor && top && Math.abs(top.distance - floor.distance) < 0.35;
      // the Main Building's upper floor has no stairs, so nobody ever stands on it
      if (Math.abs(step) > 0.3 && !furniture && !(cover.owner[t] === 'tile' && q.y > 60))
        found.push({
          kind: 'uneven',
          what: `${cover.owner[t]} against its collision`,
          x: q.x,
          y: q.y,
          z: q.z,
          by: step,
        });
      ray.origin.y = q.y + 0.05;
      for (const hit of built.bvh.raycast(ray, DoubleSide, 0, 0.1)) {
        const other = built.owner[hit.faceIndex ?? 0];
        const gap = Math.abs(hit.distance - 0.05);
        if (gap > 0.012 || (gap < 1e-4 && other === cover.owner[t]) || (hit.face?.normal.dot(n) ?? 0) < 0.9999)
          continue;
        found.push({ kind: 'flicker', what: `${cover.owner[t]} on ${other}`, x: q.x, y: q.y, z: q.z, by: gap });
        break;
      }
    }
}
// drive every lane and walk every route with a rake of rays at bumper and head height
for (const lane of lanes)
  for (let i = 1; i < lane.points.length; i++) {
    a.set(...lane.points[i - 1]);
    b.set(...lane.points[i]);
    const length = a.distanceTo(b);
    // the barriers that close the map are supposed to be in the way
    if (length < 0.01 || Math.abs(a.x) > 455 || a.z > 436) continue;
    ray.direction.subVectors(b, a).normalize();
    for (const height of lane.heights) {
      ray.origin.copy(a).setY(a.y + height);
      const snag = physical.raycastFirst(ray, DoubleSide, 0, length);
      if (snag)
        found.push({ kind: 'snag', what: lane.name, x: snag.point.x, y: snag.point.y, z: snag.point.z, by: height });
      const hit = built.bvh.raycastFirst(ray, DoubleSide, 0, length);
      const hill = land.bvh.raycastFirst(ray, DoubleSide, 0, length);
      const first = hit ?? hill;
      if (!first) continue;
      const what = `${lane.name} by ${hit ? built.owner[hit.faceIndex ?? 0] : 'terrain'}`;
      found.push({ kind: 'blocked', what, x: first.point.x, y: first.point.y, z: first.point.z, by: height });
    }
  }
for (const lane of lanes.filter((l) => l.name !== 'flight'))
  for (let i = 0; i < lane.points.length; i += 2) {
    a.set(...lane.points[i]);
    if (Math.abs(a.x) > 450 || a.z > 430) continue;
    for (let turn = 0; turn < 12; turn++)
      for (const pitch of [-0.45, -0.2, -0.04]) {
        const angle = (turn / 12) * Math.PI * 2;
        ray.origin.copy(a).setY(a.y + 1.6);
        ray.direction.set(Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), Math.cos(angle) * Math.cos(pitch));
        const hit = visible.bvh.raycastFirst(ray, DoubleSide, 0, 45);
        if (!hit || visible.owner[hit.faceIndex ?? 0] === 'sign') continue;
        // railings and parapets are drawn as two faces back to back, and either one will do
        const near = visible.bvh.raycast(ray, DoubleSide, hit.distance - 0.01, hit.distance + 0.02);
        if (near.some((h) => (h.face?.normal.dot(ray.direction) ?? -1) < 0.02)) continue;
        const hill = land.bvh.raycastFirst(ray, DoubleSide, 0, hit.distance);
        if (hill) continue;
        const what = `${visible.owner[hit.faceIndex ?? 0]} seen from ${lane.name}`;
        found.push({ kind: 'hole', what, x: hit.point.x, y: hit.point.y, z: hit.point.z, by: hit.distance });
      }
  }
const most = Number(values.list);
for (const kind of KINDS) {
  const list = found.filter((f) => f.kind === kind);
  process.stdout.write(`${kind}: ${list.length}\n`);
  const groups = Map.groupBy(list, (f) => `${f.what} near ${Math.round(f.x / 25) * 25},${Math.round(f.z / 25) * 25}`);
  for (const [name, spots] of [...groups].toSorted((p, r) => r[1].length - p[1].length).slice(0, most)) {
    const worst = spots.reduce((p, r) => (Math.abs(r.by) > Math.abs(p.by) ? r : p));
    process.stdout.write(
      `  ${name}: ${spots.length}, worst ${worst.by.toFixed(3)} m at ${worst.x.toFixed(1)}, ${worst.y.toFixed(1)}, ${worst.z.toFixed(1)}\n`,
    );
  }
}
process.stdout.write(`Checked ${looked} points of paving and ${lanes.length} lanes and routes.\n`);
process.exitCode = found.length ? 1 : 0;
