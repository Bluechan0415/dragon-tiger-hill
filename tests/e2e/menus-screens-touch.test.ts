/** Phones and tablets, upright and on their side: the title, dialogue and the pause menu. */
import { test } from './play';
import { menus, LOCALES, TOUCH } from './screens';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

for (const locale of LOCALES)
  test(`the title, dialogue and the pause menu fit every phone and tablet, ${locale}`, async ({ page, play }) => {
    await menus(page, play, locale, TOUCH);
  });
