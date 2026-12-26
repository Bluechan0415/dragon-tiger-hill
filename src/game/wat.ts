/** Max Chung, who owns the ring that Sung runs, and the men he brings to the pier when a storm is up, or elsewhere later on. */
import { Vector3 } from 'three/webgpu';

import { m, nameOf } from '../i18n';
import { heatLevel } from '../logic/heat';
import { busy } from '../logic/jobs';
import { attend, type Clock, pass, PLACES, recess, type Stage, stormy } from '../logic/wat';
import { HeatState, notify, Vitals, world } from '../state/observable-traits';
import { useStore } from '../state/settings';
import type { Gunman } from '../systems/combat/gunmen';
import { placeAt } from '../world/layout';
import type { Game } from './game';
import { TARGETS } from './story';

export class Wat {
  stage: Stage = 'due';
  place: (typeof PLACES)[number] = 'pier';
  /** Whether he came without a storm, which is what he talks about. */
  calm = false;
  clock: Clock = { wait: recess(Math.random()), alone: 0 };
  constructor(private readonly game: Game) {}

  /** The man himself while he is on his feet. */
  get boss(): Gunman | undefined {
    return this.game.gunmen.standing.find((g) => g.boss === 'wat');
  }
  get here() {
    return this.stage === 'here' || this.stage === 'met';
  }
  /** Metres from him to you. */
  get far() {
    return this.boss?.person.root.position.distanceTo(this.game.player.position) ?? Infinity;
  }

  /** Puts him and his men in place, as many as a reload left standing. */
  post(count = 6) {
    this.game.gunmen.post(TARGETS[this.place], count, 20, ['smg', 'shotgun', 'pistol'], true, 'wat');
  }

  update(dt: number) {
    const { businesses, director, gunmen, jobs, player } = this.game;
    const { boss, far, here, stage } = this;
    const level = heatLevel(world.get(HeatState)?.points ?? 0);
    const over = director.mission === null;
    this.clock = pass(this.clock, dt, { out: here, over, level, far }, Math.random());
    // another place on every frame until one of them is out of sight
    const place = stormy(level) ? 'pier' : PLACES[Math.floor(Math.random() * PLACES.length)];
    const [p, at] = [player.position, TARGETS[place]];
    const watched = (spot: { x: number; y: number; z: number }) => gunmen.watched(new Vector3().copy(spot));
    this.stage = attend(stage, {
      level,
      free: useStore.getState().save.chapter >= 2 && !busy(director.mission, director.run?.step ?? 0),
      idle: over && level === 0 && !jobs.running && !businesses.near() && !world.get(Vitals)?.arrest,
      away: !stormy(level) && watched(at) ? 0 : Math.hypot(p.x - at.x, p.z - at.z),
      near: boss ? (player.vehicle ? Infinity : far) : null,
      wait: this.clock.wait,
      alone: boss && watched(boss.person.root.position) ? 0 : this.clock.alone,
    });
    if (this.stage === stage) return;
    if (this.stage === 'here') {
      // whoever outlasted him last time
      if (gunmen.standing.length) gunmen.clear();
      this.place = place;
      this.calm = !stormy(level);
      this.post();
      const where = placeAt(at.x, at.z);
      if (this.calm) notify(m.wat_visit, () => m.wat_visit_body({ place: where ? nameOf(where) : '' }), 'bad');
      else notify(m.wat_here, m.wat_here_body, 'bad');
    } else if (this.stage === 'met') {
      if (!this.calm) director.say('wat');
    } else if (this.stage === 'gone' && boss) gunmen.clear();
    // not when the story or an arrest took them all away
    else if (this.stage === 'gone' && gunmen.list.some((g) => g.boss === 'wat'))
      notify(m.wat_down, m.wat_down_body, 'good');
  }
}
