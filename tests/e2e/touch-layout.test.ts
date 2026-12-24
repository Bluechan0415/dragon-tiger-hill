/** Nothing on a phone's screen may cover anything else, least of all the map, however short the screen is. */
import type { Page } from '@playwright/test';

import { expect, inOrder, type Play, test } from './play';

const SIZES = [
  [844, 390],
  [780, 360],
  [667, 375],
  [740, 320],
  [568, 320],
  [390, 844],
] as const;

/** Everything that can be seen or pressed, and what is wrong with where it is. `edge` is how far the notch reaches in. */
const faults = (page: Page, edge = { side: 0, bottom: 0 }) =>
  page.evaluate((inset) => {
    // the signal badge drops in from above
    for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    const things = [...document.querySelectorAll('#ui :is(button, canvas, p, progress, output, time)')]
      .filter((e) => e instanceof HTMLCanvasElement || !e.closest('[aria-hidden=true]'))
      // words inside a key or a badge belong to it
      .filter((e) => !e.parentElement?.closest('button, output, p'))
      .map((e) => {
        const words = document.createRange();
        words.selectNodeContents(e);
        const whole = e instanceof HTMLParagraphElement ? words : e instanceof HTMLCanvasElement ? e.parentElement : e;
        const box = (whole ?? e).getBoundingClientRect();
        const name = e instanceof HTMLCanvasElement ? 'map' : (e.getAttribute('aria-label') ?? e.textContent);
        return { name, box, key: e instanceof HTMLButtonElement };
      })
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const wrong = things.flatMap(({ name, box, key }, i) => {
      const own: string[] = [];
      if (key && Math.min(box.width, box.height) < 44) own.push(`${name} is ${box.width} by ${box.height}`);
      if (
        box.left < inset.side ||
        box.top < 0 ||
        box.right > innerWidth - inset.side ||
        box.bottom > innerHeight - inset.bottom
      )
        own.push(`${name} is off the screen or under the notch`);
      for (const other of things.slice(i + 1)) {
        const x = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
        const y = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
        if (x > 0.5 && y > 0.5) own.push(`${name} covers ${other.name} by ${Math.round(x)} by ${Math.round(y)}`);
      }
      return own;
    });
    return { wrong, names: things.map((t) => t.name) };
  }, edge);

const look = (
  page: Page,
  play: Play,
  state: string,
  expected: readonly (string | RegExp)[],
  sizes: readonly (readonly [number, number])[] = SIZES,
) =>
  inOrder(sizes, async ([width, height]) => {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
    await play.draw(`${state} ${width}x${height}`);
    const { wrong, names } = await faults(page);
    expect(wrong, `${state} at ${width}x${height}`).toEqual([]);
    for (const name of expected)
      expect(names, `${state} at ${width}x${height}`).toContainEqual(expect.stringMatching(name));
  });
/** Every gun is empty, which brings up the longest announcement there is. */
const spend = (page: Page) =>
  page.evaluate(() => {
    const { combat } = window.game;
    combat.arms = { ...combat.arms, loaded: { ...combat.arms.loaded, smg: 0 }, spare: {} };
  });

