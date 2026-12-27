/** Real shop names on the large map: there to find your way by, once zoomed in far enough to read them. */
import data from '../../src/assets/shops.json' with { type: 'json' };
import { expect, type Play, test } from './play';

/** Every piece of text in the next picture of the large map, with the box it takes up. */
const written = (play: Play) =>
  play.page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('.map-sheet canvas');
    const g = canvas?.getContext('2d');
    if (!g) throw new Error('No map');
    const found: { text: string; small: boolean; x: number; y: number; w: number; h: number }[] = [];
    const fill = g.fillText.bind(g);
    g.fillText = (text, x, y) => {
      const t = g.getTransform();
      const size = Number(/([\d.]+)px/u.exec(g.font)?.[1]);
      const long = g.measureText(text).width;
      const [w, h] = [Math.abs(t.a) * long + Math.abs(t.c) * size, Math.abs(t.b) * long + Math.abs(t.d) * size];
      const small = g.fillStyle === '#b9c4bf';
      found.push({ text, small, x: t.a * x + t.c * y + t.e, y: t.b * x + t.d * y + t.f, w, h });
      fill(text, x, y);
    };
    // one redraw of the map's own, on the game clock
    for (let i = 0; i < 4; i++) window.game.tick(1 / 30);
    await new Promise(requestAnimationFrame);
    g.fillText = fill;
    const first = found[0]?.text;
    const again = found.findIndex((f, i) => i > 0 && f.text === first && f.x === found[0].x);
    return again > 0 ? found.slice(0, again) : found;
  });

/** What each shop of the survey is called in a language. A few have a name in one language only. */
const names = {
  'en-HK': new Set(data.shops.map((s) => s.en || s.zh)),
  'yue-HK': new Set(data.shops.map((s) => s.zh || s.en)),
};

for (const [locale, zoomIn, zoomOut] of [
  ['en-HK', 'Zoom in for shop names', 'Whole district'],
  ['yue-HK', '放大睇舖名', '睇返全區'],
] as const)
  test(`shop names show on the large map only when zoomed in, ${locale}`, async ({ page, play }) => {
    await play.speak(locale);
    await play.open();
    await page.getByRole('button', { name: locale === 'en-HK' ? 'Start' : '開始' }).click();
    await play.run(0.3);
    await play.skipScenes();
    await page.keyboard.down('KeyM');
    await play.run(0.1);
    await page.keyboard.up('KeyM');
    expect((await written(play)).filter((f) => f.small)).toEqual([]);
    await page.getByRole('button', { name: zoomIn }).click();
    const labels = await written(play);
    const shops = labels.filter((f) => f.small);
    expect(shops.length).toBeGreaterThan(3);
    expect(shops.map((s) => s.text).filter((text) => !names[locale].has(text))).toEqual([]);
    const clashes = shops.flatMap((s) =>
      labels
        .filter((o) => o !== s && Math.abs(s.x - o.x) * 2 < s.w + o.w - 1 && Math.abs(s.y - o.y) * 2 < s.h + o.h - 1)
        .map((o) => `${s.text} / ${o.text}`),
    );
    expect(clashes).toEqual([]);
    await page.screenshot({ path: `reports/jobs/shops-${locale}.png` });
    await page.getByRole('button', { name: zoomOut }).click();
    expect((await written(play)).filter((f) => f.small)).toEqual([]);
  });
