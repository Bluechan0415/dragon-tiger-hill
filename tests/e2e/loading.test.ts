import { expect, test } from './play';

test('everything moving on the loading screen can move while the game builds', async ({ page }) => {
  await page.goto('./?webgl&e2e');
  const moved = await page.waitForFunction(() => {
    const running = document
      .getAnimations()
      .flatMap(({ effect }) => (effect instanceof KeyframeEffect ? [effect] : []));
    const [picture, bar] = ['.backdrop', '[data-loading-bar]'].map((selector) =>
      running
        .filter((effect) => effect.target?.closest(selector))
        .flatMap((effect) => effect.getKeyframes().flatMap((frame) => Object.keys(frame))),
    );
    return picture?.length && bar?.length ? [...picture, ...bar] : false;
  });
  // the compositor runs these two by itself, however busy the page is
  const timing = new Set(['offset', 'computedOffset', 'easing', 'composite']);
  const properties = new Set((await moved.jsonValue()) || []);
  expect([...properties].filter((p) => !timing.has(p)).toSorted()).toEqual(['opacity', 'transform']);
});
