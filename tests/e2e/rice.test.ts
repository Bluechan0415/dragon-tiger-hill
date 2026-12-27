import { expect, test } from './play';

test('Siuwoo sells a bag that breaks on impact without a grenade blast', async ({ page, play }) => {
  await play.speak('en-HK', 200);
  await play.open();
  await page.evaluate(() => window.game.begin());
  await play.skipScenes();
  expect(await play.visit('siuwoo')).toBe(true);
  await play.press('enter');
  const counter = page.getByRole('region', { name: 'Siuwoo Clay Pot Rice' });
  const order = counter.getByRole('button', { name: /Clay pot rice takeaway × 1.*\$200/u });
  await expect(order).toBeEnabled();
  await play.press('enter');
  await expect(order).toBeDisabled();
  await play.press('kick');
  await page.evaluate(() => {
    const { player, rig } = window.game;
    player.teleport(1.5, 55.3, -61, 0);
    rig.snap(player.position, 0);
  });
  await play.run(0.5);
  await page.keyboard.down('KeyY');
  await play.run(0.1);
  await page.keyboard.up('KeyY');
  expect(await page.evaluate(() => window.game.combat.arms.loaded.rice)).toBe(1);
  await play.run(0.2);
  const outcome = await page.evaluate(() => {
    const { game } = window;
    const { fire, arms } = game.combat;
    const kind = fire.bombs[0]?.kind;
    for (let i = 0; i < 90 && fire.bombs.length; i++) game.tick(1 / 30);
    const [patch] = fire.patches;
    return {
      kind,
      cash: game.businesses.cash,
      stock: arms.loaded.rice,
      fires: fire.patches.length,
      radius: patch?.radius,
      left: patch?.left,
      mine: patch?.mine,
      health: game.stats().health,
      heat: game.stats().heat,
    };
  });
  expect(outcome).toMatchObject({
    kind: 'rice',
    cash: 0,
    stock: 0,
    fires: 1,
    radius: 3,
    left: 10,
    mine: true,
    health: 100,
  });
  expect(outcome.heat).toBeGreaterThan(0);
  // A bag hitting a high facade spills onto the pavement at its foot.
  const drop = await page.evaluate(() => {
    const { player, combat } = window.game;
    const hit = player.position.clone();
    hit.y += 12;
    combat.fire.igniteRice(hit);
    const [, spill] = combat.fire.patches;
    return spill.p.y - player.position.y;
  });
  expect(Math.abs(drop)).toBeLessThan(0.5);
});

test('rice fire takes 20% of maximum health each second in a storm and stops at the edge', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.game.player.teleport(1.5, 55.3, -61, 0);
    window.game.rig.snap(window.game.player.position, 0);
  });
  await play.run(1);
  const result = await page.evaluate(() => {
    const { game } = window;
    const { player, gunmen, police, crowd, camera } = game;
    const { fire } = game.combat;
    const at = player.position.clone();
    gunmen.clear();
    gunmen.post(at, 2, 1, ['pistol'], true);
    const [boss, crew] = gunmen.standing;
    for (let i = 0; i < 20 && !police.guards.length; i++) police['addGuard'](at);
    const [guard] = police.guards;
    const [walker, safe] = crowd.walks.filter((w) => w.dead < 0);
    for (const who of [boss, crew, guard, walker]) who.person.root.position.copy(at);
    safe.person.root.position.copy(at).x += 3.1;
    const health = () => [game.stats().health, boss.health, crew.health, guard.health, walker.health, safe.health];
    // Hold the people still to measure the damage independently of the crowd fleeing.
    const run = (frames: number) => {
      for (let i = 0; i < frames; i++) fire.update(1 / 30, 1, camera.quaternion, player.position, null);
    };
    fire.throw(at.clone().setY(at.y + 0.3), at.clone().set(0, -1, 0), 'rice');
    for (let i = 0; i < 30 && fire.bombs.length; i++) run(1);
    const initial = health();
    run(30);
    const first = health();
    player.teleport(at.x + 4, at.y, at.z);
    walker.person.root.position.x += 4;
    run(30);
    const second = health();
    run(90);
    const fifth = health();
    run(149);
    const stillBurning = fire.patches.length;
    run(1);
    return { initial, first, second, fifth, stillBurning, expired: fire.patches.length, heat: game.stats().heat };
  });
  expect(result.initial).toEqual([100, 420, 100, 100, 60, 60]);
  expect(result.first).toEqual([80, 336, 80, 80, 48, 60]);
  expect(result.second).toEqual([80, 252, 60, 60, 48, 60]);
  expect(result.fifth).toEqual([80, 0, 0, 0, 48, 60]);
  expect(result.stillBurning).toBe(1);
  expect(result.expired).toBe(0);
  expect(result.heat).toBeGreaterThanOrEqual(30);
});
