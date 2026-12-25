/** Faults between people, vehicles and what is drawn on them, each set up directly. */
import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

/** Free roam on the forecourt, with one pedestrian standing beside the player and the traffic out of the way. */
async function bystander(page: Page, play: Play) {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(5);
  await page.evaluate(() => {
    const { game } = window;
    game.player.teleport(86, 55.4, -30);
    for (let i = 0; i < 1200 && !game.crowd.walks.length; i++) game.tick(1 / 60);
    const walk = game.crowd.walks[0];
    walk.agent.teleport({ x: 98, y: 55.4, z: -30 });
    walk.agent.resetMoveTarget();
    walk.still = 30;
    walk.scared = 0;
    for (let i = 0; i < 30; i++) game.tick(1 / 60);
  });
}

test('nothing is asked of the walking crowd for somebody who has just been run over', async ({ page, play }) => {
  await bystander(page, play);
  const seen = await page.evaluate(() => {
    const { game } = window;
    const walk = game.crowd.walks[0];
    const { x, y, z } = walk.person.root.position;
    const car = game.vehicleRegistry.spawn('taxi', x, y, z - 2.5, 0, true);
    car.body.setLinvel({ x: 0, y: 0, z: 14 }, true);
    let after = 0;
    for (const name of ['position', 'teleport', 'requestMoveTarget'] as const) {
      const real = walk.agent[name].bind(walk.agent);
      Object.assign(walk.agent, {
        [name]: (to: { x: number; y: number; z: number }) => {
          if (walk.dead >= 0) after += 1;
          return real(to);
        },
      });
    }
    for (let i = 0; i < 30; i++) game.tick(1 / 60);
    return { dead: walk.dead >= 0, after };
  });
  expect(seen).toEqual({ dead: true, after: 0 });
});

test('a detour round a vehicle is given up once the vehicle has gone', async ({ page, play }) => {
  await bystander(page, play);
  const seen = await page.evaluate(() => {
    const { game } = window;
    const walk = game.crowd.walks[0];
    const at = walk.agent.position();
    // at the corner of a car that has since driven away
    walk.still = 0;
    walk.resume = { x: at.x + 6, y: at.y, z: at.z };
    walk.agent.requestMoveTarget(at);
    game.crowd.update(1 / 60, game.player.position, [], null, 0);
    return { resume: walk.resume, onward: walk.agent.target().x - at.x };
  });
  expect(seen.resume).toBeNull();
  expect(seen.onward).toBeGreaterThan(4);
});

test('where somebody stands is read once, however many vehicles are about', async ({ page, play }) => {
  await bystander(page, play);
  const reads = await page.evaluate(() => {
    const { game } = window;
    const walk = game.crowd.walks[0];
    const { x, y, z } = walk.agent.position();
    const cars = [-4, 4].flatMap((dx) =>
      [-5, 0, 5].map((dz) => game.vehicleRegistry.spawn('taxi', x + dx, y, z + dz, 0, false)),
    );
    let count = 0;
    const real = walk.agent.position.bind(walk.agent);
    walk.agent.position = () => {
      count += 1;
      return real();
    };
    game.crowd.update(1 / 60, game.player.position, cars, null, 0);
    return count;
  });
  expect(reads).toBe(1);
});

test('through a scope nobody far down the street disappears', async ({ page, play }) => {
  await bystander(page, play);
  const seen = await page.evaluate(() => {
    const { game } = window;
    const { camera, crowd, player } = game;
    const walk = crowd.walks[0];
    crowd.wound(walk, Infinity);
    walk.dead = 31;
    camera.position.copy(player.position);
    camera.lookAt(player.position.x + 1, player.position.y, player.position.z);
    camera.updateMatrixWorld();
    const kept = (away: number, scoped: boolean) => {
      walk.person.root.position.set(player.position.x + away, player.position.y, player.position.z);
      crowd.scoped = scoped;
      crowd.update(1 / 60, player.position, [], null, 0);
      return crowd.walks.includes(walk);
    };
    return { far: kept(140, true), farther: kept(210, true), lowered: kept(140, false) };
  });
  expect(seen).toEqual({ far: true, farther: true, lowered: false });
});

test('being put somewhere else folds the umbrella', async ({ page, play }) => {
  await bystander(page, play);
  const open = await page.evaluate(() => {
    const { player } = window.game;
    player.mode = 'glide';
    player['canopy'].visible = true;
    player.teleport(86, 55.4, -30);
    return player['canopy'].visible;
  });
  expect(open).toBe(false);
});

test('a kick cut short by getting into a car does not hold you when you get out', async ({ page, play }) => {
  await bystander(page, play);
  const busy = await page.evaluate(() => {
    const { game } = window;
    const car = game.vehicleRegistry.spawn('taxi', 86, 55.4, -26, 0, true);
    game.player.act('kick', 0.6);
    game.player.board(car);
    for (let i = 0; i < 120; i++) game.tick(1 / 60);
    game.player.leave(() => false);
    return game.player.busy;
  });
  expect(busy).toBe(0);
});

test('the lettering on a scooter rides with its body', async ({ page, play }) => {
  await bystander(page, play);
  const rose = await page.evaluate(() => {
    const { vehicleRegistry } = window.game;
    const scooter = vehicleRegistry.spawn('scooter', 86, 55.4, -26, 0, true);
    const lettering = vehicleRegistry['lettering'];
    if (!lettering) throw new Error('nothing is lettered');
    const height = () => {
      lettering.clear();
      lettering.add(scooter);
      return lettering['pos'].getY(0);
    };
    const before = height();
    // as when the springs settle and the body is drawn higher than the vehicle's own origin
    scooter.mesh.position.y += 0.5;
    return height() - before;
  });
  expect(rose).toBeCloseTo(0.5, 3);
});
