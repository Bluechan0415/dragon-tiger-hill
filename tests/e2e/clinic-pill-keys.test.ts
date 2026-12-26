/** The clinic pill bought by keys alone: W/S or the D-pad chooses, E buys, Q leaves, in both languages. */
import { expect, type Play, test } from './play';

const locales = ['en-HK', 'yue-HK'] as const;
type Locale = (typeof locales)[number];

/** What the title, the counter and the notice say, read from messages/en-HK.json and messages/yue-HK.json. */
const WORDING: Record<
  Locale,
  { start: string; clinic: string; heal: string; pill: string; notice: string; body: string }
> = {
  'en-HK': {
    start: 'Start',
    clinic: 'Ping On Night Clinic',
    heal: 'Patch me up',
    pill: 'Ecstasy pill',
    notice: 'One pill',
    body: 'Thirty seconds of everything breathing.',
  },
  'yue-HK': {
    start: '開始',
    clinic: '平安夜診',
    heal: '包紮傷口',
    pill: '搖頭丸',
    notice: '啪咗一粒',
    body: '之後三十秒，成個世界都識呼吸。',
  },
};

/**
 * One tick of the movement stick pushed down (`1`, or S) or up (`-1`, or W), followed by one at rest, which is what
 * the keyboard adapter reports when a key goes down and comes back up. The counter's own W/S handling reads this.
 */
const lean = (page: Play['page'], direction: -1 | 1) =>
  page.evaluate((y) => {
    const { game } = window;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding, dt) => {
      const i = read(riding, dt);
      i.y = y;
      return i;
    };
    game.tick(1 / 30);
    game.input.read = read;
    game.tick(1 / 30);
  }, direction);

const cash = (page: Play['page']) => page.evaluate(() => window.game.businesses.cash);
const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const tripClass = (page: Play['page']) =>
  page.evaluate(() => ({
    trip: window.game.gfx.renderer.domElement.classList.contains('trip'),
    animation: getComputedStyle(window.game.gfx.renderer.domElement).animationName,
  }));

for (const locale of locales) {
  test(`the clinic counter takes W/S, E and Q from the keyboard in ${locale}`, async ({ page, play }) => {
    const words = WORDING[locale];
    await play.speak(locale, 1000);
    await play.open();
    await page.getByRole('button', { name: words.start }).click();
    await play.run(0.3);
    await play.skipScenes();

    // In front of the clinic, healthy, with $1000 in your pocket.
    await play.visit('clinic');
    expect(await cash(page)).toBe(1000);
    expect(await stats(page)).toMatchObject({ health: 100, high: 0 });

    // E opens the counter.
    await play.press('enter');
    const menu = page.getByRole('region', { name: words.clinic });
    const heal = menu.getByRole('button', { name: words.heal });
    const pill = menu.getByRole('button', { name: words.pill });
    await expect(menu).toBeVisible();
    await expect(heal).toBeVisible();
    await expect(pill).toBeVisible();
    await expect(pill).toContainText('$300');
    // The counter opens on the heal at index 0. A whole player has nothing to patch, so the pill below is the buyable one.
    await expect(heal).toHaveAttribute('aria-current', 'true');
    await expect(heal).toHaveAttribute('aria-disabled', 'true');
    await expect(pill).toHaveAttribute('aria-current', 'false');
    await expect(pill).toHaveAttribute('aria-disabled', 'false');

    // W from index 0 wraps up to the last offer, the pill.
    await lean(page, -1);
    await expect(pill).toHaveAttribute('aria-current', 'true');
    await expect(heal).toHaveAttribute('aria-current', 'false');
    await expect(heal).toHaveAttribute('aria-disabled', 'true');
    // S goes back down to the heal, then S again down to the pill: the disabled offer does not get bought on the way.
    await lean(page, 1);
    await expect(heal).toHaveAttribute('aria-current', 'true');
    await expect(pill).toHaveAttribute('aria-current', 'false');
    await lean(page, 1);
    await expect(pill).toHaveAttribute('aria-current', 'true');
    await expect(heal).toHaveAttribute('aria-current', 'false');
    expect(await cash(page)).toBe(1000);
    expect(await stats(page)).toMatchObject({ health: 100, high: 0 });

    // E buys the selected pill. It is bought inside the tick, so the thirty-second clock, set to 30 on purchase, has
    // already spent the two ticks Play.press runs by the time it can be read: just under 30, never 30 exactly.
    await play.press('enter');
    expect(await cash(page)).toBe(700);
    const bought = await stats(page);
    expect(bought.health).toBe(100);
    expect(bought.high).toBeGreaterThan(29.9);
    expect(bought.high).toBeLessThanOrEqual(30);
    await expect(page.getByText(words.notice, { exact: true })).toBeVisible();
    await expect(page.getByText(words.body, { exact: true })).toBeVisible();
    await expect(menu).toBeVisible();

    // Q leaves the counter, and the canvas is already tripping.
    await play.press('kick');
    await expect(menu).toBeHidden();
    await expect(pill).toBeHidden();
    expect(await cash(page)).toBe(700);
    expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });
    const after = await play.run(0.1);
    expect(after.health).toBe(100);
    expect(after.high).toBeGreaterThan(29.7);
    expect(after.high).toBeLessThanOrEqual(bought.high);
    expect(after.trip).toBeGreaterThan(0);
    expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });
  });
}
