/** The invented counters: buying rounds, being patched up, and taking a till. */
import { expect, inOrder, type Play, test } from './play';

const ready = async (play: Play) => {
  await play.speak('en-HK', 1000);
  await play.open();
  await play.page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};
/** Stands the player in front of a counter, looking at it. */
const visit = (play: Play, id: string) =>
  play.page.evaluate((who) => {
    const { game } = window;
    const stall = game.businesses.places.find((b) => b.id === who);
    if (!stall) throw new Error(who);
    const at = game.navigation.stand({ x: stall.x + Math.sin(stall.ry), y: stall.y, z: stall.z + Math.cos(stall.ry) });
    if (!at) throw new Error(`${who} is off the pavement`);
    game.player.teleport(at.x, at.y + 0.2, at.z, stall.ry + Math.PI);
    game.rig.snap(game.player.position, stall.ry + Math.PI);
    for (let i = 0; i < 30; i++) game.tick(1 / 30);
    return game.navigation.reaches(at, { x: 60, y: 12.2, z: -199 });
  }, id);
const press = (play: Play, button: 'enter' | 'kick') =>
  play.page.evaluate((name) => {
    const { game } = window;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.pressed[name] = true;
      return i;
    };
    game.tick(1 / 30);
    game.input.read = read;
    game.tick(1 / 30);
  }, button);
const purse = (page: Play['page']) =>
  page.evaluate(() => ({ cash: window.game.businesses.cash, ...window.game.stats() }));

test('every counter stands on a pavement that can be walked to', async ({ play }) => {
  await ready(play);
  await inOrder(['dealer', 'clinic', 'exchange', 'mahjong', 'pawn'], async (id) => {
    expect(await visit(play, id), id).toBe(true);
  });
});

test('the dealer sells rounds from a menu', async ({ page, play }) => {
  await ready(play);
  await page.evaluate(() => {
    window.game.combat.give('pistol', 12);
  });
  await visit(play, 'dealer');
  await press(play, 'enter');
  await expect(page.getByRole('heading', { name: /Uncle Ha/u })).toBeVisible();
  await press(play, 'enter');
  const after = await purse(page);
  expect(after.cash).toBe(920);
  await page.getByRole('button', { name: 'Pistol rounds' }).click();
  expect((await purse(page)).cash).toBe(840);
  await expect(page.getByText(/Picked up \d+ rounds/u)).toBeVisible();
  await press(play, 'kick');
  await expect(page.getByRole('heading', { name: /Uncle Ha/u })).toBeHidden();
});

test('a menu frees the mouse to click with, and leaving takes it back', async ({ page, play }) => {
  const held = () => page.evaluate(() => document.pointerLockElement !== null);
  await ready(play);
  await expect.poll(held).toBe(true);
  await visit(play, 'dealer');
  await press(play, 'enter');
  await expect.poll(held).toBe(false);
  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(page.getByRole('heading', { name: /Uncle Ha/u })).toBeHidden();
  await expect.poll(held).toBe(true);
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing' });
});

test('a late report about the mouse does not pause the game', async ({ page, play }) => {
  await ready(play);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement !== null)).toBe(true);
  await page.evaluate(() => {
    const { input } = window.game;
    input.release();
    input.capture();
    // the report of the mouse being taken turns up only now, while the browser still says it is held
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.body });
    document.dispatchEvent(new Event('pointerlockchange'));
    Reflect.deleteProperty(document, 'pointerLockElement');
  });
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing' });
});

test('the clinic heals for money', async ({ page, play }) => {
  await ready(play);
  await visit(play, 'clinic');
  await page.evaluate(() => {
    window.game['harm'](60);
  });
  await press(play, 'enter');
  await press(play, 'enter');
  expect(await purse(page)).toMatchObject({ cash: 700, health: 100 });
});

test('each counter lists its own goods, and greys out what you can no longer pay for', async ({ page, play }) => {
  await ready(play);
  await visit(play, 'clinic');
  await press(play, 'enter');
  await expect(page.getByRole('heading', { name: /Ping On/u })).toBeVisible();
  await press(play, 'kick');
  await visit(play, 'dealer');
  await press(play, 'enter');
  const goods = page.getByRole('region', { name: /Uncle Ha/u }).getByRole('listitem');
  await expect(goods).toHaveCount(6);
  const pistol = goods.first().getByRole('button');
  await pistol.click();
  await expect(pistol).toHaveText(/rounds/u);
  await expect(goods.nth(1).getByRole('button')).toHaveAttribute('aria-disabled', 'true');
});

test('holding the use key at a counter takes the till, once', async ({ page, play }) => {
  await ready(play);
  await visit(play, 'pawn');
  const rob = () =>
    page.evaluate(() => {
      const { game } = window;
      const read = game.input.read.bind(game.input);
      game.input.read = (riding) => {
        const i = read(riding);
        i.held.enter = true;
        return i;
      };
      for (let i = 0; i < 120; i++) game.tick(1 / 30);
      game.input.read = read;
    });
  await rob();
  const first = await purse(page);
  expect(first.cash).toBeGreaterThanOrEqual(2600);
  expect(first.heat).toBeGreaterThanOrEqual(30);
  await rob();
  expect((await purse(page)).cash).toBe(first.cash);
});

test('on a short screen the key guide makes way for the use prompt', async ({ page, play }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await ready(play);
  const guide = page.getByLabel('Keys', { exact: true });
  await expect(guide).toBeVisible();
  await visit(play, 'pawn');
  await expect(page.getByText(/Hold to rob/u)).toBeVisible();
  await expect(guide).toBeHidden();
});
