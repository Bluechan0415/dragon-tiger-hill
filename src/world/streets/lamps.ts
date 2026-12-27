/** Street and campus lamps: drawn apart from the town, so that one can be knocked flat on its own. */
import type { World } from '@dimforge/rapier3d-compat';
import { Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';

import { type FinishOptions, GeometryBuilder, STILL } from '../../core/geometry/geometry-builder';
import { type Post, posts, roundPost } from '../colliders';

/** From this speed on, in m/s, a vehicle knocks a lamp down. Anything slower is stopped by it. */
const BREAKS = 8;
const FLAT = 1.52;

interface Lamp {
  post: Post;
  /** Where it stands and which way it faces. */
  base: Matrix4;
  /** Puts out the light it throws on the ground. */
  douse: () => void;
  meshes: { mesh: InstancedMesh; at: number; glows: boolean }[];
  /** Set once it has been hit: which way it topples, how far it has got and how fast it is going. */
  fall?: { axis: Vector3; angle: number; rate: number };
}
const lamps: Lamp[] = [];
type Draw = (k: GeometryBuilder) => void;
const kinds = new Map<string, { post: Draw; glow: Draw; of: Lamp[] }>();

/** Stands a lamp in the builder's current space. `kind` names lamps that are drawn alike. */
export function standLamp(
  k: GeometryBuilder,
  kind: string,
  height: number,
  post: Draw,
  glow: Draw,
  douse: () => void,
  at: readonly [number, number, number, number] = [0, 0, 0, 0],
) {
  const [x, y, z, yaw] = at;
  k.at(x, y, z, yaw, () => {
    roundPost(k, 0, 0, 0, 0.12, height, true);
    const one: Lamp = { post: posts[posts.length - 1], base: k.m.clone(), douse, meshes: [] };
    lamps.push(one);
    const alike = kinds.get(kind) ?? { post, glow, of: [] };
    alike.of.push(one);
    kinds.set(kind, alike);
  });
}

export function buildLamps(mats: Record<string, Material>, options: FinishOptions, shadows: boolean) {
  const group = new Group();
  for (const { post, glow, of } of kinds.values())
    for (const [draw, glows] of [
      [post, false],
      [glow, true],
    ] as const) {
      const k = new GeometryBuilder(0);
      draw(k);
      for (const part of k.finish(mats, options).children) {
        if (!(part instanceof Mesh)) continue;
        const { geometry, material } = part;
        const mesh = new InstancedMesh(geometry, material, of.length);
        for (const [at, one] of of.entries()) {
          mesh.setMatrixAt(at, one.base);
          one.meshes.push({ mesh, at, glows });
        }
        mesh.castShadow = shadows && !glows;
        if (mesh.castShadow) mesh.layers.enable(STILL);
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
  return group;
}

/** What breaking a lamp needs to know about a vehicle. */
interface Mover {
  simulated: boolean;
  speed: number;
  position: Vector3;
  forward: Vector3;
  model: { half: readonly [number, number, number] };
}
const UP = new Vector3(0, 1, 0);
const [spot, turn, size, m4] = [new Vector3(), new Quaternion(), new Vector3(), new Matrix4()];
const tip = new Quaternion();

/**
 * Call before every physics step. A lamp that a fast vehicle is about to reach gives way before it can stop it.
 * `broke` hears where, and the return value says whether any lamp has just come to rest.
 */
export function stepLamps(dt: number, world: World, movers: readonly Mover[], broke: (at: Vector3) => void) {
  for (const v of movers) {
    if (!v.simulated || Math.abs(v.speed) < BREAKS) continue;
    const [hx, , hz] = v.model.half;
    for (const one of lamps) {
      if (one.fall) continue;
      const { x, y, z, radius, hy } = one.post;
      const dx = x - v.position.x;
      const dz = z - v.position.z;
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || Math.abs(y - hy - v.position.y) > 2.5) continue;
      const way = Math.sign(v.speed);
      const ahead = (dx * v.forward.x + dz * v.forward.z) * way;
      const across = dx * v.forward.z - dz * v.forward.x;
      if (ahead < 0 || ahead > hz + radius + Math.abs(v.speed) * dt * 2 || Math.abs(across) > hx + radius) continue;
      const along = v.forward.clone().multiplyScalar(way).setY(0).normalize();
      one.fall = { axis: UP.clone().cross(along).normalize(), angle: 0, rate: Math.abs(v.speed) * 0.12 };
      const collider = one.post.collider;
      if (collider) world.removeCollider(collider, true);
      one.douse();
      for (const part of one.meshes)
        if (part.glows) {
          part.mesh.setMatrixAt(part.at, m4.makeScale(0, 0, 0));
          part.mesh.instanceMatrix.needsUpdate = true;
        }
      broke(new Vector3(x, y - hy + 0.4, z));
    }
  }
  let landed = false;
  for (const one of lamps) {
    const { fall } = one;
    if (!fall || fall.angle >= FLAT) continue;
    fall.rate += (Math.sin(fall.angle) + 0.3) * 6 * dt;
    fall.angle = Math.min(FLAT, fall.angle + fall.rate * dt);
    landed ||= fall.angle === FLAT;
    one.base.decompose(spot, turn, size);
    m4.compose(spot, turn.premultiply(tip.setFromAxisAngle(fall.axis, fall.angle)), size);
    for (const part of one.meshes)
      if (!part.glows) {
        part.mesh.setMatrixAt(part.at, m4);
        part.mesh.instanceMatrix.needsUpdate = true;
      }
  }
  return landed;
}
