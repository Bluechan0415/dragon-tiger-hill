/** The player's side of a gunfight: aiming, shooting, what each shot meets, and what it does there. */
import type { World } from '@dimforge/rapier3d-compat';
import { type BufferGeometry, type Material, type PerspectiveCamera, Vector3 } from 'three/webgpu';

import type { Garage } from '../actors/garage';
import type { Player } from '../actors/player';
import type { Vehicle } from '../actors/vehicle';
import guns from '../assets/guns.json';
import { unpack } from '../core/baked';
import { castWorld } from '../core/physics';
import {
  type Arms,
  damage,
  type Gun,
  GUNS,
  pull,
  reload,
  settle,
  spread,
  strike,
  swap,
  take,
  UNARMED,
} from '../logic/arms';
import type { Crime } from '../logic/heat';
import { damp } from '../logic/math';
import { Weapon, world as state } from '../state/traits';
import type { Cue, Sound } from './audio';
import type { CameraRig } from './camera';
import type { Crowd } from './crowd';
import type { Effects } from './effects';
import type { Gunman, Gunmen } from './gunmen';
import type { Input, Intent } from './input';
import type { Guard, Police } from './police';

export const gunShapes = (): ReadonlyMap<Gun, BufferGeometry> =>
  new Map([
    ['pistol', unpack(guns.pistol)],
    ['smg', unpack(guns.smg)],
    ['shotgun', unpack(guns.shotgun)],
    ['rifle', unpack(guns.rifle)],
  ]);
const SOUNDS: Record<Gun, readonly Cue[]> = {
  pistol: ['pistol-1', 'pistol-2'],
  smg: ['smg-1', 'smg-2'],
  shotgun: ['shotgun-1'],
  rifle: ['rifle-1', 'rifle-2'],
};
export interface Field {
  world: World;
  camera: PerspectiveCamera;
  rig: CameraRig;
  garage: Garage;
  player: Player;
  gunmen: Gunmen;
  police: Police;
  crowd: Crowd;
  effects: Effects;
  sound: Sound;
  input: Input;
  material: Material;
  guns: ReadonlyMap<Gun, BufferGeometry>;
  crime(c: Crime): void;
  /** Tells the story that a vehicle was hit. */
  struck(v: Vehicle, amount: number): void;
  hurt(amount: number): void;
}
type Foe = { kind: 'gunman'; who: Gunman } | { kind: 'guard'; who: Guard };
type Meeting =
  | (Foe & { distance: number; head: boolean })
  | { kind: 'car'; who: Vehicle; distance: number }
  | { kind: 'wall'; distance: number };

export class Combat {
  arms: Arms = UNARMED;
  aiming = false;
  /** Where the sights are on screen, from -1 to 1, and what is under them. Read by the crosshair. */
  readonly sight = { shown: false, x: 0, y: 0, wide: 0, foe: false, hit: 0, down: 0 };
  /** Seconds since anyone last fired. */
  quiet = 99;
  private target: Foe | null = null;
  private raised = 0;
  private noise = 0;

  constructor(private readonly f: Field) {}

  give(gun: Gun, rounds: number) {
    this.arms = take(this.arms, gun, rounds);
  }
  /** Brings out a gun you already own. */
  draw(gun: Gun) {
    if (this.arms.loaded[gun] !== undefined) this.arms = { ...this.arms, held: gun, reloading: 0 };
  }
  shape(gun: Gun) {
    return this.f.guns.get(gun);
  }

  private foes(): Foe[] {
    return [
      ...this.f.gunmen.standing.map((who): Foe => ({ kind: 'gunman', who })),
      ...this.f.police.guards.filter((g) => g.down <= 0).map((who): Foe => ({ kind: 'guard', who })),
    ];
  }
  private chest(foe: Foe) {
    const { x, y, z } = foe.who.person.root.position;
    return new Vector3(x, y + (foe.kind === 'gunman' && foe.who.low ? 0.85 : 1.25), z);
  }
  /** Without a mouse, the sights settle on whoever is closest to the middle of the view. */
  private seek(from: Vector3, range: number): Foe | null {
    const view = this.f.camera.getWorldDirection(new Vector3());
    let best: Foe | null = null;
    let top = 0.8;
    for (const foe of this.foes()) {
      // officers are only picked out once they are after you, so nobody shoots one by accident
      if (foe.kind === 'guard' && !foe.who.sees) continue;
      const to = this.chest(foe).sub(from);
      const d = to.length();
      if (d > range) continue;
      to.divideScalar(d);
      const score = to.dot(view) - d * 0.0016 + (foe.who === this.target?.who ? 0.05 : 0);
      if (score > top && castWorld(this.f.world, from, to, d - 0.5) === null) {
        top = score;
        best = foe;
      }
    }
    return best;
  }

