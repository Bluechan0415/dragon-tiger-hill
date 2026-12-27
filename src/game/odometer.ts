/** Measures how the player gets about, and announces it when that changes, when play stops and every few seconds. */
import { Vector3 } from 'three/webgpu';

import type { Player } from '../actors/people/player';
import type { Travel } from '../logic/records';
import { announce } from '../state/events';
import { flow } from '../state/flow-machine';

const EVERY = 5;
/** Metres a second beyond which nobody has travelled: they were put somewhere else. */
const JUMP = 100;

export class Odometer {
  private by: Travel = 'foot';
  private metres = 0;
  private seconds = 0;
  private top = 0;
  private readonly last = new Vector3();

  constructor() {
    flow.subscribe(({ value }) => {
      if (value !== 'playing') this.read();
    });
  }
  update(dt: number, { mode, position, speed, vehicle }: Player) {
    const by = vehicle?.kind ?? (mode === 'glide' ? 'umbrella' : 'foot');
    if (by !== this.by || this.seconds >= EVERY) this.read();
    this.by = by;
    const metres = this.last.distanceTo(position);
    this.last.copy(position);
    if (metres < JUMP * dt) this.metres += metres;
    this.seconds += dt;
    this.top = Math.max(this.top, speed);
  }
  private read() {
    const { by, metres, seconds, top } = this;
    if (!seconds) return;
    this.metres = this.seconds = this.top = 0;
    announce({ type: 'travelled', by, metres, seconds, top });
  }
}
