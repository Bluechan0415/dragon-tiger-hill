/** AP Wat, who comes down to the pier in a storm. */
import { expect, test } from './play';

test('AP Wat comes out at the No. 8 signal, talks, fights, and pays once beaten', async ({ page, play }) => {
  await play.speak('yue-HK', 120, 5);
  await play.open();
  await page.getByRole('button', { name: '繼續' }).click();
  await page.evaluate(() => {
    window.game.combat.give('rifle', 200);
    window.game.director['s'].heat(30);
  });
  expect(await play.run(0.2)).toMatchObject({ gunmen: 0 });
  await page.evaluate(() => {
    window.game.director['s'].heat(50);
  });
  expect(await play.run(0.2)).toMatchObject({ gunmen: 6 });
  await expect(page.getByText('AP Wat 一個照開堂', { exact: false }).first()).toBeAttached();

  // close enough to hear him
  await page.evaluate(() => {
    const { game } = window;
    const at = game.wat.boss?.person.root.position;
    const spot = at && game.navigation.wander(at, 12);
    if (!spot) throw new Error('nowhere to stand');
    game.player.teleport(spot.x, spot.y + 0.2, spot.z);
  });
  expect(await play.run(0.2)).toMatchObject({ phase: 'scene' });
  await expect(page.getByText('麥傑，你遲到', { exact: false })).toBeVisible();
  await play.skipScenes();

  // a magazine that would stop anyone else does not stop him, and he shoots back
  const fight = await page.evaluate(() => {
    const { game } = window;
    const { gunmen, wat } = game;
    const { boss } = wat;
    if (!boss) throw new Error('no boss');
    let shots = 0;
    const heard = gunmen.onShot;
    gunmen.onShot = (s) => {
      shots += 1;
      heard(s);
    };
    game['harm'] = () => undefined;
    const cruel = gunmen.wound(boss, 500);
    for (let i = 0; i < 300; i++) game.tick(1 / 30);
    return { cruel, shots, down: gunmen.wound(boss, 100) };
  });
  expect(fight).toMatchObject({ cruel: false, down: true });
  expect(fight.shots).toBeGreaterThan(0);
  await play.run(0.1);
  await expect(page.getByText('AP Wat 肥佬咗').first()).toBeAttached();

  const paid = await page.evaluate(() => {
    const { game } = window;
    const boss = game.gunmen.list.find((g) => g.boss);
    if (!boss) throw new Error('no body');
    for (let i = 0; i < 30; i++) game.tick(1 / 30);
    const { x, y, z } = boss.person.root.position;
    const before = game.stats().phase;
    game.player.teleport(x, y + 0.1, z);
    game.tick(1 / 30);
    return [before, boss.looted, game.wat.stage];
  });
  expect(paid).toEqual(['playing', true, 'gone']);
  // and not again before the storm has passed
  expect(await page.evaluate(() => window.game.wat.boss === undefined)).toBe(true);
});

test('nobody hears of AP Wat before the ledger names him', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.game.director['s'].heat(60);
  });
  expect(await play.run(0.2)).toMatchObject({ gunmen: 0 });
});
