/**
 * Throwables in flight, fireballs, and fire which burns on, spreads to people for a moment and dies
 * sooner in rain. A smoke canister leaves behind a cloud that hides people from each other for its own while.
 */
import { mix, oneMinus, positionWorld, sin, smoothstep, uv, vec3 } from 'three/tsl';
import {
  AdditiveBlending,
  type BufferGeometry,
  type Material,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  type Quaternion,
  Vector3,
} from 'three/webgpu';

import type { Person } from '../../actors/people/person';
import type { Vehicle } from '../../actors/vehicles/vehicle';
import { U } from '../../core/rendering/shared-uniforms';
import type { Throwable } from '../../logic/arms';
import { burnt, burnRice, RICE_FIRE } from '../../logic/fire';
import { Flashbang } from '../../logic/flashbang';
import { SMOKE } from '../../logic/smoke';
import { Blast } from '../presentation/blast';
import type { Effects } from '../presentation/effects';
import { SmokeScreen } from '../presentation/smoke-screen';
import type { Ballistics } from './ballistics';

const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
const PATCHES = 10;
const TONGUES = 10;
const RICE_TONGUES = 40;
const ALIGHT = 8;
/** Time limit on a flight. A bag breaks on contact and is discarded if it falls out of the world. */
const FUSE: Record<Throwable, number> = { grenade: 1.7, smoke: SMOKE.fuse, flashbang: 1.2, rice: 10 };
const BEAT = 0.25;

export interface Patch {
  p: Vector3;
  radius: number;
  left: number;
  /** Whether the player started it, and so answers for whoever dies in it. */
  mine: boolean;
  /** Height of a wreck that is burning, so that flames stand on top of it, or 0 on open ground. */
  over: number;
  /** Takeaway fire only hurts people while they stand in it. */
  rice?: { started: number; flames: Vector3[] };
}
interface Alight {
  left: number;
  again: () => void;
}
interface Bomb {
  mesh: Mesh;
  v: Vector3;
  fuse: number;
  kind: Throwable;
}

const additive = () =>
  new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });

const tin = (flash: boolean) =>
  Object.assign(new MeshBasicNodeMaterial(), {
    colorNode: mix(
      flash ? vec3(0.03, 0.05, 0.1) : vec3(0.4, 0.43, 0.46),
      flash ? vec3(1, 1, 1) : vec3(0.95, 0.56, 0.1),
      smoothstep(0.38, 0.43, uv().y).mul(oneMinus(smoothstep(0.58, 0.63, uv().y))),
    ),
  });

export class Explosives {
  readonly group = new Group();
  readonly patches: Patch[] = [];
  readonly bombs: Bomb[] = [];
  /** The clouds smoke canisters leave behind, drawn here and asked about by the ballistics. */
  readonly smoke = new SmokeScreen();
  readonly flash = new Flashbang();
  private readonly alight = new Map<Person, Alight>();
  private readonly flames: InstancedMesh;
  readonly blast = new Blast();
  private readonly body = new IcosahedronGeometry(0.11, 0);
  private readonly canister = new CylinderGeometry(0.05, 0.05, 0.18, 10);
  private readonly materials = {
    grenade: Object.assign(new MeshBasicNodeMaterial(), { colorNode: vec3(0.03, 0.06, 0.03) }),
    smoke: tin(false),
    flashbang: tin(true),
  };
  private beat = 0;
  private time = 0;
  private readonly m = new Matrix4();
  private readonly s = new Vector3();
  private readonly p = new Vector3();

  onBoom: (at: Vector3) => void = () => undefined;
  /** A smoke canister has burnt down and burst into its cloud. No bang, no fire. */
  onSmoke: (at: Vector3) => void = () => undefined;
  onRice: (at: Vector3) => void = () => undefined;
  onFlash: (at: Vector3) => void = () => undefined;
  /** A helping of fire for whoever stands in a patch. */
  onBeat: (patch: Patch) => void = () => undefined;

  constructor(
    private readonly ballistics: Ballistics,
    private readonly effects: Effects,
    private readonly bag: BufferGeometry,
    private readonly material: Material,
  ) {
    // Flames bend as they rise. Keep the foot soft where it meets sloping ground.
    const wave = sin(positionWorld.x.mul(5).add(positionWorld.z.mul(4)).add(uv().y.mul(9)).sub(U.t.mul(13)));
    const side = uv().x.sub(0.5).add(wave.mul(uv().y).mul(0.14)).abs().mul(uv().y.add(1));
    this.flames = new InstancedMesh(
      new PlaneGeometry(1, 1).translate(0, 0.5, 0),
      Object.assign(additive(), {
        colorNode: mix(vec3(1.9, 0.6, 0.065), vec3(0.95, 0.07, 0.01), uv().y),
        opacityNode: oneMinus(smoothstep(0.05, 0.5, side))
          .mul(oneMinus(uv().y))
          .mul(smoothstep(0, 0.1, uv().y)),
      }),
      PATCHES * RICE_TONGUES + ALIGHT * 3,
    );
    this.flames.frustumCulled = false;
    this.flames.visible = false;
    this.flames.renderOrder = 3;
    this.group.add(this.flames, this.blast.group, this.smoke.group);
  }

