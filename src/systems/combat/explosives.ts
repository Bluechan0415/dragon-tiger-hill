/** Grenades in flight, fireballs, and fire which burns on, spreads to people for a moment and dies sooner in rain. */
import { float, mix, oneMinus, smoothstep, uv, vec3 } from 'three/tsl';
import {
  AdditiveBlending,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import type { Person } from '../../actors/people/person';
import type { Vehicle } from '../../actors/vehicles/vehicle';
import { burnt } from '../../logic/fire';
import type { Effects } from '../presentation/effects';
import type { Ballistics } from './ballistics';

const facingNone = new Quaternion();

const DOWN = new Vector3(0, -1, 0);
const PATCHES = 10;
const TONGUES = 10;
const ALIGHT = 8;
const BALLS = 6;
/** Seconds from the throw to the bang, and between two helpings of damage from a fire. */
const FUSE = 1.7;
const BEAT = 0.25;

export interface Patch {
  p: Vector3;
  radius: number;
  left: number;
  /** Whether the player started it, and so answers for whoever dies in it. */
  mine: boolean;
}
interface Alight {
  left: number;
  again: () => void;
}
interface Bomb {
  mesh: Mesh;
  v: Vector3;
  fuse: number;
}

const additive = () =>
  new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });

export class Explosives {
  readonly group = new Group();
  readonly patches: Patch[] = [];
  readonly bombs: Bomb[] = [];
  private readonly alight = new Map<Person, Alight>();
  private readonly balls: { p: Vector3; age: number }[] = [];
  private readonly flames: InstancedMesh;
  private readonly globes: InstancedMesh;
  private readonly body = new IcosahedronGeometry(0.11, 0);
  private readonly iron = Object.assign(new MeshBasicNodeMaterial(), { colorNode: vec3(0.03, 0.06, 0.03) });
  private beat = 0;
  private time = 0;
  private readonly m = new Matrix4();
  private readonly s = new Vector3();
  private readonly p = new Vector3();

  onBoom: (at: Vector3) => void = () => undefined;
  /** A helping of fire for whoever stands in a patch. */
  onBeat: (patch: Patch) => void = () => undefined;

