/**
 * Plays the whole story with a bot that uses the same controls as a person: it walks, drives, shoots, glides and presses
 * the buttons. Prints how each step went, puts a picture of every step on one sheet, and exits with an error when a step
 * cannot be finished.
 *
 *   bun run playthrough                         all five chapters, phone tier
 *   bun run playthrough --chapters 3 --verbose  only chapter 3, with a line every two seconds
 */
import { parseArgs } from 'node:util';

import { openGame } from './lib/game';
import { contactSheet } from './lib/sheet';

const { values } = parseArgs({
  options: {
    chapters: { type: 'string', default: '1,2,3,4,5' },
    page: { type: 'string', default: 'dist/index.html' },
    out: { type: 'string', default: 'reports/playthrough' },
    patience: { type: 'string', default: '420' },
    verbose: { type: 'boolean', default: false },
  },
});
const game = await openGame({ page: values.page, size: '640x360' });
const bot = await game.page.evaluateHandle(() => {
  const { game: g, flow } = window;
  type Point = [number, number];
  /** The way along the streets, on the left-hand side, from one place to another. */
  function drive(from: Point, to: Point): Point[] {
    const { NET, onRoad, nearestNode, route, ROADS, STEP } = window.streets;
    const goal = nearestNode(NET, to[0], to[1]);
    let near = { road: '', i: 0, d: Infinity };
    for (const r of ROADS)
      for (let i = 0; i < r.n; i++) {
        const d = Math.hypot(r.x[i] - from[0], r.z[i] - from[1]);
        if (d < near.d) near = { road: r.id, i, d };
      }
    if (!goal) return [to];
    const trace = (id: string, a: number, b: number): Point[] => {
      const dir = b > a ? 1 : -1;
      const points: Point[] = [];
      for (let i = a; (b - i) * dir >= 0; i += dir * 2) {
        const q = onRoad(id, i, -dir * 1.7);
        points.push([q.x, q.z]);
      }
      return points;
    };
    let best: Point[] = [];
    let least = Infinity;
    NET.forEachDirectedEdge((e, a) => {
      const dir = a.to > a.from ? 1 : -1;
      if (a.road !== near.road || (near.i - a.from) * dir < 0 || (a.to - near.i) * dir < 0) return;
      const rest = route(NET, NET.target(e), goal);
      if (!rest.length && NET.target(e) !== goal) return;
      const length = Math.abs(a.to - near.i) * STEP + rest.reduce((sum, s) => sum + s.length, 0);
      if (length >= least) return;
      least = length;
      best = [...trace(a.road, near.i, a.to), ...rest.flatMap((s) => trace(s.road, s.from, s.to))];
    });
    // leave the street where it passes closest to the target
    let end = best.length;
    let gap = Infinity;
    for (const [i, p] of best.entries()) {
      const d = Math.hypot(p[0] - to[0], p[1] - to[1]);
      if (d < gap) [gap, end] = [d, i + 1];
    }
    return [...best.slice(0, end), to];
  }
  const read = g.input.read.bind(g.input);
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  type Spot = { x: number; y: number; z: number };
  const state = { way: [] as Point[], t: 0, stuck: 0, back: 0, tap: 0, downs: 0, hide: 0, corners: [] as Spot[], plan: 0 };
  const walk = (i: ReturnType<typeof read>, to: Spot, sprint: boolean) => {
    const p = g.player.position;
    state.plan -= 1 / 30;
    if (state.plan < 0) {
      state.plan = 0.7;
      state.corners = g.nav.path(p, to).slice(1);
    }
    while (state.corners.length > 1 && Math.hypot(state.corners[0].x - p.x, state.corners[0].z - p.z) < 0.7)
      state.corners.shift();
    const c = state.corners[0] ?? to;
    const a = wrap(Math.atan2(c.x - p.x, c.z - p.z) - g.rig.yaw);
    i.x = Math.sin(a);
    i.y = Math.cos(a);
    i.held.sprint = sprint;
  };
  const look = (i: ReturnType<typeof read>, to: Spot) => {
    const p = g.player.position;
    i.lookX = -clamp(wrap(Math.atan2(to.x - p.x, to.z - p.z) + Math.PI - g.rig.yaw) * 0.5) * 0.4;
  };
  const steer = (i: ReturnType<typeof read>, to: Spot, ram: boolean) => {
    const v = g.player.vehicle;
    if (!v) return;
    const p = v.position;
    let [x, z] = [to.x, to.z];
    const gap = Math.hypot(x - p.x, z - p.z);
    if (state.way.length && !(ram && gap < 22)) {
      let near = 0;
      for (const [k, q] of state.way.entries())
        if (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(state.way[near][0] - p.x, state.way[near][1] - p.z)) near = k;
      let k = near;
      const ahead = 6 + v.speed * 0.5;
      while (k < state.way.length - 1 && Math.hypot(state.way[k][0] - p.x, state.way[k][1] - p.z) < ahead) k++;
      [x, z] = state.way[k];
    }
    const aim = wrap(Math.atan2(x - p.x, z - p.z) - v.heading);
    const want = Math.abs(aim) > 0.5 ? 6 : Math.abs(aim) > 0.22 ? 12 : ram || g.director.step?.kind === 'cool' ? 24 : 19;
    state.stuck = Math.abs(v.speed) < 0.8 ? state.stuck + 1 / 30 : 0;
    if (state.stuck > 1.4) [state.stuck, state.back] = [0, 1.3];
    state.back -= 1 / 30;
    const turn = clamp(aim * 1.8);
    i.x = state.back > 0 ? turn : -turn;
    i.y = state.back > 0 ? 1 : -clamp((want - v.speed) * 0.4);
  };
  const hideouts: Point[] = [
    [-430, -190],
    [-300, 8],
    [330, -200],
    [230, -80],
  ];
  g.input.read = (riding) => {
    const i = read(riding);
    state.t += 1 / 30;
    state.tap = (state.tap + 1) % 9;
    const tapped = state.tap === 0;
    const { player: me, director } = g;
    const { step, target } = director;
    if (!step || g.stats().phase !== 'playing') return i;
    const foe = g.gunmen.standing.toSorted(
      (a, b) => a.person.root.position.distanceTo(me.position) - b.person.root.position.distanceTo(me.position),
    )[0];
    if (step.kind === 'clear') {
      if (me.vehicle) {
        i.pressed.enter = tapped && Math.abs(me.vehicle.speed) < 8;
        i.held.jump = true;
      } else if (foe) {
        const at = foe.person.root.position;
        const d = at.distanceTo(me.position);
        look(i, at);
        g.input.precise = false;
        const hurt = g.stats().health < 45;
        // close in until there is a clear shot, then keep moving sideways while firing
        if (g.combat.sight.foe && d < 26) {
          const side = Math.floor(state.t / 1.7) % 2 ? 1 : -1;
          i.x = side;
          i.y = hurt ? -0.7 : 0.1;
        } else walk(i, at, d > 30);
        i.held.fire = g.combat.sight.foe;
        i.pressed.fire = g.combat.sight.foe && state.tap % 4 === 0;
      }
    } else if (step.kind === 'enter' && !me.vehicle) {
      const cars = g.garage.all
        .filter((c) => (step.vehicle === 'any' ? c.kind !== 'tram' && c.kind !== 'scooter' : c.kind === step.vehicle) && c.health > 0)
        .toSorted((a, b) => a.position.distanceTo(me.position) - b.position.distanceTo(me.position));
      if (cars[0]) {
        walk(i, cars[0].position, true);
        i.pressed.enter = tapped && cars[0].position.distanceTo(me.position) < 4;
      }
    } else if (step.kind === 'enter') i.pressed.enter = tapped;
    else if (step.kind === 'reach' && step.by === 'foot' && me.vehicle) {
      i.held.jump = true;
      i.pressed.enter = tapped && Math.abs(me.vehicle.speed) < 2;
    }
    else if (step.kind === 'chase' && target) {
      steer(i, target, true);
      look(i, target);
      i.held.fire = me.position.distanceTo(g.player.position.clone().set(target.x, target.y, target.z)) < 40;
    } else if (step.kind === 'cool') {
      if (me.vehicle && target) steer(i, target, false);
      else if (me.vehicle && state.way.length) {
        const [x, z] = state.way[state.way.length - 1];
        steer(i, { x, y: 0, z }, false);
      } else {
        const car = g.garage.all
          .filter((c) => c.kind !== 'tram' && c.kind !== 'scooter' && c.health > 0)
          .toSorted((a, b) => a.position.distanceTo(me.position) - b.position.distanceTo(me.position))[0];
        walk(i, car.position, true);
        i.pressed.enter = tapped && car.position.distanceTo(me.position) < 4;
      }
    } else if (step.kind === 'use' && target) {
      walk(i, target, true);
      i.pressed.enter = tapped && Math.hypot(target.x - me.position.x, target.z - me.position.z) < 5;
    } else if (step.kind === 'photo' && target) {
      const d = Math.hypot(target.x - me.position.x, target.z - me.position.z);
      if (d > 14) walk(i, target, false);
      else {
        look(i, target);
        const n = Math.floor(state.t * 30) % 90;
        i.pressed.photo = n === 0;
        i.pressed.jump = n === 60;
      }
    } else if (step.kind === 'rings' && step.by === 'glide' && target) {
      look(i, target);
      const a = wrap(Math.atan2(target.x - me.position.x, target.z - me.position.z) - g.rig.yaw);
      i.x = Math.sin(a);
      i.y = Math.cos(a);
      if (me.mode === 'glide') {
        // ease off the dive when the ring is no longer below the way down
        const away = Math.hypot(target.x - me.position.x, target.z - me.position.z);
        const spare = (me.position.y - target.y) / Math.max(away, 8);
        const pull = Math.max(0.12, Math.min(1, spare * 4 + 0.1));
        [i.x, i.y] = [i.x * pull, i.y * pull];
      }
      if (me.mode === 'foot') {
        i.held.sprint = true;
        i.pressed.jump = !me.grounded ? tapped : me.speed > 5 && me.position.y > 60 && Math.floor(state.t * 30) % 45 === 0;
      }
    } else if (target) {
      if (me.vehicle) steer(i, target, false);
      else walk(i, target, true);
    }
    return i;
  };
  flow.subscribe((s) => {
    if (s.value === 'down') state.downs += 1;
  });
  return {
    run(seconds: number) {
      for (let t = 0; t < seconds; t += 1 / 30) {
        const { phase } = g.stats();
        if (phase === 'scene') flow.send({ type: 'SKIP' });
        if (phase === 'down') g.respawn();
        if (phase === 'choice') g.director.choose('court');
        if (phase === 'ending') break;
        g.tick(1 / 30);
      }
      const { director, player } = g;
      const { step, target } = director;
      const hideout = hideouts[state.hide % hideouts.length];
      if (Math.hypot(player.position.x - hideout[0], player.position.z - hideout[1]) < 35) state.hide += 1;
      const goal: Point | null = step?.kind === 'cool' ? hideouts[state.hide % hideouts.length] : target ? [target.x, target.z] : null;
      state.way = goal && player.vehicle ? drive([player.position.x, player.position.z], goal) : [];
      return {
        ...g.stats(),
        kind: director.step?.kind ?? '',
        progress: director.run?.progress ?? 0,
        car: player.vehicle?.kind ?? '',
        health: Math.round(g.stats().health),
        downs: state.downs,
      };
    },
  };
});

