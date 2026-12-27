/** Phones and tablets, upright and on their side: the notch, the home bar and the goal star. */
import { expect, inOrder, test } from './play';
import { look, notch, starOnSpot } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

test('menus and keys stay clear of a notch and the home bar', async ({ page, play, browserName }) => {
  await play.speak('en-HK', 1_234_567);
  await play.open();
  await inOrder(
    [
      [[390, 844], { top: 59, bottom: 34 }],
      [[844, 390], { left: 59, right: 59, bottom: 21 }],
    ] as const,
    async ([size, insets]) => {
      await notch(page, browserName, insets);
      await page.evaluate(() => window.game.begin());
      await play.skipScenes();
      await page.evaluate(() => {
        window.game.combat.give('sniper', 10);
        window.game.combat.give('grenade', 4);
        window.game.combat.draw('sniper');
        for (let i = 0; i < 3; i++) window.game.crime('officer');
      });
      await play.run(0.3);
      await look(page, play, `notch ${size.join('x')}`, [size], [], insets);
      await play.open();
    },
  );
});

test('what stops you is said in the middle of the screen', async ({ page, play }) => {
  await play.speak('yue-HK', 120, 0, 'low');
  await play.open();
  await page.evaluate(() => window.game.begin());
  await play.skipScenes();
  const sizes = [
    [390, 844],
    [844, 390],
    [667, 375],
  ] as const;
  const centred = (text: string) =>
    inOrder(sizes, async ([width, height]) => {
      await page.setViewportSize({ width, height });
      await play.run(0.1);
      const box = await page.getByText(text, { exact: true }).boundingBox();
      expect.soft((box?.x ?? 0) + (box?.width ?? 0) / 2, `${text} at ${width}x${height}`).toBeCloseTo(width / 2, 0);
    });
  await page.evaluate(() => window.game.director['fail']('taken'));
  await centred('你畀差人拉咗');
  await page.evaluate(() => window.flow.send({ type: 'DOWN', how: 'nicked' }));
  await centred('拉咗');
});

test('the goal star sits on its spot on small and dense screens', async ({ page, play }) => {
  await starOnSpot(page, play, [
    [320, 568],
    [844, 390],
    [1024, 768],
  ]);
});