  update(dt: number, intent: Intent, busy: boolean) {
    const { player, input, camera, sound } = this.f;
    this.quiet += dt;
    this.noise -= dt;
    const before = this.arms.reloading;
    this.arms = settle(this.arms, dt);
    if (before > 0 && this.arms.reloading === 0) sound.cue('rack', 0.6);
    const riding = player.vehicle !== null;
    if (intent.pressed.swap || (!riding && intent.pressed.horn)) {
      this.arms = swap(this.arms);
      sound.cue('empty', 0.7);
    }
    if ((!riding && intent.pressed.radio) || (this.arms.held && !this.arms.loaded[this.arms.held])) this.refill();
    const gun = busy || player.mode === 'glide' ? null : this.arms.held;
    const shape = gun ? (this.f.guns.get(gun) ?? null) : null;
    player.person.hold(riding ? null : shape, this.f.material);
    this.sight.hit = Math.max(0, this.sight.hit - dt);
    this.sight.down = Math.max(0, this.sight.down - dt);
    if (!gun) {
      this.aiming = false;
      this.target = null;
      this.sight.shown = false;
      this.raised = 0;
      player.person.aim = damp(player.person.aim, 0, 10, dt);
      this.report();
      return;
    }
    const firing = intent.held.fire;
    this.aiming = intent.held.aim || (firing && !input.precise);
    this.raised = firing || this.aiming ? 1.1 : this.raised - dt;
    const shoulder = player.position.clone().setY(player.position.y + (riding ? 1.3 : 1.5));
    this.target = input.precise ? null : this.seek(shoulder, GUNS[gun].range);
    const at = this.target ? this.chest(this.target) : this.gaze();
    if (this.raised > 0 && !riding) {
      player.face(Math.atan2(at.x - player.position.x, at.z - player.position.z), dt);
      player.person.pitch = damp(
        player.person.pitch,
        Math.atan2(at.y - shoulder.y, Math.hypot(at.x - shoulder.x, at.z - shoulder.z)),
        14,
        dt,
      );
    }
    player.person.aim = damp(player.person.aim, this.raised > 0 && !riding ? 1 : 0, 12, dt);
    if (firing) this.trigger(gun, shoulder, at, intent.pressed.fire);
    this.frame(at, camera);
    this.report();
  }
  private refill() {
    const next = reload(this.arms);
    if (next !== this.arms) this.f.sound.cue('reload', 0.8);
    this.arms = next;
  }
  /** What the middle of the view is pointing at. */
  private gaze() {
    const { camera, player, world } = this.f;
    const dir = camera.getWorldDirection(new Vector3());
    // start level with the player, so nothing between them and the camera gets in the way
    const skip = camera.position.distanceTo(player.position.clone().setY(player.position.y + 1.4)) * 0.92;
    const from = camera.position.clone().addScaledVector(dir, skip);
    const met = this.meet(from, dir, 160);
    const wall = castWorld(world, from, dir, 160) ?? 160;
    return from.addScaledVector(dir, Math.min(wall, met?.distance ?? 160));
  }
  private trigger(gun: Gun, from: Vector3, at: Vector3, fresh: boolean) {
    const { arms, result } = pull(this.arms, fresh);
    this.arms = arms;
    if (result === 'empty') this.f.sound.cue('empty', 0.8);
    if (result !== 'fire') return;
    const { player, sound, effects, rig, crowd } = this.f;
    this.quiet = 0;
    const [a, b] = SOUNDS[gun];
    sound.cue(b && Math.random() < 0.5 ? b : a);
    rig.jolt(gun === 'shotgun' ? 0.5 : 0.16);
    const muzzle = player.vehicle ? from.clone() : player.person.muzzle(new Vector3());
    const cone = spread(gun, { aiming: this.aiming, speed: player.vehicle ? 3 : player.speed, kick: arms.kick });
    for (let i = 0; i < GUNS[gun].pellets; i++) {
      const dir = at.clone().sub(from).normalize();
      dir.x += (Math.random() - 0.5) * 2 * cone;
      dir.y += (Math.random() - 0.5) * 2 * cone;
      dir.z += (Math.random() - 0.5) * 2 * cone;
      dir.normalize();
      const met = this.meet(from, dir, GUNS[gun].range);
      const end = from.clone().addScaledVector(dir, met?.distance ?? GUNS[gun].range);
      if (i < 3) effects.shot(muzzle, end);
      if (met) this.land(gun, met, end);
    }
    crowd.scare(player.position.x, player.position.y, player.position.z, 60);
    if (this.noise <= 0) {
      this.noise = 1.6;
      this.f.crime('gunfire');
    }
  }

