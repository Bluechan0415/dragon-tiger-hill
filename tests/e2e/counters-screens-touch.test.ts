/** Phones and tablets, upright and on their side: counters, the large map and news. */
import { test } from './play';
import { counters, LOCALES, TOUCH } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

for (const locale of LOCALES)
  test(`counters, the large map and news fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await counters(page, play, locale, TOUCH);
  });
