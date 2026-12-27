import { PERSON_REACH } from '../actors/people/person';
/** Yellow cows that graze on the hills above the campus. Anybody can ride one, and one that has had enough runs off. */
import type { Vehicle } from '../actors/vehicles/vehicle';
import { noticed } from '../core/rendering/detail';
import { groundY } from '../world/layout';
import type { Game } from './game';

/** Gentle open grass, as x and z. Each was ridden away from in four directions, so none is walled in. */
export const MEADOWS: readonly (readonly [number, number])[] = [
  [-128, 408],
  [-68, 408],
  [-56, 372],
  [-56, 402],
  [-236, 216],
  [-140, 204],
  [292, 276],
  [136, 408],
  [160, 264],
  [256, 264],
];
/** How many graze around you, how far away they may be, and the seconds between two looks for a place for one. */
const COWS = 2;
const AROUND = 160;
const LOOK = 2;

export class Herd {
  readonly cows: Vehicle[] = [];
  private wait = 0;

  constructor(private readonly game: Game) {}

  update(dt: number) {
    const { inputs, player, vehicleRegistry, camera } = this.game;
    const away = (x: number, z: number) => Math.hypot(x - player.position.x, z - player.position.z);
    const seen = (x: number, y: number, z: number) => noticed(camera, x, y, z, 40, PERSON_REACH);
    for (const [i, cow] of [...this.cows.entries()].toReversed()) {
      const { x, y, z } = cow.position;
      const lost = cow !== player.vehicle && away(x, z) > (cow.health > 0 ? AROUND + 20 : 60) && !seen(x, y, z);
      if (lost) vehicleRegistry.remove(cow);
      if (!vehicleRegistry.has(cow)) this.cows.splice(i, 1);
      else if (cow.health <= 0)
        inputs.set(cow, { throttle: 1, steer: Math.sin(this.game.played * 1.3) * 0.4, handbrake: false });
    }
    this.wait -= dt;
    if (this.wait > 0 || this.cows.length >= COWS) return;
    this.wait = LOOK;
    const taken = (x: number, z: number) =>
      vehicleRegistry.all.some((v) => Math.hypot(v.position.x - x, v.position.z - z) < 15);
    const free = MEADOWS.filter(([x, z]) => away(x, z) < AROUND && !seen(x, groundY(x, z), z) && !taken(x, z));
    if (!free.length) return;
    const [x, z] = free[Math.floor(Math.random() * free.length)];
    this.cows.push(vehicleRegistry.spawn('cow', x, groundY(x, z), z, Math.random() * 2 * Math.PI, true));
  }

  /** It throws off whoever rides it, and is gone. */
  bolt(cow: Vehicle) {
    const { audio, player } = this.game;
    if (player.vehicle === cow) player.leave(() => false);
    audio.moo();
    if (!this.cows.includes(cow)) this.cows.push(cow);
  }
}
