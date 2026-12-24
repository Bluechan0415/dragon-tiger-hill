/** Everyone can be hurt: bystanders die, officers stay down, and it is paid for in trouble. */
import { expect, type Play, test } from './play';

const ready = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.page.evaluate(() => {
    window.game.player.teleport(98, 55.3, -36, 0);
    window.game.rig.snap(window.game.player.position, 0);
  });
  await play.run(3);
};

test('a bystander can be shot dead, and it brings trouble', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { crowd, combat } = game;
    const [w] = crowd.walks;
    const at = w.person.root.position.clone().setY(w.person.root.position.y + 1.2);
    const from = at.clone().setX(at.x - 3);
    const dir = at.clone().sub(from).normalize();
    const before = game.stats().heat;
    for (let i = 0; i < 2; i++) {
      const met = combat['meet'](from, dir, 20);
      if (met?.kind === 'bystander') combat['land']('pistol', met, at);
    }
    for (let i = 0; i < 90; i++) game.tick(1 / 30);
    return { dead: w.dead > 0, still: crowd.walks.includes(w), heat: game.stats().heat - before };
  });
  expect(got.dead).toBe(true);
  expect(got.still).toBe(true);
  expect(got.heat).toBeGreaterThan(30);
});

test('an officer who dies stays down', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { police } = game;
    police.onShot = () => undefined;
    for (let i = 0; i < 300 && police.guards.length === 0; i++) {
      game.crime('joyride');
      game.tick(1 / 30);
    }
    const [g] = police.guards;
    const killed = police.wound(g, 100);
    for (let i = 0; i < 600; i++) game.tick(1 / 30);
    return { killed, down: g.down > 100, there: police.guards.includes(g), again: police.wound(g, 100) };
  });
  expect(got).toEqual({ killed: true, down: true, there: true, again: false });
});

test('blood lies on the ground, and rain washes it away', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { gore } = game;
    const at = game.player.position.clone();
    at.x += 2;
    gore.stain(at, 1);
    /** Seconds until the stain has gone, stepping only the blood. */
    const lasts = (storm: number) => {
      gore.stain(at, 1);
      let t = 0;
      while (t < 200) {
        gore.update(0.5, storm);
        t += 0.5;
        if (gore.lying.every((s) => s.left <= 0)) break;
      }
      return t;
    };
    gore.update(0.5, 0);
    const shown = gore.group.children.some((m) => m.visible);
    return { shown, dry: lasts(0), wet: lasts(1) };
  });
  expect(got.shown).toBe(true);
  expect(got.dry).toBeGreaterThan(60);
  expect(got.wet).toBeLessThan(15);
});

test('a limb that comes off leaves the body and flies on its own', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { crowd, gore } = game;
    const [w] = crowd.walks;
    crowd.wound(w, 999);
    gore.sever(w.person, game.camera.getWorldDirection(game.player.position.clone()), 0);
    for (let i = 0; i < 60; i++) game.tick(1 / 30);
    return { scale: w.person.bones.get('armL')?.scale.x, pieces: gore.group.children.filter((m) => m.visible).length };
  });
  expect(got.scale).toBeLessThan(0.01);
  expect(got.pieces).toBeGreaterThanOrEqual(2);
});

test('a grenade blows up where it lands, and the fire it leaves burns people', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { combat, gunmen, player } = game;
    gunmen.onShot = () => undefined;
    combat.give('grenade', 1);
    const { x, y, z } = player.position;
    gunmen.post({ x: x + 9, y, z }, 1, 0.5, ['pistol'], false);
    const g = gunmen.standing.at(0);
    if (!g) throw new Error('no gunman');
    const at = g.person.root.position.clone();
    combat.fire.throw(at.clone().setY(at.y + 1), at.clone().set(0, 0, 0));
    for (let i = 0; i < 75; i++) game.tick(1 / 30);
    const killed = g.down >= 0;
    const fire = combat.fire.patches.length;
    const before = game.stats().health;
    const [patch] = combat.fire.patches;
    player.teleport(patch.p.x, patch.p.y + 0.1, patch.p.z);
    for (let i = 0; i < 45; i++) game.tick(1 / 30);
    const burnt = before - game.stats().health;
    for (let i = 0; i < 300; i++) game.tick(1 / 30);
    return { killed, fire, burnt, left: combat.fire.patches.length };
  });
  expect(got.killed).toBe(true);
  expect(got.fire).toBe(1);
  expect(got.burnt).toBeGreaterThan(10);
  expect(got.left).toBe(0);
});

test('a car that goes up is left charred, short of a wheel, on a burnt patch of ground', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { x, y, z } = game.player.position;
    const car = game.vehicleRegistry.spawn('sedan', x + 11, y + 0.3, z, 0, true);
    const paint = car.mesh.material;
    for (let i = 0; i < 30; i++) game.tick(1 / 30);
    car.health = 0;
    for (let i = 0; i < 60; i++) game.tick(1 / 30);
    const fire = game.combat['fire'];
    const drawn = fire.blast.group.children.filter((mesh) => mesh.visible).length;
    return {
      charred: car.mesh.material !== paint,
      lost: car.lost,
      // flames stand on the bodywork, not inside it
      over: fire.patches.some((p) => p.over > 1),
      drawn,
    };
  });
  expect(got.charred).toBe(true);
  expect(got.lost).toBeGreaterThanOrEqual(0);
  expect(got.over).toBe(true);
  expect(got.drawn).toBeGreaterThanOrEqual(3);
});
