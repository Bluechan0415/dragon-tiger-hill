/** Phones and tablets, upright and on their side: setbacks and endings. */
import { test } from './play';
import { setbacks, LOCALES, TOUCH } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

for (const locale of LOCALES)
  test(`setbacks and endings fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await setbacks(page, play, locale, TOUCH);
  });