  /** All throwables start on the same arc. */
  throw(from: Vector3, dir: Vector3, kind: Throwable = 'grenade') {
    const mesh =
      kind === 'rice'
        ? new Mesh(this.bag, this.material)
        : new Mesh(kind === 'grenade' ? this.body : this.canister, this.materials[kind]);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.bombs.push({
      mesh,
      v: dir
        .clone()
        .multiplyScalar(13)
        .setY(dir.y * 13 + 3.5),
      fuse: FUSE[kind],
      kind,
    });
  }
  /** Something going up. */
  fireball(at: Vector3, dispersed: boolean) {
    this.blast.burst(at, this.ballistics.floor(at), dispersed);
  }
  /** Wrecks and grenade fires give way to a timed fire. */
  private addPatch(patch: Patch) {
    this.patches.push(patch);
    if (this.patches.length > PATCHES) {
      const oldest = this.patches.findIndex((fire) => !fire.rice);
      this.patches.splice(Math.max(0, oldest), 1);
    }
  }
  ignite(at: Vector3, radius: number, seconds: number, mine: boolean, over = 0) {
    const p = at.clone().setY(this.ballistics.floor(at));
    this.addPatch({ p, radius, left: seconds, mine, over });
  }
  /** Sample the pavement on impact, once. A wall that stops the damage also keeps the flames on this side. */
  igniteRice(at: Vector3) {
    const { radius, seconds } = RICE_FIRE;
    // A high throw can hit a wall well above the usual eight-metre ground check.
    const p = at.clone().setY(this.ballistics.floor(at, 128));
    const from = p.clone().setY(p.y + 0.5);
    const flames = [p];
    for (let i = 1; i < RICE_TONGUES; i++) {
      const r = radius * 0.94 * Math.sqrt(i / RICE_TONGUES);
      const spot = new Vector3(p.x + Math.cos(i * 2.4) * r, p.y + 1, p.z + Math.sin(i * 2.4) * r);
      const y = this.ballistics.floor(spot);
      if (Math.abs(y - p.y) < 2 && this.ballistics.open(from, spot.setY(y + 0.1))) flames.push(spot.setY(y));
    }
    this.addPatch({ p, radius, left: seconds, mine: true, over: 0, rice: { started: this.time, flames } });
  }
  /** Someone walks away burning. `again` hurts them once more. */
  burn(person: Person, again: () => void) {
    if (this.alight.size < ALIGHT || this.alight.has(person)) this.alight.set(person, { left: 2.5, again });
  }
  /** Takes every bomb, patch of fire and cloud out of the world, as when starting again. */
  clear() {
    for (const b of this.bombs) {
      this.group.remove(b.mesh);
      b.mesh.dispose();
    }
    this.bombs.length = 0;
    this.patches.length = 0;
    this.alight.clear();
    this.smoke.clear();
    this.flash.clear();
    this.flames.count = 0;
    this.flames.visible = false;
  }