  constructor(
    private readonly ballistics: Ballistics,
    private readonly effects: Effects,
  ) {
    const side = uv().x.sub(0.5).abs().mul(uv().y.add(1));
    this.flames = new InstancedMesh(
      new PlaneGeometry(1, 1).translate(0, 0.5, 0),
      Object.assign(additive(), {
        colorNode: mix(vec3(3.2, 1.7, 0.35), vec3(1.6, 0.22, 0.02), uv().y),
        opacityNode: oneMinus(smoothstep(0.15, 0.5, side)).mul(oneMinus(uv().y)),
      }),
      PATCHES * TONGUES + ALIGHT * 3,
    );
    this.globes = new InstancedMesh(
      new IcosahedronGeometry(1, 2),
      Object.assign(additive(), { colorNode: vec3(1.5, 0.5, 0.07), opacityNode: float(0.55) }),
      BALLS,
    );
    for (let i = 0; i < BALLS; i++) this.globes.setColorAt(i, new Color());
    for (const mesh of [this.flames, this.globes]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  throw(from: Vector3, dir: Vector3) {
    const mesh = new Mesh(this.body, this.iron);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.bombs.push({
      mesh,
      v: dir
        .clone()
        .multiplyScalar(13)
        .setY(dir.y * 13 + 3.5),
      fuse: FUSE,
    });
  }
  /** The ball of light and the debris smoke of something going up. */
  fireball(at: Vector3) {
    this.balls.push({ p: at.clone(), age: 0 });
    if (this.balls.length > BALLS) this.balls.shift();
    for (let i = 0; i < 16; i++)
      this.effects.puff(
        at.clone().add(new Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4)),
        5,
      );
  }
  /** Sets the ground alight. The oldest fire goes out when there are too many. */
  ignite(at: Vector3, radius: number, seconds: number, mine: boolean) {
    const floor = this.ballistics.obstacle(this.p.copy(at).setY(at.y + 0.5), DOWN, 6, null);
    const p = at.clone();
    if (floor && !floor.car) p.y = at.y + 0.5 - floor.distance;
    this.patches.push({ p, radius, left: seconds, mine });
    if (this.patches.length > PATCHES) this.patches.shift();
  }
  /** Someone walks away burning. `again` hurts them once more. */
  burn(person: Person, again: () => void) {
    if (this.alight.size < ALIGHT || this.alight.has(person)) this.alight.set(person, { left: 2.5, again });
  }

  private fly(dt: number, own: Vehicle | null) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      const at = b.mesh.position;
      b.fuse -= dt;
      b.v.y -= 9.8 * dt;
      const across = Math.hypot(b.v.x, b.v.z);
      if (across > 0.1 && this.ballistics.obstacle(at, this.s.set(b.v.x / across, 0, b.v.z / across), 0.2, own))
        b.v.multiply(this.s.set(-0.3, 1, -0.3));
      const floor = b.v.y < 0 ? this.ballistics.obstacle(at, DOWN, 0.12 - b.v.y * dt, own) : null;
      if (floor) {
        at.y -= floor.distance - 0.11;
        b.v.set(b.v.x * 0.6, -b.v.y * 0.3, b.v.z * 0.6);
      }
      at.addScaledVector(b.v, dt);
      if (b.fuse > 0) continue;
      this.group.remove(b.mesh);
      this.bombs.splice(i, 1);
      this.onBoom(at.clone());
    }
  }

  private tongue(i: number, at: Vector3, height: number, facing: Quaternion) {
    const flicker = 0.75 + 0.25 * Math.sin(this.time * 17 + i * 2.3);
    this.s.set(height * 0.6, height * flicker, 1);
    this.flames.setMatrixAt(i, this.m.compose(at, facing, this.s));
  }

  update(dt: number, storm: number, facing: Quaternion, ear: Vector3, own: Vehicle | null) {
    this.time += dt;
    this.fly(dt, own);
    this.beat -= dt;
    const beat = this.beat <= 0;
    if (beat) this.beat = BEAT;
    let n = 0;
    let near = 0;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const patch = this.patches[i];
      patch.left = burnt(patch.left, dt, storm);
      if (patch.left <= 0) {
        this.patches.splice(i, 1);
        continue;
      }
      if (beat) this.onBeat(patch);
      const size = Math.min(1, patch.left / 3);
      for (let t = 0; t < TONGUES; t++) {
        const a = t * 2.4;
        const r = patch.radius * Math.sqrt((t + 0.5) / TONGUES) * 0.8;
        this.p.set(patch.p.x + Math.cos(a) * r, patch.p.y, patch.p.z + Math.sin(a) * r);
        this.tongue(n++, this.p, (1.1 + (t % 3) * 0.6) * size, facing);
      }
      if (Math.random() < dt * 4)
        this.effects.puff(this.p.copy(patch.p).setY(patch.p.y + 1.4), 1.6 + patch.radius * 0.4);
      const d = patch.p.distanceTo(ear);
      if (d < 30 && 1 - d / 30 > near) {
        near = 1 - d / 30;
        this.effects.blaze(patch.p, near * (22 + Math.random() * 12));
      }
    }
    for (const [person, a] of this.alight) {
      a.left = burnt(a.left, dt, storm);
      if (a.left <= 0) {
        this.alight.delete(person);
        continue;
      }
      if (beat) a.again();
      for (let t = 0; t < 3; t++) {
        this.p.copy(person.root.position);
        this.p.y += 0.3 + t * 0.45;
        this.tongue(n++, this.p, 0.6, facing);
      }
    }
    this.flames.count = n;
    this.flames.visible = n > 0;
    this.flames.instanceMatrix.needsUpdate = true;
    this.glow(dt);
  }

  private glow(dt: number) {
    while (this.balls.length && this.balls[0].age > 0.5) this.balls.shift();
    const colour = new Color();
    for (const [i, b] of this.balls.entries()) {
      b.age += dt;
      const fade = Math.max(0, 1 - b.age / 0.5);
      this.globes.setMatrixAt(i, this.m.compose(b.p, facingNone, this.s.setScalar(0.6 + b.age * 7)));
      this.globes.setColorAt(i, colour.setScalar(fade * fade));
    }
    this.globes.count = this.balls.length;
    this.globes.visible = this.balls.length > 0;
    this.globes.instanceMatrix.needsUpdate = true;
    if (this.globes.instanceColor) this.globes.instanceColor.needsUpdate = true;
  }
}
