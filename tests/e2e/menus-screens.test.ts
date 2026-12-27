/** Desktop windows, from a small laptop to an ultrawide: the title, dialogue and the pause menu. */
import { test } from './play';
import { DESKTOPS, menus, LOCALES } from './screens';

test.slow();
// a key that never turns up should say so long before the test runs out
test.use({ actionTimeout: 30_000 });

for (const [locale, deviceScaleFactor] of [
  [LOCALES[0], 1],
  [LOCALES[1], 2],
] as const)
  test.describe(`${locale} at ${deviceScaleFactor} pixels to one`, () => {
    test.use({ deviceScaleFactor });

    test(`the title, dialogue and the pause menu fit every desktop window, ${locale}`, async ({ page, play }) => {
      await menus(page, play, locale, DESKTOPS);
    });
  });
