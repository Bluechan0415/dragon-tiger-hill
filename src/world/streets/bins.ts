/** Litter bins: each stands as solid as a post until something hits it, then it is a loose body until you have gone. */
import { ColliderDesc, type RigidBody, RigidBodyDesc, type World } from '@dimforge/rapier3d-compat';
import {
  Euler,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  TetrahedronGeometry,
  Vector3,
} from 'three/webgpu';

import { type FinishOptions, GeometryBuilder, STILL } from '../../core/geometry/geometry-builder';
import { EVERYTHING, GROUP, groups } from '../../core/physics';
import { paint } from '../buildings/arch';
import { type Post, posts, roundPost } from '../colliders';

const HALF = 0.51;
/** From this far off, in metres, a knocked bin is stood up again unseen. */
const GONE = 80;
const SCRAPS = 48;

interface Bin {
  post: Post;
  base: Matrix4;
  at: number;
  body?: RigidBody;
}
const bins: Bin[] = [];
let draw: (k: GeometryBuilder) => void;

/** Stands a bin in the builder's current space. */
export function standBin(k: GeometryBuilder, look: (k: GeometryBuilder) => void) {
  draw = look;
  roundPost(k, 0, 0, 0, 0.29, 2 * HALF);
  bins.push({ post: posts[posts.length - 1], base: k.m.clone(), at: bins.length });
}

/** Where the bins stand. */
export const binSpots = (): readonly Post[] => bins.map((b) => b.post);

const meshes: InstancedMesh[] = [];
const scraps: { p: Vector3; v: Vector3; floor: number; turn: number }[] = [];
let litter: InstancedMesh | null = null;
let oldest = 0;

export function buildBins(mats: Record<string, Material>, options: FinishOptions, shadows: boolean) {
  const group = new Group();
  const k = new GeometryBuilder(0);
  draw(k);
  for (const part of k.finish(mats, options).children) {
    if (!(part instanceof Mesh)) continue;
    const { geometry, material } = part;
    const mesh = new InstancedMesh(geometry, material, bins.length);
    for (const bin of bins) mesh.setMatrixAt(bin.at, bin.base);
    mesh.castShadow = shadows;
    if (shadows) mesh.layers.enable(STILL);
    mesh.receiveShadow = true;
    meshes.push(mesh);
    group.add(mesh);
  }
  // crumpled paper, drawn only once there is some about
  const bit = new GeometryBuilder(0);
  bit.add(paint('#f0e9cc'), new TetrahedronGeometry(0.09));
  for (const part of bit.finish(mats, options).children) {
    if (!(part instanceof Mesh)) continue;
    const { geometry, material } = part;
    litter = new InstancedMesh(geometry, material, SCRAPS);
    litter.count = 0;
    litter.frustumCulled = false;
    group.add(litter);
  }
  return group;
}

const [spot, size, m4] = [new Vector3(), new Vector3(), new Matrix4()];
const turn = new Quaternion();
const lift = new Vector3();
const tumble = new Euler();