  /** The first thing along a line: a person, a vehicle or the scenery. */
  private meet(from: Vector3, dir: Vector3, range: number): Meeting | null {
    const wall = castWorld(this.f.world, from, dir, range);
    let best: Meeting | null = wall === null ? null : { kind: 'wall', distance: wall };
    const near = () => best?.distance ?? range;
    const line = { x: from.x, y: from.y, z: from.z, dx: dir.x, dy: dir.y, dz: dir.z };
    for (const foe of this.foes()) {
      const { x, y, z } = foe.who.person.root.position;
      const hit = strike(
        line,
        { x, y, z, height: foe.kind === 'gunman' && foe.who.low ? 1.2 : 1.8, radius: 0.36 },
        near(),
      );
      if (hit) best = { ...foe, ...hit };
    }
    for (const v of this.f.garage.all) {
      if (v === this.f.player.vehicle || v.position.distanceTo(from) > near() + 7) continue;
      const d = v.pierce(from, dir);
      if (d !== null && d < near()) best = { kind: 'car', who: v, distance: d };
    }
    return best;
  }
  private land(gun: Gun, met: Meeting, at: Vector3) {
    const { effects, sound, gunmen, police } = this.f;
    if (met.kind === 'wall') {
      effects.puff(at, 0.28);
      return;
    }
    if (met.kind === 'car') {
      effects.puff(at, 0.22);
      sound.cue(Math.random() < 0.5 ? 'metal-1' : 'metal-2', 0.5);
      met.who.health = Math.max(0, met.who.health - damage(gun, met.distance, false) * 0.24);
      this.f.struck(met.who, damage(gun, met.distance, false) * 0.3);
      return;
    }
    this.sight.hit = 0.16;
    const pain = damage(gun, met.distance, met.head);
    if (met.kind === 'gunman') {
      if (gunmen.wound(met.who, pain)) this.sight.down = 0.4;
      return;
    }
    if (police.wound(met.who, pain)) this.sight.down = 0.4;
    this.f.crime('officer');
  }
  /** Blast damage around a burning vehicle. */
  explode(at: Vector3) {
    const { gunmen, police, player, effects, sound, rig, crowd } = this.f;
    const d = player.position.distanceTo(at);
    sound.cue('blast', 1 - Math.min(0.95, d / 140));
    rig.jolt(Math.max(0, 1 - d / 40));
    crowd.scare(at.x, at.y, at.z, 70);
    for (let i = 0; i < 16; i++)
      effects.puff(
        at.clone().add(new Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4)),
        5,
      );
    const force = (p: Vector3) => Math.max(0, 1 - p.distanceTo(at) / 8.5) * 150;
    for (const g of gunmen.standing) gunmen.wound(g, force(g.person.root.position));
    for (const g of police.guards) police.wound(g, force(g.person.root.position));
    if (!player.vehicle) this.f.hurt(force(player.position) * 0.6);
  }

  private frame(at: Vector3, camera: PerspectiveCamera) {
    const p = at.clone().project(camera);
    const { sight } = this;
    sight.shown = p.z < 1;
    [sight.x, sight.y] = this.target ? [p.x, p.y] : [0, 0];
    sight.wide = this.arms.kick;
    if (this.target) sight.foe = true;
    else {
      const dir = camera.getWorldDirection(new Vector3());
      const met = this.meet(camera.position.clone().addScaledVector(dir, 3), dir, 90);
      sight.foe = met?.kind === 'gunman' || (met?.kind === 'guard' && met.who.sees);
    }
  }
  private report() {
    const { held, loaded, spare, reloading } = this.arms;
    state.set(Weapon, {
      gun: held ?? '',
      loaded: held ? (loaded[held] ?? 0) : 0,
      spare: held ? (spare[held] ?? 0) : 0,
      reloading: reloading > 0,
    });
  }
}
