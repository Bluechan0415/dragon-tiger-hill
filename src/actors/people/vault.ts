/** Getting over a railing or a low wall: whether there is one ahead, and room to come down behind it. */
import { Capsule, Ray, ShapeType, type World } from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three/webgpu';

import { castWorld, EVERYTHING, GROUP, groups } from '../../core/physics';
import { closed } from '../../world/layout';

/** Walls, and railings, which are soft. */
const SOLID = GROUP.world | GROUP.prop;
const DOWN = { x: 0, y: -1, z: 0 };

/** Where the feet come down on the far side, or null if this is nothing to vault. */
export function landing(
  world: World,
  feet: Vector3,
  heading: number,
  half: number,
  radius: number,
  reach: number,
): Vector3 | null {
  const way = new Vector3(Math.sin(heading), 0, Math.cos(heading));
  const knee = { x: feet.x, y: feet.y + 0.5, z: feet.z };
  const met = world.castRayAndGetNormal(new Ray(knee, way), reach, true, undefined, groups(EVERYTHING, SOLID));
  // a wall or a rail stands upright, unlike a slope, and is not round like a post
  if (!met || Math.abs(met.normal.y) > 0.3) return null;
  const { type } = met.collider.shape;
  if (type !== ShapeType.Cuboid && type !== ShapeType.TriMesh) return null;
  // railings are solid far above their bars, so only walls count at this height
  const over = { x: feet.x, y: feet.y + 1.4, z: feet.z };
  for (let past = 0.45; past < 1.7; past += 0.2) {
    const far = met.timeOfImpact + past;
    if (castWorld(world, over, way, far) !== null) return null;
    const down = castWorld(world, { x: feet.x + way.x * far, y: over.y, z: feet.z + way.z * far }, DOWN, 3, SOLID);
    if (!down || down < 0.8) continue;
    const to = new Vector3(feet.x + way.x * far, over.y - down, feet.z + way.z * far);
    const room = !world.intersectionWithShape(
      { x: to.x, y: to.y + half + radius + 0.08, z: to.z },
      { x: 0, y: 0, z: 0, w: 1 },
      new Capsule(half, radius),
      undefined,
      groups(EVERYTHING, SOLID | GROUP.vehicle),
    );
    if (room && closed(to.x, to.z) < -0.5) return to;
  }
  return null;
}
