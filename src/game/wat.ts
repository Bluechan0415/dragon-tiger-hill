/** AP Wat, who owns the ring that Sung runs, and the men he brings to the pier when a storm is up. */
import { m } from '../i18n';
import { heatLevel } from '../logic/heat';
import { busy } from '../logic/jobs';
import { attend, type Stage } from '../logic/wat';
import { HeatState, notify, world } from '../state/observable-traits';
import { useStore } from '../state/settings';
import type { Gunman } from '../systems/combat/gunmen';
import type { Game } from './game';
import { TARGETS } from './story';

export class Wat {
  stage: Stage = 'due';
  constructor(private readonly game: Game) {}

  /** The man himself while he is on his feet. */
  get boss(): Gunman | undefined {
    return this.game.gunmen.standing.find((g) => g.person.root.name === 'wat');
  }
  get here() {
    return this.stage === 'here' || this.stage === 'met';
  }

  /** Puts him and his men on the pier, as many as a reload left standing. */
  post(count = 6) {
    this.game.gunmen.post(TARGETS['pier'], count, 20, ['smg', 'shotgun', 'pistol'], true, 'wat');
  }

  update() {
    const { director, gunmen, player } = this.game;
    const { boss, stage } = this;
    const [p, pier] = [player.position, TARGETS['pier']];
    this.stage = attend(stage, {
      level: heatLevel(world.get(HeatState)?.points ?? 0),
      free: useStore.getState().save.chapter >= 2 && !busy(director.mission, director.run?.step ?? 0),
      away: Math.hypot(p.x - pier.x, p.z - pier.z),
      near: boss ? (player.vehicle ? Infinity : boss.person.root.position.distanceTo(p)) : null,
    });
    if (this.stage === stage) return;
    if (this.stage === 'here') {
      // whoever outlasted him last time
      if (gunmen.standing.length) gunmen.clear();
      this.post();
      notify(m.wat_here, m.wat_here_body, 'bad');
    } else if (this.stage === 'met') director.say('wat');
    // not when the story or an arrest took them all away
    else if (this.stage === 'gone' && gunmen.list.some((g) => g.person.root.name === 'wat'))
      notify(m.wat_down, m.wat_down_body, 'good');
  }
}
