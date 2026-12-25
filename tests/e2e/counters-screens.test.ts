/** Desktop windows, from a small laptop to an ultrawide: counters, the large map and news. */
import { test } from './play';
import { DESKTOPS, counters, LOCALES } from './screens';

test.slow();
// a key that never turns up should say so long before the test runs out
test.use({ actionTimeout: 30_000 });

for (const [locale, deviceScaleFactor] of [
  [LOCALES[0], 1],
  [LOCALES[1], 2],
] as const)
  test.describe(`${locale} at ${deviceScaleFactor} pixels to one`, () => {
    test.use({ deviceScaleFactor });

    test(`counters, the large map and news fit every desktop window, ${locale}`, async ({ page, play }) => {
      await counters(page, play, locale, DESKTOPS);
    });
  });