const shots: { image: Buffer; caption: string }[] = [];
let failed = false;
for (const chapter of values.chapters.split(',').map(Number)) {
  await game.page.evaluate((i) => {
    window.game.player.leave(() => false);
    window.game.director.start(i);
    const at = window.game.director.doorstep(i);
    window.game.player.teleport(at.x, at.y + 0.3, at.z);
  }, chapter - 1);
  let now = await bot.evaluate((b) => b.run(0.5));
  let [step, since, clock, falls] = [now.step, 0, 0, now.downs];
  while (now.mission === `m${chapter}`) {
    now = await bot.evaluate((b) => b.run(2));
    clock += 2;
    if (values.verbose)
      process.stdout.write(
        `  ${clock}s ${now.kind} ${now.progress} at ${now.x.toFixed(0)},${now.y.toFixed(0)},${now.z.toFixed(0)} ${now.car || now.mode} ${now.speed.toFixed(0)} m/s hp ${now.health} foes ${now.gunmen} heat ${now.level}\n`,
      );
    if (now.step !== step || now.mission !== `m${chapter}`) {
      process.stdout.write(`m${chapter} step ${step + 1} ${now.mission === `m${chapter}` && now.step < step ? 'failed after' : 'done in'} ${clock - since} s, knocked out ${now.downs - falls} times\n`);
      [step, since, falls] = [now.step, clock, now.downs];
    }
    if (clock - since === 6) {
      await game.page.evaluate(() => {
        window.game.tick(1 / 60);
      });
      shots.push({ image: await game.picture(), caption: `m${chapter} step ${step + 1} ${now.kind}` });
    }
    if (clock - since > Number(values.patience)) {
      process.stdout.write(`m${chapter} step ${step + 1} (${now.kind}) could not be finished in ${values.patience} s\n`);
      shots.push({ image: await game.picture(), caption: `STUCK m${chapter} step ${step + 1} ${now.kind}` });
      failed = true;
      break;
    }
  }
}
await contactSheet(`${values.out}.jpg`, shots, [640, 360], 3);
const odd = [...new Set(game.complaints)].filter((c) => !/GPU stall|AudioContext|willReadFrequently/u.test(c));
for (const c of odd) process.stdout.write(`console: ${c}\n`);
await game.close();
if (failed) process.exitCode = 1;
