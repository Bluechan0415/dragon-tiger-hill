/** Phones and tablets, upright and on their side: menus, overlays and what touch-layout does not reach. */
import { inOrder, test } from './play';
import { LOCALES, look, menus, overlays, starOnSpot, TOUCH } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

for (const locale of LOCALES) {
  test(`menus fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await menus(page, play, locale, TOUCH);
  });
  test(`counters, jobs, news and setbacks fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await overlays(page, play, locale, TOUCH);
  });
}

test('menus and keys stay clear of a notch and the home bar', async ({ page, play }) => {
  await play.speak('en-HK', 1_234_567);
  await play.open();
  const phone = await page.context().newCDPSession(page);
  await inOrder(
    [
      [[390, 844], { top: 59, bottom: 34 }],
      [[844, 390], { left: 59, right: 59, bottom: 21 }],
    ] as const,
    async ([size, insets]) => {
      await phone.send('Emulation.setSafeAreaInsetsOverride', { insets });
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

test('the goal star sits on its spot on small and dense screens', async ({ page, play }) => {
  await starOnSpot(page, play, [
    [320, 568],
    [844, 390],
    [1024, 768],
  ]);
});