  private fly(dt: number, own: Vehicle | null) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      const at = b.mesh.position;
      const full = FUSE[b.kind];
      b.fuse -= dt;
      // it leaves the hand as small as it was in there, and grows until it can be seen from afar
      if (b.kind !== 'rice') b.mesh.scale.setScalar(Math.min(1, 0.5 + (full - b.fuse) * 2));
      // a thrown canister tumbles, so its band shows however it is seen
      if (b.kind !== 'grenade') {
        b.mesh.rotation.x += 5.5 * dt;
        b.mesh.rotation.y += 3 * dt;
      }
      b.v.y -= 9.8 * dt;
      if (b.kind === 'rice') {
        // Sweep all the way to the next position, including on a steep throw. Break on the near side of cover.
        const dir = this.s.copy(b.v).normalize();
        const hit = this.ballistics.obstacle(at, dir, b.v.length() * dt + 0.11, own);
        if (!hit && b.fuse > 0) {
          at.addScaledVector(b.v, dt);
          continue;
        }
        if (hit) this.onRice(at.clone().addScaledVector(dir, Math.max(0, hit.distance - 0.11)));
        this.removeBomb(i);
        continue;
      }
      const across = Math.hypot(b.v.x, b.v.z);
      // each ray reaches as far as this frame's movement, or a fast grenade is through the wall before it looks
      const wall =
        across > 0.1
          ? this.ballistics.obstacle(
              at,
              this.s.set(b.v.x / across, 0, b.v.z / across),
              Math.max(0.2, across * dt + 0.11),
              own,
            )
          : null;
      if (wall) {
        at.addScaledVector(this.s, Math.max(0, wall.distance - 0.11));
        b.v.multiply(this.s.set(-0.3, 1, -0.3));
      }
      at.x += b.v.x * dt;
      at.z += b.v.z * dt;
      const up = b.v.y > 0;
      const floor = this.ballistics.obstacle(at, up ? UP : DOWN, 0.12 + Math.abs(b.v.y) * dt, own);
      if (floor) {
        at.y += (up ? 1 : -1) * (floor.distance - 0.11);
        b.v.set(b.v.x * 0.6, -b.v.y * 0.3, b.v.z * 0.6);
      }
      at.y += b.v.y * dt;
      if (b.fuse > 0) continue;
      this.removeBomb(i);
      if (b.kind === 'smoke') this.onSmoke(at.clone());
      else if (b.kind === 'flashbang') this.onFlash(at.clone());
      else this.onBoom(at.clone());
    }
  }

  private removeBomb(i: number) {
    const [bomb] = this.bombs.splice(i, 1);
    this.group.remove(bomb.mesh);
    bomb.mesh.dispose();
  }

  private tongue(i: number, at: Vector3, height: number, facing: Quaternion) {
    const flicker = 0.75 + 0.25 * Math.sin(this.time * 17 + i * 2.3);
    this.s.set(height * 0.6, height * flicker, 1);
    this.flames.setMatrixAt(i, this.m.compose(at, facing, this.s));
  }

  update(dt: number, storm: number, facing: Quaternion, ear: Vector3, own: Vehicle | null) {
    this.time += dt;
    // before anything new is let off, so a cloud born this frame gets its whole life
    this.smoke.update(dt, facing);
    this.flash.update(dt);
    this.fly(dt, own);
    this.beat -= dt;
    const beat = this.beat <= 0;
    if (beat) this.beat = BEAT;
    let n = 0;
    let near = 0;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const patch = this.patches[i];
      if (patch.rice) {
        const { remaining, hits } = burnRice(patch.left, patch.rice.started === this.time ? 0 : dt);
        patch.left = remaining;
        for (let hit = 0; hit < hits; hit++) this.onBeat(patch);
      } else patch.left = burnt(patch.left, dt, storm);
      if (patch.left <= 0) {
        this.patches.splice(i, 1);
        continue;
      }
      if (beat && !patch.rice) this.onBeat(patch);
      const size = Math.min(1, patch.left / (patch.rice ? 0.5 : 3));
      if (patch.rice) {
        for (const [t, root] of patch.rice.flames.entries()) {
          const height = 1.15 + (t % 5) * 0.22;
          this.tongue(n++, root, height * size, facing);
        }
      } else
        for (let t = 0; t < TONGUES; t++) {
          const a = t * 2.4;
          // on a wreck every other flame stands on the bodywork, where the steel cannot hide it
          const atop = patch.over > 0 && t % 2 === 0;
          const r = patch.radius * Math.sqrt((t + 0.5) / TONGUES) * (atop ? 0.4 : patch.over ? 1 : 0.8);
          const y = patch.p.y + (atop ? patch.over * 0.8 : 0);
          this.p.set(patch.p.x + Math.cos(a) * r, y, patch.p.z + Math.sin(a) * r);
          this.tongue(n++, this.p, (1.1 + (t % 3) * 0.6 + (patch.over ? 0.6 : 0)) * size, facing);
        }
      if (Math.random() < dt * (patch.over ? 5 : 2.5) * size)
        this.blast.plume(this.p.copy(patch.p).setY(patch.p.y + patch.over + 1), 0, 1 + patch.radius * 0.35);
      const d = patch.p.distanceTo(ear);
      if (d < 30 && 1 - d / 30 > near) {
        near = 1 - d / 30;
        this.effects.blaze(patch.p, near * (22 + Math.random() * 12));
      }
    }
    for (const [person, a] of this.alight) {
      a.left = burnt(a.left, dt, storm);
      if (a.left <= 0 || person.gone) {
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
    this.blast.update(dt, facing);
  }
}
