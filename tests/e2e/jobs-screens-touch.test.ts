/** Phones and tablets, upright and on their side: side jobs. */
import { test } from './play';
import { jobs, LOCALES, TOUCH } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

for (const locale of LOCALES)
  test(`side jobs fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await jobs(page, play, locale, TOUCH);
  });
