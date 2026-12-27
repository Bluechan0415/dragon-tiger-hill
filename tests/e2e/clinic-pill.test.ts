/** The night clinic's ecstasy pill: $300, a thirty second trip, and a picture that really changes. */
import { expect, type Play, test } from './play';

const ready = async (
  page: Play['page'],
  play: Play,
  { tier = 'medium', cash = 1000 }: { tier?: 'medium' | 'high' | 'ultra'; cash?: number } = {},
) => {
  await page.addInitScript(
    ([t, c]) => {
      localStorage.setItem(
        'dragon-tiger-hill',
        JSON.stringify({
          state: { settings: { locale: 'en-HK', tier: t }, save: { version: 2, cash: c, chapter: 0 } },
          version: 0,
        }),
      );
    },
    [tier, cash] as const,
  );
  await play.open();
  await play.start();
  await play.skipScenes();
};

const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const cash = (page: Play['page']) => page.evaluate(() => window.game.businesses.cash);
const tripClass = (page: Play['page']) =>
  page.evaluate(() => ({
    trip: window.game.gfx.renderer.domElement.classList.contains('trip'),
    animation: getComputedStyle(window.game.gfx.renderer.domElement).animationName,
  }));
/** How far the canvas sway has stretched the picture, 1 when straight. */
const sway = (page: Play['page']) =>
  page.evaluate(() => {
    const t = getComputedStyle(window.game.gfx.renderer.domElement).transform;
    if (t === 'none') return 1;
    return new DOMMatrixReadOnly(t).a;
  });
/** Mean chroma of the frame actually drawn, read back from the canvas (include the browser's colour filter). */
const colour = (page: Play['page']) =>
  page.evaluate(async () => {
    await new Promise((done) => {
      requestAnimationFrame(done);
    });
    window.game.gfx.render();
    const c = document.createElement('canvas');
    [c.width, c.height] = [240, 135];
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return 0;
    const canvas = window.game.gfx.renderer.domElement;
    g.filter = getComputedStyle(canvas).filter;
    g.drawImage(canvas, 0, 0, 240, 135);
    const d = g.getImageData(0, 0, 240, 135).data;
    let chroma = 0;
    for (let i = 0; i < d.length; i += 4)
      chroma += Math.max(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0) - Math.min(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0);
    return chroma / (d.length / 4);
  });

test('the clinic sells an ecstasy pill for $300 and the trip lasts thirty seconds', async ({ page, play }) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('$300');
  // a whole player has nothing for the doctor to patch, but the pill is on sale
  await expect(page.getByRole('button', { name: /Patch me up/u })).toHaveAttribute('aria-disabled', 'true');
  await pill.click();
  expect(await cash(page)).toBe(700);
  expect(await stats(page)).toMatchObject({ health: 100, high: 30 });
  await expect(page.getByText('You take the pill', { exact: true })).toBeVisible();
  await expect(page.getByText('-$300', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Leave' }).click();

  // the sway comes in with the colour instead of snapping on at full strength
  let s = await play.run(0.1);
  expect(s.high).toBeCloseTo(29.9, 1);
  expect(s.trip).toBeGreaterThan(0);
  expect(s.trip).toBeLessThan(0.25);
  const rising = await sway(page);
  expect(rising).toBeGreaterThan(1.005);
  expect(rising).toBeLessThan(1.04);

  s = await play.run(1.1);
  expect(s.high).toBeCloseTo(28.8, 2);
  expect(s.trip).toBe(1);
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });
  const full = await sway(page);
  expect(full).toBeGreaterThan(1.08);

  // still holding with two seconds to go, then easing off
  s = await play.run(27.8);
  expect(s.high).toBeCloseTo(1, 1);
  expect(s.trip).toBeGreaterThan(0.4);
  expect(s.trip).toBeLessThan(0.6);
  expect((await tripClass(page)).trip).toBe(true);
  const easing = await sway(page);
  expect(easing).toBeGreaterThan(1.02);
  expect(easing).toBeLessThan(full);

  // and at thirty seconds nothing of it is left
  s = await play.run(1.05);
  expect(s.high).toBe(0);
  expect(s.trip).toBe(0);
  await expect.poll(async () => (await tripClass(page)).trip).toBe(false);
  expect((await tripClass(page)).animation).not.toBe('swim');
});

test('a second pill has to wait until the first wears off, even with enough money', async ({ page, play }) => {
  await ready(page, play, { cash: 600 });
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await pill.click();
  expect(await cash(page)).toBe(300);
  expect((await play.run(12)).high).toBeCloseTo(18, 1);
  await expect(pill).toBeDisabled();
  await pill.click({ force: true });
  expect(await cash(page)).toBe(300);
  expect((await stats(page)).high).toBeCloseTo(18, 1);
  expect(await play.run(18.1)).toMatchObject({ high: 0, health: 80 });
  await expect(pill).toBeEnabled();
  await pill.click();
  expect(await cash(page)).toBe(0);
  expect((await stats(page)).high).toBe(30);
  await expect(pill).toHaveAttribute('aria-disabled', 'true');
  await pill.evaluate((el: HTMLElement) => el.click());
  expect(await cash(page)).toBe(0);
  expect((await stats(page)).high).toBe(30);
  await page.getByRole('button', { name: 'Leave' }).click();
  expect((await play.run(1)).high).toBeCloseTo(29, 1);
});

test('a player with $299 cannot buy a pill', async ({ page, play }) => {
  await ready(page, play, { cash: 299 });
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toHaveAttribute('aria-disabled', 'true');
  await pill.evaluate((el: HTMLElement) => el.click());
  expect(await cash(page)).toBe(299);
  expect(await stats(page)).toMatchObject({ high: 0, trip: 0 });
  expect((await tripClass(page)).trip).toBe(false);
});

test('pausing holds the trip where it is until play resumes', async ({ page, play }) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  await page.getByRole('button', { name: /Ecstasy pill/u }).click();
  await page.getByRole('button', { name: 'Leave' }).click();
  const running = await play.run(2);
  expect(running.high).toBeCloseTo(28, 1);
  await page.evaluate(() => window.flow.send({ type: 'PAUSE' }));
  expect((await stats(page)).phase).toBe('paused');
  const resting = await play.run(5);
  expect(resting.high).toBe(running.high);
  expect(resting.trip).toBe(0);
  expect((await tripClass(page)).trip).toBe(false);
  await page.evaluate(() => window.flow.send({ type: 'RESUME' }));
  const again = await play.run(1);
  expect(again.high).toBeCloseTo(running.high - 1, 1);
  expect(again.trip).toBe(1);
});

for (const tier of ['medium', 'high', 'ultra'] as const) {
  test(`the ${tier} renderer draws a visibly tripping picture, then settles`, async ({ page, play }) => {
    await ready(page, play, { tier });
    await play.visit('clinic');
    const before = await colour(page);
    await play.press('enter');
    await page.getByRole('button', { name: /Ecstasy pill/u }).click();
    await page.getByRole('button', { name: 'Leave' }).click();
    expect((await play.run(1.2)).trip).toBe(1);
    const during = await colour(page);
    expect(during, `${tier}: chroma before ${before}, during ${during}`).toBeGreaterThan(before * 1.25);
    expect((await play.run(29.2)).trip).toBe(0);
    const after = await colour(page);
    expect(after, `${tier}: chroma during ${during}, after ${after}`).toBeLessThan(during * 0.92);
    expect((await tripClass(page)).trip).toBe(false);
  });
}