function place(bin: Bin, matrix: Matrix4) {
  for (const mesh of meshes) {
    mesh.setMatrixAt(bin.at, matrix);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}

/** Knocks one over, or sends a loose one further, at `push` metres a second. */
function knock(world: World, bin: Bin, push: Vector3, broke: (at: Vector3) => void) {
  const { x, y, z } = bin.post;
  if (!bin.body) {
    bin.post.collider?.setEnabled(false);
    bin.base.decompose(spot, turn, size);
    bin.body = world.createRigidBody(RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(turn));
    // it does not stand in your way once it is loose
    const shape = ColliderDesc.cylinder(HALF, 0.29).setCollisionGroups(groups(GROUP.prop, EVERYTHING ^ GROUP.player));
    world.createCollider(shape.setMass(8), bin.body);
    for (let i = 0; i < 12; i++) {
      const v = new Vector3(Math.random() - 0.5, 0.5 + Math.random(), Math.random() - 0.5).multiplyScalar(4);
      scraps[oldest] = { p: new Vector3(x, y + HALF, z), v, floor: y - HALF + 0.04, turn: Math.random() * 6 };
      oldest = (oldest + 1) % SCRAPS;
    }
  }
  bin.body.setLinvel(push, true);
  bin.body.setAngvel({ x: push.z, y: Math.random() * 4 - 2, z: -push.x }, true);
  const p = bin.body.translation();
  broke(new Vector3(p.x, p.y, p.z));
}

/** Where a bin is now, standing or not. */
const where = (bin: Bin) => bin.body?.translation() ?? bin.post;

/** A kick from `feet` towards `heading`. Says whether there was a bin to kick. */
export function kickBin(world: World, feet: Vector3, heading: number, broke: (at: Vector3) => void) {
  const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
  const bin = bins.find((one) => {
    const p = where(one);
    return Math.abs(p.y - feet.y - HALF) < 1 && Math.hypot(p.x - feet.x - fx * 0.7, p.z - feet.z - fz * 0.7) < 0.9;
  });
  if (bin) knock(world, bin, new Vector3(fx * 6, 3, fz * 6), broke);
  return Boolean(bin);
}

/** A bullet's path: whatever bin it passes through is thrown along it. */
export function shootBins(world: World, from: Vector3, to: Vector3, broke: (at: Vector3) => void) {
  const way = to.clone().sub(from);
  const long = way.lengthSq();
  for (const bin of bins) {
    const p = where(bin);
    const share = Math.min(1, Math.max(0, lift.set(p.x, p.y, p.z).sub(from).dot(way) / long));
    if (
      lift
        .copy(way)
        .multiplyScalar(share)
        .add(from)
        .distanceTo(spot.set(p.x, p.y, p.z)) > 0.55
    )
      continue;
    knock(world, bin, way.clone().setY(0).setLength(4).setY(2), broke);
  }
}

export function blastBins(world: World, at: Vector3, broke: (at: Vector3) => void) {
  for (const bin of bins) {
    const p = where(bin);
    const away = new Vector3(p.x - at.x, 0, p.z - at.z);
    const near = 1 - Math.hypot(away.x, p.y - at.y, away.z) / 8.5;
    if (near > 0) knock(world, bin, away.setLength(10 * near).setY(7 * near), broke);
  }
}

/** What knocking a bin over needs to know about a vehicle. */
interface Mover {
  simulated: boolean;
  speed: number;
  position: Vector3;
  forward: Vector3;
  model: { half: readonly [number, number, number] };
}

/** Call before every physics step, so that a bin gives way before it can stop a vehicle. */
export function stepBins(
  dt: number,
  world: World,
  movers: readonly Mover[],
  eye: Vector3,
  broke: (at: Vector3) => void,
) {
  for (const v of movers) {
    if (!v.simulated || Math.abs(v.speed) < 1) continue;
    const [hx, , hz] = v.model.half;
    for (const bin of bins) {
      if (bin.body) continue;
      const { x, y, z } = bin.post;
      const [dx, dz] = [x - v.position.x, z - v.position.z];
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || Math.abs(y - v.position.y) > 2.5) continue;
      const way = Math.sign(v.speed);
      const ahead = (dx * v.forward.x + dz * v.forward.z) * way;
      const across = dx * v.forward.z - dz * v.forward.x;
      if (ahead < 0 || ahead > hz + 0.29 + Math.abs(v.speed) * dt * 2 || Math.abs(across) > hx + 0.29) continue;
      const push = v.forward.clone().multiplyScalar(v.speed * 1.2);
      knock(world, bin, push.setY(1 + Math.abs(v.speed) * 0.15), broke);
    }
  }
  for (const bin of bins) {
    const { body } = bin;
    if (!body) continue;
    const { x, z } = bin.post;
    const p = body.translation();
    if (Math.hypot(x - eye.x, z - eye.z) > GONE && Math.hypot(p.x - eye.x, p.z - eye.z) > GONE) {
      world.removeRigidBody(body);
      delete bin.body;
      bin.post.collider?.setEnabled(true);
      place(bin, bin.base);
    } else if (!body.isSleeping()) {
      turn.copy(body.rotation());
      spot.set(0, -HALF, 0).applyQuaternion(turn).add(p);
      // dented: a little squashed on one side
      place(bin, m4.compose(spot, turn, size.set(1.08, 0.94, 0.82)));
    }
  }
  if (!litter) return;
  litter.count = scraps.length;
  for (const [i, s] of scraps.entries()) {
    if (s.p.y > s.floor) {
      s.v.y -= 9.8 * dt;
      s.p.addScaledVector(s.v, dt);
      s.p.y = Math.max(s.floor, s.p.y);
      s.turn += dt * 8;
    }
    litter.setMatrixAt(i, m4.makeRotationFromEuler(tumble.set(s.turn, s.turn * 0.7, 0)).setPosition(s.p));
  }
  litter.instanceMatrix.needsUpdate = true;
}
