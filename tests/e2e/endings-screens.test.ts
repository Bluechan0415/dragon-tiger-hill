/** Desktop windows, from a small laptop to an ultrawide: setbacks and endings. */
import { test } from './play';
import { DESKTOPS, setbacks, LOCALES } from './screens';

test.slow();
// a key that never turns up should say so long before the test runs out
test.use({ actionTimeout: 30_000 });

for (const [locale, deviceScaleFactor] of [
  [LOCALES[0], 1],
  [LOCALES[1], 2],
] as const)
  test.describe(`${locale} at ${deviceScaleFactor} pixels to one`, () => {
    test.use({ deviceScaleFactor });

    test(`setbacks and endings fit every desktop window, ${locale}`, async ({ page, play }) => {
      await setbacks(page, play, locale, DESKTOPS);
    });
  });