for (const locale of ['yue-HK', 'en-HK'] as const) {
  const say = (yue: string, en: string) => (locale === 'yue-HK' ? yue : en);

  test(`no key, text or map covers another, ${locale}`, async ({ page, play }) => {
    await play.speak(locale, 12_345);
    await play.open();
    await page.evaluate(() => window.game.begin());
    await play.run(0.3);
    await look(page, play, 'dialogue', [say('下一句', 'Next')]);
    await play.skipScenes();
    await play.run(1);
    // the kerb where the scooter stands, close enough to get on
    await page.evaluate(() => {
      const { vehicleRegistry, player } = window.game;
      const scooter = vehicleRegistry.all.find((c) => c.kind === 'scooter');
      if (scooter) player.teleport(scooter.position.x + 1.1, scooter.position.y + 0.3, scooter.position.z, 0);
      Object.assign(window.game.gfx.pace, { fps: 60, ms: 16.7, worst: 34 });
    });
    await play.run(0.6);
    await look(page, play, 'on foot', [
      say('開大地圖', 'Open the large map'),
      /60 FPS/u,
      say('踢', 'Kick'),
      say('跳', 'Jump'),
      say('揸', 'Scooter'),
    ]);

    await page.evaluate(() => {
      window.game.combat.give('smg', 40);
    });
    await play.run(0.3);
    const fire = page.getByRole('button', { name: say('開槍', 'Shoot') });
    await fire.dispatchEvent('pointerdown');
    await play.run(0.5);
    await look(page, play, 'aiming', [say('開槍', 'Shoot'), say('入彈', 'Reload')]);
    await fire.dispatchEvent('pointerup');

    await page.evaluate(() => {
      for (let i = 0; i < 12; i++) window.game.crime('officer');
    });
    await spend(page);
    await play.run(0.2);
    await fire.dispatchEvent('pointerdown');
    await play.run(0.1);
    await fire.dispatchEvent('pointerup');
    await look(page, play, 'wanted, armed and out of bullets', [/^10$/u, say('冇晒子彈', 'Out of')]);

    // as many keys along the top as there can be
    await page.evaluate(() => {
      const { combat } = window.game;
      combat.give('grenade', 4);
      combat.give('sniper', 10);
      combat.draw('sniper');
    });
    await play.run(0.2);
    const keys = [say('開鏡', 'Scope'), say('掟錢', 'Bribe'), say('掟手榴彈', 'Throw grenade')];
    await look(page, play, 'every key at once', keys, [...SIZES, [360, 640]]);

    await page.evaluate(() => {
      const { vehicleRegistry, player } = window.game;
      const scooter = vehicleRegistry.all.find((c) => c.kind === 'scooter');
      if (scooter) player.board(scooter);
    });
    await play.run(0.2);
    await look(page, play, 'riding, armed and wanted', [say('手煞', 'Handbrake'), say('響咹', 'Horn'), /km\/h/u]);

    // the throttle held with the wheels going nowhere
    const way = say('將架車放返上路', 'Put vehicle back on road');
    await expect(page.getByText(way)).toBeHidden();
    await page.keyboard.down('KeyW');
    await page.evaluate(() => {
      const v = window.game.player.vehicle;
      if (!v) throw new Error('not riding');
      const [at, heading] = [v.position.clone(), v.heading];
      for (let i = 0; i < 60; i++) {
        v.place(at.x, at.y, at.z, heading);
        window.game.tick(1 / 30);
      }
    });
    await look(page, play, 'stuck', [way]);
    await page.keyboard.up('KeyW');
  });

  test(`the camera leaves only its own keys, ${locale}`, async ({ page, play }) => {
    await play.speak(locale);
    await play.open();
    await page.evaluate(() => window.game.begin());
    await play.run(0.3);
    await play.skipScenes();
    await play.run(0.3);
    await page.getByRole('button', { name: say('相機', 'Camera') }).dispatchEvent('pointerdown');
    await play.run(0.3);
    await look(page, play, 'camera', [say('影相', 'Take photo')]);
    await expect(page.getByRole('button')).toHaveCount(3);
    await page.getByRole('button', { name: say('收起相機', 'Put camera away') }).dispatchEvent('pointerdown');
    await play.run(0.3);
    await expect(page.getByRole('button', { name: say('跳', 'Jump') })).toBeVisible();
  });
}

test('an officer with hold of you leaves room for the way out', async ({ page, play }) => {
  await play.open();
  await page.evaluate(() => window.game.begin());
  await play.run(0.3);
  await play.skipScenes();
  await page.evaluate(() => {
    const { game } = window;
    game.combat.give('pistol', 40);
    game.crime('officer');
    // an officer who stands beside you has you after a while, so stop half way
    for (let t = 0, held = 0; t < 30 && held < 1.5; t += 1 / 30) {
      const beside = game.player.position.clone().setX(game.player.position.x + 0.8);
      game.police.guards.at(0)?.person.root.position.copy(beside);
      game.tick(1 / 30);
      if (game.police.nearest < 1.5) held += 1 / 30;
    }
  });
  await expect(page.getByRole('alert')).toBeVisible();
  await look(page, play, 'held', [/捉住/u, '踢開差人']);
});

test('nothing sits under the notch or the home bar', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const phone = await page.context().newCDPSession(page);
  await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 59, right: 59, bottom: 21 } });
  await page.evaluate(() => {
    window.game.combat.give('pistol', 40);
  });
  await play.run(0.3);
  await play.draw('notch');
  expect((await faults(page, { side: 59, bottom: 21 })).wrong).toEqual([]);
});

test('starting fills the screen, and the key to do so is there only when it does not', async ({ page, play }) => {
  const full = () => page.evaluate(() => document.fullscreenElement !== null);
  await play.open();
  await play.start();
  await play.skipScenes();
  await expect.poll(full).toBe(true);
  const key = page.getByRole('button', { name: '全螢幕' });
  await expect(key).toBeHidden();
  await page.getByRole('button', { name: '暫停' }).dispatchEvent('pointerdown');
  await play.run(0.1);
  await page.getByRole('tab', { name: '設定' }).click();
  await page.getByRole('switch', { name: '全螢幕' }).click();
  await expect.poll(full).toBe(false);
  await page.getByRole('button', { name: '繼續' }).click();
  await play.run(0.1);
  await key.click();
  await expect.poll(full).toBe(true);
});

test('an iPhone is told about the home screen, once', async ({ page, play }) => {
  // Safari there has no full screen for pages, and says whether it was opened from the home screen
  await page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => undefined });
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => false });
  });
  await play.open();
  await expect(page.getByText('加至主畫面')).toBeVisible();
  await inOrder(SIZES, async ([width, height]) => {
    await page.setViewportSize({ width, height });
    await play.draw(`home screen ${width}x${height}`);
    expect((await faults(page)).wrong, `${width}x${height}`).toEqual([]);
  });
  await page.getByRole('button', { name: '知道喇' }).click();
  await play.open();
  await expect(page.getByRole('button', { name: '開始' })).toBeVisible();
  await expect(page.getByText('加至主畫面')).toBeHidden();
  await play.start();
  await play.skipScenes();
  await expect(page.getByRole('button', { name: '全螢幕' })).toBeHidden();
});
