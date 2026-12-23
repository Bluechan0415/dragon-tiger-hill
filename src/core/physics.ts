/** Rapier world: static collision for the whole map plus helpers shared by every moving thing. */
import { ColliderDesc, init, Ray, World } from '@dimforge/rapier3d-compat';

import { boxes, tri } from '../world/colliders';
import { BOUNDS, HEIGHTS, HNX, HNZ, SIZE } from '../world/layout';

export const GROUP = { world: 1, player: 2, vehicle: 4, prop: 8 } as const;
/** Packs Rapier interaction groups: what I am, and what I touch. */
export const groups = (is: number, touches: number) => (is << 16) | touches;
export const EVERYTHING = 0xffff;

export type PhysicsWorld = World;

export async function createPhysics(): Promise<PhysicsWorld> {
  await init();
  const world = new World({ x: 0, y: -16, z: 0 });
  const g = groups(GROUP.world, EVERYTHING);
  const fixed = (d: ColliderDesc) => world.createCollider(d.setCollisionGroups(g).setFriction(0.9));
  const v = new Float32Array(HNX * HNZ * 3);
  const idx = new Uint32Array((HNX - 1) * (HNZ - 1) * 6);
  let q = 0;
  for (let j = 0; j < HNZ; j++) {
    for (let i = 0; i < HNX; i++) {
      const o = j * HNX + i;
      v[o * 3] = BOUNDS.minX + (i / (HNX - 1)) * SIZE.x;
      v[o * 3 + 1] = HEIGHTS[o];
      v[o * 3 + 2] = BOUNDS.minZ + (j / (HNZ - 1)) * SIZE.z;
      if (i < HNX - 1 && j < HNZ - 1) {
        idx.set([o, o + HNX, o + 1, o + 1, o + HNX, o + HNX + 1], q);
        q += 6;
      }
    }
  }
  fixed(ColliderDesc.trimesh(v, idx));
  fixed(ColliderDesc.trimesh(Float32Array.from(tri.v), Uint32Array.from(tri.i)));
  for (const b of boxes)
    fixed(
      ColliderDesc.cuboid(b.hx, b.hy, b.hz)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({ x: 0, y: Math.sin(b.ry / 2), z: 0, w: Math.cos(b.ry / 2) }),
    );
  return world;
}

const ray = new Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
interface P3 {
  x: number;
  y: number;
  z: number;
}
/** Distance to the first static surface along a normalised direction, or null. */
export function castWorld(world: PhysicsWorld, from: P3, dir: P3, max: number): number | null {
  Object.assign(ray.origin, from);
  Object.assign(ray.dir, dir);
  return world.castRay(ray, max, true, undefined, groups(EVERYTHING, GROUP.world))?.timeOfImpact ?? null;
}
