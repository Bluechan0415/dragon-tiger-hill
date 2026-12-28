/** 蕭活煲仔飯 (Siuwoo Clay Pot Rice): stall outside Fairwood at Whitty Street selling $400 molotov clay pot rice. */
import { expect, test } from './play';

test('Siuwoo Clay Pot Rice stands outside Fairwood at Whitty Street and sells takeaway clay pot rice for $400', async ({
  page,
  play,
}) => {
  await play.speak('en-HK', 500);
  await play.open();
  await play.start();
  await play.skipScenes();
  const nearFairwood = await page.evaluate(() => {
    const stall = window.game.businesses.places.find((b) => b.id === 'claypot');
    if (!stall) return null;
    return {
      zh: stall.zh,
      en: stall.en,
      distance: Math.hypot(stall.x - -63.21, stall.z - -206.7),
    };
  });
  expect(nearFairwood).toMatchObject({ zh: '蕭活煲仔飯', en: 'SIUWOO CLAY POT RICE' });
  expect(nearFairwood?.distance).toBeLessThan(3);

  expect(await play.visit('claypot')).toBe(true);
  await play.press('enter');
  const menu = page.getByRole('region', { name: 'Siuwoo Clay Pot Rice' });
  await expect(menu).toBeVisible();
  const offer = menu.getByRole('button', { name: /Takeaway clay pot rice × 1.*\$400/u });
  await expect(offer).toHaveAttribute('aria-disabled', 'false');
  await offer.click();
  await expect(page.getByText(/Picked up a takeaway clay pot rice/u)).toBeVisible();
  await expect(offer).toHaveAttribute('aria-disabled', 'true');
  const after = await page.evaluate(() => ({
    cash: window.game.businesses.cash,
    claypot: window.game.combat.arms.loaded.claypot,
  }));
  expect(after).toEqual({ cash: 100, claypot: 1 });
  await play.press('kick');
});

test('throwing takeaway clay pot rice shatters into a 10s storm-proof fire dealing 20% max HP per second', async ({
  page,
  play,
}) => {
  await play.speak('en-HK', 500);
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    const { player, rig, combat } = window.game;
    player.teleport(1.5, 55.3, -61, 0);
    rig.snap(player.position, 0);
    combat.give('claypot', 1);
  });
  await play.run(0.4);
  await page.keyboard.down('KeyY');
  await page.evaluate(() => window.game.tick(1 / 30));
  await page.keyboard.up('KeyY');
  const result = await page.evaluate(() => {
    const { game } = window;
    const { combat, gunmen } = game;
    const { fire } = combat;
    const at = game.player.position.clone();
    // Wait for the clay pot to leave the hand and shatter on impact.
    let sawClaypot = false;
    for (let i = 0; i < 120 && !fire.patches.length; i++) {
      if (fire.bombs[0]?.kind === 'claypot') sawClaypot = true;
      game.tick(1 / 30);
    }
    const patch = fire.patches[0];
    if (!patch) throw new Error('no claypot patch');
    const source = patch.source;
    const startLeft = patch.left;
    const afterTwoSecondsInStorm = (() => {
      gunmen.clear();
      gunmen.post(patch.p.clone(), 1, 0.2, ['pistol'], false);
      gunmen.post(patch.p.clone(), 1, 0.2, ['pistol'], true, 'wat');
      const crew = gunmen.list[0];
      const boss = gunmen.list[1];
      if (!crew || !boss) throw new Error('missing test targets');
      for (const g of [crew, boss]) {
        g.agent.teleport(patch.p);
        g.person.root.position.copy(patch.p);
      }
      // Step 2 full seconds at full storm (storm = 1) with no double-ticking.
      const prevUpdate = fire.update.bind(fire);
      for (let i = 0; i < 60; i++) {
        prevUpdate(1 / 30, 1, game.camera.quaternion, at, null);
      }
      const inPool = {
        leftAfter2s: patch.left,
        crewHp: crew.health,
        crewMost: crew.most,
        bossHp: boss.health,
        bossMost: boss.most,
      };
      // Move the boss 15m away out of the fire pool; he should keep burning at 20% max HP/s.
      const away = patch.p.clone().setX(patch.p.x + 15);
      boss.agent.teleport(away);
      boss.person.root.position.copy(away);
      for (let i = 0; i < 30; i++) {
        prevUpdate(1 / 30, 1, game.camera.quaternion, at, null);
      }
      return {
        ...inPool,
        bossHpOutOfPool: boss.health,
      };
    })();
    return {
      sawClaypot,
      source,
      startLeft,
      ...afterTwoSecondsInStorm,
      claypotLeft: combat.arms.loaded.claypot,
    };
  });
  expect(result.sawClaypot).toBe(true);
  expect(result.source).toBe('claypot');
  expect(result.claypotLeft).toBe(0);
  expect(result.startLeft).toBeGreaterThan(9.8);
  expect(result.startLeft).toBeLessThanOrEqual(10);
  expect(result.leftAfter2s).toBeCloseTo(8, 0);
  // 2 seconds at 20% max HP/s = 40% lost -> 60% remaining (allow +/- 1 beat = 5%).
  expect(result.crewHp).toBeGreaterThanOrEqual(result.crewMost * 0.54);
  expect(result.crewHp).toBeLessThanOrEqual(result.crewMost * 0.66);
  expect(result.bossHp).toBeGreaterThanOrEqual(result.bossMost * 0.54);
  expect(result.bossHp).toBeLessThanOrEqual(result.bossMost * 0.66);
  // 3 seconds total at 20% max HP/s = 60% lost -> 40% remaining (even after leaving the pool).
  expect(result.bossHpOutOfPool).toBeGreaterThanOrEqual(result.bossMost * 0.34);
  expect(result.bossHpOutOfPool).toBeLessThanOrEqual(result.bossMost * 0.46);
});
