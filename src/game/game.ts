/** Wires every system together and runs the frame loop. */
import { Mesh, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three/webgpu';

import { Garage } from '../actors/garage';
import { loadCast, type Look, Person } from '../actors/people';
import { Player } from '../actors/player';
import { NET } from '../actors/roadnet';
import { Traffic } from '../actors/traffic';
import type { Controls, Vehicle } from '../actors/vehicle';
import { createPhysics } from '../core/physics';
import { detectTier, type Quality, type Tier, TIERS } from '../core/quality';
import { Graphics } from '../core/renderer';
import { U } from '../core/shared';
import { blank, m, nameOf } from '../i18n';
import { arrest, cool, type Crime, forceFor, heatLevel, offend, stormFor } from '../logic/heat';
import { clamp, damp } from '../logic/math';
import type { Text } from '../logic/mission';
import { nearestNode, route, type Stretch } from '../logic/network';
import { collect } from '../logic/save';
import { flow, phase } from '../state/flow';
import { useStore } from '../state/settings';
import {
  Camera35,
  Clock,
  fadeNotice,
  HeatState,
  notify,
  Prompt,
  Ride,
  Vitals,
  Whereabouts,
  world as state,
} from '../state/traits';
import { Sound, STATIONS } from '../systems/audio';
import { Blobs } from '../systems/blobs';
import { CameraRig } from '../systems/camera';
import { Crowd } from '../systems/crowd';
import { Effects, tigerGeometry } from '../systems/effects';
import { Navigation } from '../systems/navigation';
import { Input, type Intent } from '../systems/input';
import { Police } from '../systems/police';
import { SPOTS } from '../world/campus';
import { FOOTPRINTS } from '../world/city';
import { groundY, placeAt, roadsNear, terrainY } from '../world/layout';
import { JUNCTIONS, lanes } from '../world/roads';
import { buildWorld, type World } from '../world/world';
import { Director } from './director';
import { LANDMARKS, SCENES, syncTargets, TARGETS, TIGERS } from './story';

const FIXED = 1 / 60;
const LIFTS = [
  { at: SPOTS.liftBase, to: { ...SPOTS.liftRoof, y: SPOTS.liftRoof.y + 0.2 }, text: m.lift_up },
  { at: SPOTS.liftRoof, to: { x: SPOTS.liftBase.x, y: 58.1, z: 72 }, text: m.lift_down },
];
const STOPS = [
  { at: SPOTS.mtr, name: 'HKU', zh: '香港大學' },
  { at: SPOTS.mtrSaiYingPun, name: 'Sai Ying Pun', zh: '西營盤' },
  { at: SPOTS.mtrPier, name: 'Harbourfront', zh: '西環海旁' },
];
export type Progress = (label: Text, amount: number) => void;

export class Game {
  readonly inputs = new Map<Vehicle, Controls>();
  gps: Stretch[] = [];
  private accumulator = 0;
  private last = performance.now();
  private time = 0;
  private bolted = 0;
  private saved = 0;
  private lift = 0;
  private fadeAt = 0;
  private afterFade: (() => void) | null = null;
  private readonly tigers: { mesh: Mesh; index: number }[] = [];
  private gpsTimer = 0;
  private tock = 0;
  /** Black-out amount for transitions, 0–1. */
  veil = 0;

  private constructor(
    readonly scene: Scene,
    readonly camera: PerspectiveCamera,
    readonly gfx: Graphics,
    readonly world: World,
    readonly garage: Garage,
    readonly traffic: Traffic,
    readonly crowd: Crowd,
    readonly police: Police,
    readonly player: Player,
    readonly rig: CameraRig,
    readonly effects: Effects,
    readonly sound: Sound,
    readonly input: Input,
    readonly physics: Awaited<ReturnType<typeof createPhysics>>,
    readonly cast: Map<string, Look>,
    private readonly blobs: Blobs | null,
  ) {
    this.director = new Director({
      garage: this.garage,
      player: this.player,
      effects: this.effects,
      setMinutes: (minutes) => {
        this.world.sky.minutes = minutes;
      },
      heat: (points) => {
        state.set(HeatState, { points, unseen: 0 });
      },
      fade: (then) => {
        this.fade(then);
      },
      clearPolice: () => {
        this.police.clear();
      },
      calm: () => {
        this.world.sky.storm = 0.03;
        state.set(HeatState, { points: 0, unseen: 0, storm: 0.03 });
      },
    });
  }

  static async create(stage: HTMLElement, tier: Tier | 'auto', forceWebGL: boolean, progress: Progress): Promise<Game> {
    progress(m.load_signal, 0.03);
    await Promise.all(
      ['900 40px "Chiron Hei HK"', '700 40px "Barlow Semi Condensed"', '600 40px "Barlow Semi Condensed"'].map((f) =>
        document.fonts.load(f, '龍A'),
      ),
    );
    const q: Quality = TIERS[tier === 'auto' ? detectTier() : tier];
    const gfx = await Graphics.create(stage, q, forceWebGL);
    const scene = new Scene();
    const w = await buildWorld(scene, gfx, q, progress);
    syncTargets();
    progress(m.load_physics, 0.8);
    const physics = await createPhysics();
    progress(m.load_people, 0.88);
    const cast = await loadCast(w.person, q.lite);
    const look = (n: string): Look => {
      const l = cast.get(n);
      if (!l) throw new Error(`No look ${n}`);
      return l;
    };
    const nav = await Navigation.load();
    const garage = new Garage(physics, w.mats['body'], q.lite);
    const player = new Player(physics, look('kit'), w.mats['body']);
    const effects = new Effects();
    scene.add(garage.group, player.group, effects.group);
    const blobs = q.lite ? new Blobs(w.mats['blob']) : null;
    if (blobs) scene.add(blobs.mesh);
    const camera = new PerspectiveCamera(60, 1, 0.2, 5200);
    const game = new Game(
      scene,
      camera,
      gfx,
      w,
      garage,
      new Traffic(garage, q.cars),
      new Crowd(scene, cast, nav, camera, q.people),
      new Police(scene, physics, garage, cast),
      player,
      new CameraRig(camera, physics),
      effects,
      new Sound(),
      new Input(gfx.renderer.domElement),
      physics,
      cast,
      blobs,
    );
    game.populate(w.mats['body'], look);
    gfx.compose(scene, camera);
    gfx.resize(camera);
    window.addEventListener('resize', () => {
      gfx.resize(camera);
    });
    progress(m.load_ready, 1);
    return game;
  }
  readonly director: Director;

  private populate(body: Parameters<typeof tigerMesh>[0], look: (n: string) => Look) {
    this.world.weather.onThunder = (p) => {
      this.sound.thunder(p);
    };
    this.traffic.onBell = (at) => {
      const d = at.distanceTo(this.player.position);
      if (d < 110) this.sound.dingDing(1 - d / 120);
    };
    this.crowd.onBump = () => {
      this.crime('bump');
      this.sound.crash(0.4);
    };
    for (const [index, p] of TIGERS.entries()) {
      const mesh = tigerMesh(body);
      mesh.position.set(...p);
      mesh.visible = !useStore.getState().save.tigers.includes(index);
      this.scene.add(mesh);
      this.tigers.push({ mesh, index });
    }
    // the regulars: people with somewhere to be in the story
    const cafe = TARGETS['cafe'];
    for (const [name, x, y, z, ry, clip] of [
      ['lin', cafe.x - 1.6, cafe.y, cafe.z - 0.4, 0.3, 'talkF'],
      ['dot', SPOTS.courtyard.x + 1.5, 55.08, SPOTS.courtyard.z - 1.7, 0.9, 'talkF'],
      ['bing', -9.8, 11.6, -207.5, -0.8, 'phone'],
      ['sung', 58, 3.3, -330.5, 1.6, 'talk'],
      ['dot', 203.4, 162.4, 386.5, 2.2, 'look'],
    ] as const) {
      const p = new Person(look(name));
      p.root.position.set(x, y, z);
      p.root.rotation.y = ry;
      p.play(clip);
      this.scene.add(p.root);
      this.extras.push(p);
    }
    for (const [x, z, a, kind] of [
      [128, -40.5, Math.PI / 2, 'taxi'],
      [70, -40.6, Math.PI / 2, 'sedan'],
      [160, 26, 0, 'sedan'],
      [157, 18, 0, 'coupe'],
      [30, -330, 0.3, 'van'],
      [178, 352, 1.4, 'sedan'],
    ] as const) {
      const v = this.garage.spawn(kind, x, groundY(x, z) + 0.2, z, a, true);
      v.pinned = true;
    }
    this.player.teleport(cafe.x + 0.2, cafe.y, cafe.z + 0.2, Math.PI / 2);
    this.rig.snap(this.player.position, 0.6);
    this.player.person.play('idle');
  }
  private readonly extras: Person[] = [];

  fade(then: () => void) {
    this.fadeAt = 0.7;
    this.afterFade = then;
  }

  crime(c: Crime) {
    const h = state.get(HeatState);
    if (h) state.set(HeatState, offend(h, c));
  }

  /** Begins (or continues) play from the title screen. */
  async begin() {
    await this.sound.start();
    const { settings, save } = useStore.getState();
    this.sound.levels(settings.music, settings.effects);
    state.set(Vitals, { health: 100, arrest: 0, cash: save.cash });
    const start = Math.min(save.chapter, 5);
    if (start >= 1 && start < 5) {
      const at = start === 2 ? { x: -9, y: 11.6, z: -203 } : start === 4 ? { x: 40, y: 3.4, z: -326 } : SPOTS.forecourt;
      this.player.teleport(at.x, at.y, at.z, 0);
    }
    this.rig.snap(this.player.position, this.player.heading);
    flow.send({ type: 'START' });
    this.director.start(start);
  }

  /** Runs `draw` on the game clock, at most `hz` times a second, until the returned function is called. */
  onDisplay(draw: () => void, hz = 60) {
    const display = { draw, every: 1 / hz, wait: 0 };
    this.displays.add(display);
    return () => {
      this.displays.delete(display);
    };
  }
  private readonly displays = new Set<{ draw: () => void; every: number; wait: number }>();
  private paint(dt: number) {
    for (const d of this.displays) {
      d.wait -= dt;
      if (d.wait > 0) continue;
      d.wait = d.every;
      d.draw();
    }
  }

  loop() {
    void this.gfx.renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt);
      this.gfx.render();
      this.gfx.govern(dt, this.camera);
    });
  }

  /** Advances the whole game by `dt` seconds. Deterministic apart from input, so tests can call it directly. */
  tick(dt: number) {
    const mode = phase();
    if (this.talking && mode === 'playing') this.faceGoal();
    this.talking = mode === 'scene';
    this.time += dt;
    U.t.value = this.time;
    const intent = this.input.read();
    if (mode === 'playing') this.play(dt, intent);
    else if (mode === 'title' || mode === 'loading') this.attract(dt);
    else if (mode === 'scene' || mode === 'choice' || mode === 'ending') this.converse(dt);
    if (mode === 'scene' && intent.pressed.enter) flow.send({ type: 'NEXT' });
    if (mode === 'paused' && intent.pressed.map) flow.send({ type: 'RESUME' });
    this.fadeStep(dt);
    this.paint(dt);
    if (mode !== 'paused') {
      this.ambient(dt);
      fadeNotice(dt);
    }
    const v = this.player.vehicle;
    const rpm = v ? clamp((Math.abs(v.speed) % 13) / 13) * 0.7 + clamp(Math.abs(v.speed) / v.model.top) * 0.3 : 0;
    const siren = this.police.units.reduce(
      (loudest, u) => Math.max(loudest, 1 - u.car.position.distanceTo(this.player.position) / 130),
      0,
    );
    this.sound.update({
      rpm,
      load: v ? Math.abs(this.inputs.get(v)?.throttle ?? 0) : 0,
      riding: v !== null,
      slip: v?.slip ?? 0,
      storm: U.storm.value,
      gust: U.gust.value * U.storm.value,
      siren: Math.max(0, siren),
      t: this.time,
      paused: mode === 'paused',
    });
  }

  /** After a conversation, turn towards the next objective so the player starts out looking the right way. */
  private faceGoal() {
    const { player, director } = this;
    const { target } = director;
    if (target && !player.vehicle)
      player.heading = Math.atan2(target.x - player.position.x, target.z - player.position.z);
    this.rig.snap(player.position, player.heading);
  }
  private talking = false;

  private fadeStep(dt: number) {
    if (this.fadeAt > 0) {
      this.fadeAt -= dt;
      this.veil = Math.min(1, this.veil + dt * 2.6);
      if (this.fadeAt <= 0) {
        this.afterFade?.();
        this.afterFade = null;
        this.rig.snap(this.player.position, this.player.heading);
      }
    } else this.veil = Math.max(0, this.veil - dt * 1.7);
  }

  /** Slow helicopter move behind the title. On wide screens the subject sits right of the nameplate. */
  private attract(dt: number) {
    const a = 3.5 + Math.sin(this.time * 0.035) * 0.42;
    const { camera } = this;
    camera.position.set(98 + Math.sin(a) * 104, 80 + Math.sin(this.time * 0.05) * 7, 4 + Math.cos(a) * 104);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(98, 66, 4);
    if (camera.aspect > 1.2) camera.rotateY(0.2);
    camera.updateMatrixWorld();
    this.simulate(dt);
  }
  /** Cuts between the two people talking. Someone on the phone gets a close shot of their own face. */
  private film() {
    const { player } = this;
    const { scene, line } = flow.getSnapshot().context;
    const said = SCENES[scene]?.at(line);
    if (!said || player.vehicle) return false;
    const kit = player.position;
    const other = this.extras
      .map((e) => e.root)
      .filter((r) => r.position.distanceTo(kit) < 7)
      .toSorted((a, b) => a.position.distanceToSquared(kit) - b.position.distanceToSquared(kit))
      .at(0);
    const face = new Vector3();
    const eye = new Vector3();
    if (!other) {
      const h = player.heading;
      face.set(kit.x, kit.y + 1.42, kit.z);
      eye.set(kit.x + Math.sin(h + 0.5) * 2.2, kit.y + 1.55, kit.z + Math.cos(h + 0.5) * 2.2);
      this.rig.film(eye, face, 38);
      return true;
    }
    const between = new Vector3().subVectors(other.position, kit).setY(0);
    player.heading = Math.atan2(between.x, between.z);
    other.rotation.y = player.heading + Math.PI;
    const [speaker, listener] = said.who === 'kit' ? [kit, other.position] : [other.position, kit];
    const toward = new Vector3().subVectors(speaker, listener).setY(0).normalize();
    face.copy(speaker).setY(speaker.y + 1.36);
    eye
      .copy(listener)
      .addScaledVector(toward, -0.95)
      .add(new Vector3(toward.z * 0.62, 1.66, -toward.x * 0.62));
    this.rig.film(eye, face, 36);
    return true;
  }
  /** The last shot: morning over the hill, the campus and the harbour. */
  private vista() {
    this.world.sky.minutes = 6 * 60 + 34;
    const drift = Math.sin(this.time * 0.04) * 26;
    this.camera.position.set(214 + drift, 214, 452);
    this.camera.lookAt(40 + drift * 0.4, 40, -330);
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  private converse(dt: number) {
    const p = this.player.position;
    this.inputs.clear();
    if (this.player.vehicle) this.inputs.set(this.player.vehicle, { throttle: 0, steer: 0, handbrake: true });
    this.simulate(dt);
    this.player.velocity.set(0, this.player.velocity.y, 0);
    this.player.animate(dt, false);
    if (phase() === 'ending') {
      this.vista();
      return;
    }
    if (this.film()) return;
    this.rig.update(
      dt,
      { x: -dt * 0.05, y: 0 },
      { target: p, distance: this.player.vehicle ? 6.4 : 3.4, height: 1.45, fov: 44, behind: null, speed: 0 },
      false,
    );
  }

  private simulate(dt: number, step?: (h: number) => void) {
    this.accumulator = Math.min(this.accumulator + dt, FIXED * 6);
    while (this.accumulator >= FIXED) {
      step?.(FIXED);
      this.garage.step(FIXED, U.wet.value, this.inputs);
      this.physics.timestep = FIXED;
      this.physics.step();
      this.accumulator -= FIXED;
    }
    this.garage.sync(dt, this.camera.position);
  }

  private play(dt: number, intent: Intent) {
    const { player, rig, director } = this;
    const { settings } = useStore.getState();
    if (intent.pressed.map) {
      this.input.release();
      flow.send({ type: 'PAUSE' });
      return;
    }
    const look = {
      x: intent.lookX * settings.sensitivity,
      y: intent.lookY * settings.sensitivity * (settings.invert ? -1 : 1),
    };
    const v = player.vehicle;
    // AI drivers wrote their inputs last frame; only drop entries whose driver has gone
    for (const car of this.inputs.keys())
      if (!this.garage.has(car) || (car !== v && !this.driven(car))) this.inputs.delete(car);
    if (v)
      this.inputs.set(v, {
        throttle: clamp(-intent.y + intent.gas, -1, 1),
        steer: -intent.x,
        handbrake: intent.held.jump,
      });
    let hurt = 0;
    const lift = this.updraft();
    let first = true;
    this.simulate(dt, (h) => {
      const quiet: Intent = first ? intent : { ...intent, pressed: { ...intent.pressed, jump: false } };
      hurt += player.step(h, quiet, rig.yaw, {
        windX: U.wind.value.x * U.gust.value,
        windZ: U.wind.value.y * U.gust.value,
        storm: U.storm.value,
        lift,
      });
      first = false;
    });
    const photo = state.get(Camera35)?.active ?? false;
    player.animate(dt, photo);
    this.traffic.update(dt, player.position, v, U.storm.value);
    this.crowd.update(dt, player.position, this.garage.all, v, U.storm.value);
    this.justice(dt, hurt);
    director.update(dt, this.inputs);
    this.interact(intent);
    this.collectables(intent, photo);
    U.brake.value = damp(U.brake.value, v && intent.y > 0.1 && v.speed > 1 ? 1 : 0, 14, dt);
    U.speed.value = clamp(player.speed / 45);
    const fast = clamp(player.speed / 42);
    const big = v ? Math.max(5.2, v.model.half[2] * 2.35) : 4.4;
    const eye = v ? v.model.half[1] * 1.5 + 0.55 : 1.52;
    const front = photo
      ? { distance: 0.4, fov: 34 }
      : { distance: big + fast * 2.6 + (player.mode === 'glide' ? 3 : 0), fov: 58 + fast * 20 };
    rig.update(
      dt,
      look,
      {
        target: player.position,
        height: eye,
        behind: v || player.mode === 'glide' ? player.heading : null,
        speed: player.speed,
        ...front,
      },
      settings.shake,
    );
    this.effects.update(dt, v, new Quaternion().copy(this.camera.quaternion));
    this.report(dt);
  }

  /** Rising air over the campus edge and in the flight rings, so a good line keeps you up. */
  private updraft() {
    const p = this.player.position;
    if (this.player.mode !== 'glide') return 0;
    const slope = p.z < 40 && p.z > -150 ? 0.9 : 0.2;
    const c = this.director.step?.kind === 'rings' ? 1.1 : 0;
    return slope + c;
  }

  private justice(dt: number, fall: number) {
    const { player } = this;
    const v = player.vehicle;
    const vit = state.get(Vitals);
    const heat = state.get(HeatState);
    if (!vit || !heat) return;
    let { health } = vit;
    health -= fall;
    if (fall > 0) {
      this.rig.jolt(0.6);
      this.sound.crash(0.5);
    }
    for (const c of this.garage.all) {
      if (c.impact < 2.4 || !c.simulated) continue;
      c.health = Math.max(0, c.health - (c.impact - 2) * 1.7);
      if (c !== v) continue;
      this.rig.jolt(c.impact / 13);
      this.sound.crash(c.impact / 14);
      health -= Math.max(0, c.impact - 9) * 1.9;
      const q = this.director.quarry?.car;
      if (q && q.position.distanceTo(c.position) < c.model.half[2] + q.model.half[2] + 1.2)
        this.director.signal({ type: 'hit', amount: Math.min(34, c.impact * 4.2) });
      if (this.police.units.some((u) => u.car.position.distanceTo(c.position) < 5.5)) this.crime('ram');
      else if (c.impact > 5 && this.bolted <= 0) {
        this.crime('wreck');
        this.bolted = 2;
      }
    }
    this.bolted -= dt;
    for (const c of this.garage.all)
      if (c.simulated && c.health < 42 && Math.random() < dt * (c.health < 15 ? 16 : 7))
        this.effects.puff(
          new Vector3()
            .copy(c.position)
            .addScaledVector(c.forward, c.model.half[2] * 0.75)
            .setY(c.position.y + 1),
          1.5,
        );
    if (v && v.slip > 4.2 && Math.random() < dt * 26)
      this.effects.puff(
        new Vector3()
          .copy(v.position)
          .addScaledVector(v.forward, -v.model.half[2] * 0.7)
          .setY(v.position.y + 0.25),
        0.9,
      );
    const force = forceFor(heat.points);
    const seen = this.police.update(dt, player, force, this.inputs);
    const cooled = cool(heat, dt, seen);
    const storm = stormFor(cooled.points, this.director.forecast);
    state.set(HeatState, { ...cooled, storm });
    const held = arrest(vit.arrest, dt, heat.points > 0 ? this.police.nearest : Infinity, player.speed);
    const drowned = player.position.y < -1.2;
    if (health < 100 && heat.points <= 0) health = Math.min(100, health + dt * 2.2);
    U.hurt.value = damp(U.hurt.value, clamp((60 - health) / 60) + held * 0.4, 5, dt);
    state.set(Vitals, { health: Math.max(0, health), arrest: held });
    if (held >= 1) this.fall('nicked');
    else if (health <= 0 || drowned) this.fall('wiped');
  }

  private fall(how: 'nicked' | 'wiped') {
    this.input.release();
    flow.send({ type: 'DOWN', how });
  }
  /** Back on your feet: on campus if you were caught, by the pond if you were hurt. */
  respawn() {
    const { save, record } = useStore.getState();
    record({ cash: Math.round(save.cash * 0.9) });
    state.set(HeatState, { points: 0, unseen: 0 });
    state.set(Vitals, { health: 100, arrest: 0 });
    this.police.clear();
    flow.send({ type: 'RESPAWN' });
    if (this.director.step) this.director.signal({ type: 'fail', reason: 'taken' });
    else
      this.fade(() => {
        this.player.leave(() => false);
        this.player.teleport(SPOTS.lilyPond.x, SPOTS.lilyPond.y, 82, 0);
      });
  }

  private driven(car: Vehicle) {
    return this.director.quarry?.car === car || this.police.units.some((u) => u.car === car);
  }

  private interact(intent: Intent) {
    const { player, director } = this;
    const p = player.position;
    let prompt = blank;
    if (player.vehicle) {
      const v = player.vehicle;
      if (intent.pressed.enter && Math.abs(v.speed) < 9) {
        player.leave((x, z) => FOOTPRINTS.some((f) => Math.abs(x - f.x) < f.w / 2 && Math.abs(z - f.z) < f.d / 2));
        v.occupied = false;
      }
      if (intent.pressed.horn) this.sound.honk(v.model.mass > 2400);
      if (intent.pressed.radio) {
        this.sound.tune(this.sound.station + 1);
        const s = STATIONS[this.sound.station];
        const { onAir } = this.sound;
        notify(
          () => nameOf(s),
          () => (onAir ? nameOf(onAir) : blank()),
        );
      }
      if (intent.pressed.recover || v.position.y < -1) this.recover(v);
      state.set(Prompt, { text: blank });
      return;
    }
    if (director.offer(p)) {
      if (intent.pressed.enter)
        this.fade(() => {
          const to = LIFTS[0].to;
          player.teleport(to.x, to.y, to.z, Math.PI);
          director.signal({ type: 'use', place: 'lift' });
        });
      return;
    }
    const car = this.garage.all
      .filter((c) => c.kind !== 'tram' && c.health > 0 && c.position.distanceTo(p) < c.model.half[2] + 1.9)
      .toSorted((a, b) => a.position.distanceToSquared(p) - b.position.distanceToSquared(p))
      .at(0);
    const door = LIFTS.find((l) => Math.hypot(p.x - l.at.x, p.z - l.at.z) < 4 && Math.abs(p.y - l.at.y) < 3);
    const stop = STOPS.findIndex((s) => Math.hypot(p.x - s.at.x, p.z - s.at.z) < 4.5 && Math.abs(p.y - s.at.y) < 4);
    if (car && player.mode === 'foot') {
      prompt = () => (car.occupied ? m.enter_borrow : m.enter_vehicle)({ vehicle: nameOf(car.model) });
      if (intent.pressed.enter) this.board(car);
    } else if (door) {
      prompt = door.text;
      if (intent.pressed.enter)
        this.fade(() => {
          player.teleport(door.to.x, door.to.y, door.to.z);
        });
    } else if (stop >= 0) {
      const next = STOPS[(stop + 1) % STOPS.length];
      prompt = () => m.train_to({ station: nameOf(next) });
      if (intent.pressed.enter)
        this.fade(() => {
          player.teleport(next.at.x, next.at.y + 0.3, next.at.z);
        });
    }
    state.set(Prompt, { text: prompt });
    if (intent.pressed.kick && player.grounded && player.busy <= 0) {
      player.act('kick', 0.75);
      const [fx, fz] = [Math.sin(player.heading), Math.cos(player.heading)];
      const hit = this.crowd.walks.find((w) => {
        const at = w.person.root.position;
        return w.down <= 0 && Math.hypot(at.x - p.x - fx, at.z - p.z - fz) < 1.3;
      });
      if (hit) {
        hit.down = 2.6;
        hit.person.play('knock', 1, 0.08);
        this.crime('shove');
      }
    }
  }
  private board(car: Vehicle) {
    car.release();
    if (car.occupied) this.crime('joyride');
    car.occupied = true;
    this.player.board(car);
    this.director.signal({ type: 'entered', vehicle: car.kind });
    notify(() => nameOf(car.model));
  }
  /** Puts a stranded vehicle back on the nearest street. */
  private recover(v: Vehicle) {
    const n = roadsNear(v.position.x, v.position.z, 140)[0];
    if (!n) return;
    const { road: r, i } = n;
    const a = Math.atan2(r.tx[i], r.tz[i]);
    v.place(r.x[i] + r.tz[i] * 2, r.y[i] + 0.6, r.z[i] - r.tx[i] * 2, a);
  }

  private collectables(intent: Intent, photo: boolean) {
    const p = this.player.position;
    const { save, record } = useStore.getState();
    for (const t of this.tigers) {
      if (!t.mesh.visible) continue;
      t.mesh.rotation.y = this.time * 1.4;
      if (t.mesh.position.distanceTo(p) > 2.2 + (this.player.vehicle ? 2 : 0)) continue;
      t.mesh.visible = false;
      const tigers = collect(save.tigers, t.index);
      record({ tigers, cash: save.cash + 150 });
      notify(m.tiger_title, () => m.tiger_body({ found: tigers.length, total: TIGERS.length }), 'good');
    }
    if (intent.pressed.photo && this.player.mode === 'foot') {
      if (!photo) this.rig.level();
      state.set(Camera35, { active: !photo, hint: photo ? blank : m.photo_hint });
    }
    if (photo && (intent.pressed.jump || intent.pressed.enter)) this.shoot();
  }
  private shoot() {
    U.flash.value = 1.4;
    this.sound.crash(0.05);
    const { save, record } = useStore.getState();
    const view = this.camera.getWorldDirection(new Vector3());
    const framed = (x: number, y: number, z: number, max: number) => {
      const d = new Vector3(x, y, z).sub(this.camera.position);
      return d.length() < max && d.normalize().dot(view) > 0.9;
    };
    const pier = TARGETS['pier'];
    if (this.director.step?.kind === 'photo') {
      if (framed(pier.x, pier.y + 1, pier.z, 170)) {
        this.director.signal({ type: 'photo', place: 'pier' });
        state.set(Camera35, { active: false, hint: blank });
      } else notify(m.photo_missed, m.photo_missed_body, 'bad');
      return;
    }
    const mark = LANDMARKS.find((l) => framed(l.x, l.y, l.z, l.r * 1.9));
    if (!mark) return;
    if (!save.photos.includes(mark.id)) record({ photos: collect(save.photos, mark.id), cash: save.cash + 80 });
    notify(() => nameOf(mark), mark.fact, 'good');
  }

  private ambient(dt: number) {
    const { sky, weather, harbour } = this.world;
    if (phase() === 'playing') sky.minutes += dt * 0.42;
    const target =
      phase() === 'playing' || phase() === 'scene'
        ? (state.get(HeatState)?.storm ?? 0)
        : phase() === 'title' || phase() === 'loading'
          ? 0.08
          : this.director.forecast;
    sky.storm = damp(sky.storm, target, target < sky.storm ? 0.16 : 0.32, dt);
    weather.update(dt, sky.storm, this.time, this.camera.position);
    harbour.update(this.time, sky.storm);
    sky.dome.position.copy(this.camera.position);
    this.world.focus(this.camera.position);
    sky.update(phase() === 'title' || phase() === 'loading' ? new Vector3(98, 55, -20) : this.player.position);
    U.player.value.copy(this.player.position);
    this.appear();
    this.effects.light(this.player.position, this.camera.position, this.player.vehicle === null);
    for (const e of this.extras) if (e.root.position.distanceToSquared(this.camera.position) < 8000) e.update(dt);
    if (phase() === 'title' || phase() === 'loading') this.garage.sync(0, this.camera.position);
  }

  /** Level of detail for people, and contact shadows for everyone and everything that moves. */
  private appear() {
    const eye = this.camera.position;
    const { player, garage, crowd, police, blobs } = this;
    const people = [...this.extras, ...crowd.walks.map((w) => w.person), ...police.guards.map((g) => g.person)];
    for (const p of people) {
      const from = p.root.position.distanceTo(eye);
      p.seen(from);
      if (from < 60) blobs?.lay(p.root.position.x, p.root.position.y, p.root.position.z, p.root.rotation.y, 0.95, 0.8);
    }
    if (!blobs) return;
    if (!player.vehicle) {
      const lift = Math.max(0, player.position.y - groundY(player.position.x, player.position.z));
      const y = lift > 1.2 ? player.position.y - lift : player.position.y;
      blobs.lay(player.position.x, y, player.position.z, player.heading, 0.95 + lift * 0.08, 0.8 + lift * 0.08);
    }
    for (const c of garage.all) {
      if (c.position.distanceTo(eye) > 75) continue;
      blobs.under(c.position, c.rotation, c.model.half[0] * 2.5, c.model.half[2] * 2.35);
    }
    blobs.commit();
  }

  private report(dt: number) {
    const { player } = this;
    const v = player.vehicle;
    const p = player.position;
    state.set(Clock, { minutes: Math.floor(this.world.sky.minutes) });
    state.set(
      Ride,
      v
        ? {
            name: v.model.name,
            zh: v.model.zh,
            kind: v.kind,
            speed: Math.round(Math.abs(v.speed) * 3.6),
            health: Math.round(v.health),
            tuned: this.sound.station,
          }
        : { name: '', zh: '', kind: '', speed: 0, health: 100, tuned: this.sound.station },
    );
    const place = placeAt(p.x, p.z);
    const near = roadsNear(p.x, p.z, 14)[0];
    const here =
      place && place.r < 80 ? place : near ? { id: near.road.id, name: near.road.name, zh: near.road.zh } : place;
    if (here && here.id !== state.get(Whereabouts)?.id)
      state.set(Whereabouts, { id: here.id, name: here.name, zh: here.zh });
    this.saved += dt;
    if (this.saved > 1) {
      this.saved = 0;
      state.set(Vitals, { cash: useStore.getState().save.cash });
    }
    this.gpsTimer -= dt;
    if (this.gpsTimer < 0) {
      this.gpsTimer = 1.2;
      const t = this.director.target;
      const [a, b] = t && v ? [nearestNode(NET, p.x, p.z), nearestNode(NET, t.x, t.z)] : [null, null];
      this.gps = a && b && a !== b ? route(NET, a, b) : [];
    }
    this.tock -= dt;
    if (
      this.tock < 0 &&
      !v &&
      JUNCTIONS.some((j) => Math.hypot(j.x - p.x, j.z - p.z) < j.r + 7 && Math.abs(j.y - p.y) < 4)
    ) {
      this.tock = 0.42;
      this.sound.crossing();
    }
    this.lift = heatLevel(state.get(HeatState)?.points ?? 0);
    if (v && p.y < terrainY(p.x, p.z) - 5) this.recover(v);
    if (p.y < terrainY(p.x, p.z) - 6 && !v && p.y > 0) player.teleport(p.x, groundY(p.x, p.z) + 0.5, p.z);
  }
  readonly lanes = lanes;
  /** Every solid triangle of the scenery, by material, for the clipping checker and the navigation bake. */
  survey() {
    return this.world.scenery().map((mesh) => {
      const { index } = mesh.geometry;
      const position = mesh.geometry.getAttribute('position');
      return {
        name: mesh.name.startsWith('terrain|') ? 'planter' : mesh.name.split('|')[0],
        position: Float32Array.from(position.array),
        index: index ? Uint32Array.from(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
      };
    });
  }
  /** Diagnostics for the end-to-end tests. */
  stats() {
    return {
      backend: this.gfx.backend,
      phase: phase(),
      cars: this.garage.all.length,
      people: this.crowd.walks.length,
      police: this.police.guards.length + this.police.units.length,
      level: this.lift,
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
      speed: this.player.speed,
      mode: this.player.mode,
      mission: this.director.mission?.id ?? null,
      step: this.director.run?.step ?? -1,
    };
  }
}
const TIGER = tigerGeometry();
function tigerMesh(material: ConstructorParameters<typeof Mesh>[1]) {
  const tiger = new Mesh(TIGER, material);
  tiger.scale.setScalar(1.5);
  tiger.castShadow = true;
  return tiger;
}
