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
