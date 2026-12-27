/** The clinic pill's CSS sway: the canvas swims under a level HUD, never bares the backdrop, and stops for reduced motion. */
import { mkdir, writeFile } from 'node:fs/promises';

import type { Locator } from '@playwright/test';
import sharp from 'sharp';

import { expect, inOrder, type Play, test } from './play';

const SCRATCH = 'reports/checks/css-hud';
/** One iteration of `swim` in src/ui/styles.css: 2.8s, ease-in-out, infinite alternate. */
const SWIM_MS = 2800;
/** The offsets of the five authored keyframes, as percentages of one iteration. */
const KEYFRAMES = [0, 25, 50, 75, 100] as const;
/** Body backdrop behind #stage, replaced with this sentinel only while probing for exposed edges. */
const PROBE = '#ff2fe1';
const PROBE_RGB = [255, 47, 225] as const;

type Size = { readonly width: number; readonly height: number };
type Box = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly right: number;
  readonly bottom: number;
};

async function ready(page: Play['page'], play: Play, { width, height }: Size, reducedMotion = false) {
  await page.setViewportSize({ width, height });
  if (reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { locale: 'en-HK', tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await play.start();
  await play.skipScenes();
}

/** Buys the pill at the night clinic and steps back out onto Third Street. */
async function buyPill(page: Play['page'], play: Play, { visited = false } = {}) {
  if (!visited) await play.visit('clinic');
  await play.press('enter');
  await page.getByRole('button', { name: /Ecstasy pill/u }).click();
  await page.getByRole('button', { name: 'Leave' }).click();
}

/** Draws one frame with the WebGL canvas awake; ?e2e otherwise only ticks and leaves the canvas blank. */
const drawFrame = (page: Play['page']) =>
  page.evaluate(async () => {
    await new Promise<void>((done) => requestAnimationFrame(() => done()));
    window.game.gfx.render();
    await new Promise<void>((done) => requestAnimationFrame(() => done()));
  });

const canvasInfo = (page: Play['page']) =>
  page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    const style = getComputedStyle(canvas);
    const first = canvas.getAnimations()[0];
    const rect = canvas.getBoundingClientRect();
    return {
      trip: canvas.classList.contains('trip'),
      animationName: style.animationName,
      animationDuration: style.animationDuration,
      animationDirection: style.animationDirection,
      animationIterationCount: style.animationIterationCount,
      transform: style.transform,
      origin: style.transformOrigin,
      willChange: style.willChange,
      filter: style.filter,
      delay: style.animationDelay,
      animations: canvas.getAnimations().length,
      running: first?.playState ?? null,
      runningName: first instanceof CSSAnimation ? first.animationName : null,
      rect: [rect.x, rect.y, rect.width, rect.height],
      size: [canvas.offsetWidth, canvas.offsetHeight],
    };
  });

const ink = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return {
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      right: r.right,
      bottom: r.bottom,
      transform: s.transform,
      rotate: s.rotate,
      scale: s.scale,
    };
  });

/**
 * Freezes `swim` at one of its authored keyframes through the Web Animations API. The computed matrix is checked
 * against the authored keyframe applied to a probe of the same box, then every viewport corner is mapped back into
 * the untransformed canvas to measure how far it sits from the canvas edge.
 */
const seekSwim = (page: Play['page'], percent: number) =>
  page.evaluate(
    async ({ percent: p, duration }) => {
      const canvas = window.game.gfx.renderer.domElement;
      const animation = canvas.getAnimations()[0];
      if (!(animation instanceof CSSAnimation)) throw new Error('The canvas has no CSS animation to seek');
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect)) throw new Error('The canvas animation has no keyframes');
      // The game advances the paused animation by negative delay. Seek a full forward pass after time zero.
      animation.currentTime = (effect.getTiming().delay ?? 0) + (2 + p / 100) * duration;
      await new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      });
      const style = getComputedStyle(canvas);
      const matrix = new DOMMatrixReadOnly(style.transform);
      const authored = effect
        .getKeyframes()
        .find((k) => Math.abs((k.computedOffset ?? k.offset ?? 0) - p / 100) < 1e-6)?.transform;
      if (typeof authored !== 'string') throw new Error(`No authored keyframe at ${p}%`);
      // the authored transform uses percentages, so evaluate it on a probe of the canvas' own box
      const probe = document.createElement('div');
      probe.style.cssText = `position:fixed;inset:0;width:100%;height:100%;transform:${authored}`;
      probe.style.setProperty('--trip', style.getPropertyValue('--trip'));
      document.body.append(probe);
      const expected = new DOMMatrixReadOnly(getComputedStyle(probe).transform);
      probe.remove();
      const got = [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f] as const;
      const want = [expected.a, expected.b, expected.c, expected.d, expected.e, expected.f] as const;
      const matchesKeyframe = got.every((v, i) => Math.abs(v - (want[i] ?? 0)) < 1e-3);
      const [ox = 0, oy = 0] = style.transformOrigin.split(' ').map((v) => Number.parseFloat(v));
      const [width, height] = [canvas.offsetWidth, canvas.offsetHeight];
      const det = matrix.a * matrix.d - matrix.b * matrix.c;
      if (det === 0) throw new Error('The swim transform is singular');
      const corners = [
        [0, 0],
        [innerWidth, 0],
        [0, innerHeight],
        [innerWidth, innerHeight],
      ].map(([x = 0, y = 0]) => {
        const dx = x - ox - matrix.e;
        const dy = y - oy - matrix.f;
        const lx = (matrix.d * dx - matrix.c * dy) / det + ox;
        const ly = (-matrix.b * dx + matrix.a * dy) / det + oy;
        return { x, y, lx, ly, marginX: Math.min(lx, width - lx), marginY: Math.min(ly, height - ly) };
      });
      const quad = [
        [0, 0],
        [width, 0],
        [width, height],
        [0, height],
      ].map(
        ([x = 0, y = 0]) =>
          [
            ox + matrix.a * (x - ox) + matrix.c * (y - oy) + matrix.e,
            oy + matrix.b * (x - ox) + matrix.d * (y - oy) + matrix.f,
          ] as const,
      );
      const xs = quad.map(([x]) => x);
      const ys = quad.map(([, y]) => y);
      const bounds = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
      const rect = canvas.getBoundingClientRect();
      return {
        percent: p,
        keyframe: authored,
        transform: style.transform,
        matrix: got,
        matchesKeyframe,
        boundsMatch:
          Math.abs(bounds.left - rect.left) < 0.05 &&
          Math.abs(bounds.top - rect.top) < 0.05 &&
          Math.abs(bounds.right - rect.right) < 0.05 &&
          Math.abs(bounds.bottom - rect.bottom) < 0.05,
        bounds,
        viewport: [innerWidth, innerHeight] as const,
        canvas: [width, height] as const,
        origin: [ox, oy] as const,
        corners,
        minMarginPx: Math.min(...corners.flatMap((c) => [c.marginX, c.marginY])),
      };
    },
    { percent, duration: SWIM_MS },
  );

type Ink = Awaited<ReturnType<typeof ink>>;
type SeekReading = Awaited<ReturnType<typeof seekSwim>>;

const raster = async (png: Buffer, clip?: { left: number; top: number; width: number; height: number }) => {
  const { data, info } = await (clip ? sharp(png).extract(clip) : sharp(png))
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels };
};

type Raster = Awaited<ReturnType<typeof raster>>;

const differingPixels = (a: Raster, b: Raster) => {
  if (a.width !== b.width || a.height !== b.height) throw new Error('Rasters are not the same size');
  let differing = 0;
  for (let i = 0; i < a.data.length; i += a.channels)
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) differing++;
  return differing;
};

const solidPixels = (image: Raster, [r, g, b]: readonly [number, number, number]) => {
  const found = new Set<number>();
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const i = (y * image.width + x) * image.channels;
      if (image.data[i] === r && image.data[i + 1] === g && image.data[i + 2] === b) found.add(y * image.width + x);
    }
  return found;
};

/** An integer clip inside an opaque HUD plate, away from its rounded corners. */
const inset = (box: Box, px: number) => ({
  left: Math.ceil(box.x) + px,
  top: Math.ceil(box.y) + px,
  width: Math.floor(box.right) - Math.ceil(box.x) - 2 * px,
  height: Math.floor(box.bottom) - Math.ceil(box.y) - 2 * px,
});

test('the canvas swims for the thirty-second trip, then settles', async ({ page, play }) => {
  await ready(page, play, { width: 1280, height: 720 });
  const atRest = await canvasInfo(page);
  expect(atRest).toMatchObject({ trip: false, animationName: 'none', transform: 'none', animations: 0 });

  await buyPill(page, play);
  let state = await play.run(1.2);
  expect(state.high).toBeCloseTo(28.8, 2);
  expect(state.trip).toBe(1);
  const swimming = await canvasInfo(page);
  expect(swimming).toMatchObject({
    trip: true,
    animationName: 'swim',
    animationDuration: '2.8s',
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
    animations: 1,
    running: 'paused',
    delay: '-1.2s',
    runningName: 'swim',
  });
  expect(swimming.transform).toMatch(/^matrix\(/u);
  expect(swimming.rect).not.toEqual([0, 0, 1280, 720]);

  // still held two seconds from the end, easing off, and then nothing of it is left
  state = await play.run(27.8);
  expect(state.high).toBeCloseTo(1, 1);
  expect(state.trip).toBeGreaterThan(0.4);
  expect(state.trip).toBeLessThan(0.6);
  expect(await canvasInfo(page)).toMatchObject({ trip: true, animationName: 'swim' });

  state = await play.run(1.05);
  expect(state.high).toBe(0);
  expect(state.trip).toBe(0);
  await expect.poll(async () => (await canvasInfo(page)).trip).toBe(false);
  const settled = await canvasInfo(page);
  expect(settled.animationName).not.toBe('swim');
  expect(settled).toMatchObject({
    trip: false,
    animationName: 'none',
    transform: 'none',
    animations: 0,
    rect: [0, 0, 1280, 720],
  });
});

test.describe('HUD', () => {
  // The price line is only five characters. Capture it at 2x to compare enough solid pixels in the small type.
  const scale = 2;
  test.use({ deviceScaleFactor: scale });
  const crop = (png: Buffer, box: { left: number; top: number; width: number; height: number }) =>
    raster(png, { left: box.left * scale, top: box.top * scale, width: box.width * scale, height: box.height * scale });

  test('the HUD stays level and pixel-still over the swimming canvas', async ({ page, play }, info) => {
    await ready(page, play, { width: 1280, height: 720 });
    await mkdir(SCRATCH, { recursive: true });
    await play.visit('clinic');

    const guide = page.locator('#ui dl');
    const goal = page.locator('#ui section.over');
    const anchor = page.locator('#ui [aria-live="polite"]').filter({ has: page.locator('.over') });
    const notices = anchor.locator('.over');
    const notice = notices.filter({ hasText: '-$300' });
    const streetPlate = page.locator('#ui .plate[translate="no"]');
    const promptPlate = page.locator('#ui p.plate:not([translate="no"])');

    // before the pill: the mission-title notice is up, with the same anchor the pill notice will use
    const earlyNotice = notices.first();
    await expect(earlyNotice).toBeVisible();
    const before = {
      guide: await ink(guide),
      goal: await ink(goal),
      anchor: await ink(anchor),
      notice: await ink(earlyNotice),
      street: await ink(streetPlate),
    };
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = 'hidden';
    });
    const beforeHidden = await page.screenshot({ path: `${SCRATCH}/hud-before-hidden-1280x720.png` });
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = '';
    });

    await buyPill(page, play, { visited: true });
    const state = await play.run(1.2);
    expect(state.trip).toBe(1);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('You take the pill');
    await drawFrame(page);

    const during = {
      guide: await ink(guide),
      goal: await ink(goal),
      anchor: await ink(anchor),
      notice: await ink(notice),
      street: await ink(streetPlate),
      prompt: await ink(promptPlate),
    };

    // HUD ink is never rotated, skewed or scaled; the notice stays centred on the viewport and only grows to fit its copy
    for (const named of Object.entries({ ...before, ...during })) {
      const [name, box] = named;
      expect(box.transform, `${name} transform`).toBe('none');
      expect(box.rotate, `${name} rotate`).toBe('none');
      expect(box.scale, `${name} scale`).toBe('none');
    }
    expect(during.guide).toEqual(before.guide);
    expect(during.goal).toEqual(before.goal);
    expect(during.guide.y).toBe(203);
    // The flex container centres both captions. An odd number of font layout units can leave a half-unit remainder.
    await expect(anchor).toHaveCSS('justify-content', 'center');
    expect(during.anchor.x + during.anchor.width / 2).toBeCloseTo(640, 2);
    expect(during.notice.y).toBeCloseTo(720 * 0.18, 1);
    expect(before.anchor.x + before.anchor.width / 2).toBeCloseTo(during.anchor.x + during.anchor.width / 2, 2);
    expect(before.notice.y).toBeCloseTo(during.notice.y, 2);

    // the HUD painted on its own, before the pill and while tripping, differs nowhere in the guide's region
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = 'hidden';
    });
    const duringHidden = await page.screenshot({ path: `${SCRATCH}/hud-during-hidden-1280x720.png` });
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = '';
    });
    const guideClip = {
      left: Math.floor(during.guide.x) - 1,
      top: Math.floor(during.guide.y) - 1,
      width: Math.ceil(during.guide.width) + 2,
      height: Math.ceil(during.guide.height) + 2,
    };
    const guideBefore = await crop(beforeHidden, guideClip);
    const guideDuring = await crop(duringHidden, guideClip);
    expect(differingPixels(guideBefore, guideDuring), 'guide region before vs during, canvas hidden').toBe(0);

    // seek the live CSS animation to each authored keyframe and check the HUD boxes against the untransformed ones
    const frozen: { canvas: SeekReading; guide: Ink; goal: Ink; notice: Ink; street: Ink; prompt: Ink }[] = [];
    await inOrder(KEYFRAMES, async (percent) => {
      const canvas = await seekSwim(page, percent);
      frozen.push({
        canvas,
        guide: await ink(guide),
        goal: await ink(goal),
        notice: await ink(notice),
        street: await ink(streetPlate),
        prompt: await ink(promptPlate),
      });
    });
    expect(new Set(frozen.map((f) => f.canvas.transform)).size, 'distinct canvas transforms').toBe(KEYFRAMES.length);
    for (const f of frozen) {
      expect(f.canvas.matchesKeyframe, `computed matrix equals authored keyframe ${f.canvas.percent}%`).toBe(true);
      expect(f.canvas.boundsMatch, 'geometry model matches the browser bounding box').toBe(true);
      expect(f.notice).toEqual(during.notice);
      expect(f.guide).toEqual(during.guide);
      expect(f.goal).toEqual(during.goal);
      expect(f.street).toEqual(during.street);
      expect(f.prompt).toEqual(during.prompt);
    }

    // the most tilted keyframe: compare the HUD with the canvas visible and removed from underneath it
    const tilted = await seekSwim(page, 50);
    expect(tilted.matchesKeyframe).toBe(true);
    const visible = await page.screenshot({ path: `${SCRATCH}/hud-frozen50-visible-1280x720.png` });
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = 'hidden';
    });
    const hidden = await page.screenshot({ path: `${SCRATCH}/hud-frozen50-hidden-1280x720.png` });
    await page.evaluate(() => {
      window.game.gfx.renderer.domElement.style.visibility = '';
    });
    await info.attach('HUD over the canvas frozen at 50% of swim', { body: visible, contentType: 'image/png' });
    await info.attach('The same HUD with the canvas hidden', { body: hidden, contentType: 'image/png' });

    const fullVisible = await raster(visible);
    const fullHidden = await raster(hidden);
    expect(differingPixels(fullVisible, fullHidden), 'the scene is actually drawn behind the HUD').toBeGreaterThan(
      200_000 * scale * scale,
    );

    // opaque plates: every pixel inside the border is identical whether the tilted canvas is behind them or gone
    const plateDiffs: Record<string, number> = {};
    await inOrder(
      [
        ['street', during.street],
        ['prompt', during.prompt],
      ] as const,
      async ([name, box]) => {
        const clip = inset(box, 5);
        const on = await crop(visible, clip);
        const off = await crop(hidden, clip);
        plateDiffs[name] = differingPixels(on, off);
        expect(plateDiffs[name], `${name} plate interior with canvas visible vs hidden`).toBe(0);
      },
    );

    // the notice is text directly over the canvas: its solid glyph pixels must stay in exactly the same places
    const noticeClip = {
      left: Math.floor(during.notice.x) - 8,
      top: Math.floor(during.notice.y) - 6,
      width: Math.ceil(during.notice.width) + 16,
      height: Math.ceil(during.notice.height) + 12,
    };
    const noticeVisible = await crop(visible, noticeClip);
    const noticeHidden = await crop(hidden, noticeClip);
    const glyphs: Record<string, { reference: number; moved: number }> = {};
    for (const [label, rgb, least] of [
      ['title', [255, 180, 84], 1500],
      ['body', [243, 243, 238], 200],
    ] as const) {
      const reference = solidPixels(noticeHidden, rgb);
      const shown = solidPixels(noticeVisible, rgb);
      expect(reference.size, `${label} solid glyph pixels in the reference`).toBeGreaterThan(least);
      let moved = 0;
      for (const pixel of reference) if (!shown.has(pixel)) moved++;
      glyphs[label] = { reference: reference.size, moved };
      expect(moved, `${label} solid glyph pixels that moved or vanished with the canvas shown`).toBe(0);
    }

    await writeFile(
      `${SCRATCH}/hud-summary.json`,
      `${JSON.stringify(
        {
          before,
          during,
          frozen: frozen.map((f) => ({
            percent: f.canvas.percent,
            transform: f.canvas.transform,
            notice: f.notice,
            street: f.street,
          })),
          tilted: { transform: tilted.transform, matrix: tilted.matrix },
          visibleVsHidden: { differingPixels: differingPixels(fullVisible, fullHidden), plateDiffs, glyphs },
        },
        null,
        2,
      )}\n`,
    );
  });
});

for (const size of [
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
] as const) {
  test(`no backdrop is exposed at the canvas edges at any swim keyframe at ${size.width}x${size.height}`, async ({
    page,
    play,
  }, info) => {
    await ready(page, play, size);
    await mkdir(SCRATCH, { recursive: true });
    await buyPill(page, play);
    const state = await play.run(1.2);
    expect(state.trip).toBe(1);
    expect(await canvasInfo(page)).toMatchObject({ trip: true, animationName: 'swim' });
    await drawFrame(page);

    // a bright sentinel where the backdrop would show through if the canvas ever stopped short of a corner
    await page.evaluate((colour) => {
      document.body.style.background = colour;
    }, PROBE);

    const measured: (SeekReading & { exposedBackdropPixels: number })[] = [];
    await inOrder(KEYFRAMES, async (percent) => {
      const canvas = await seekSwim(page, percent);
      const png = await page.screenshot({
        path: `${SCRATCH}/edge-${size.width}x${size.height}-${String(percent).padStart(3, '0')}.png`,
      });
      const frame = await raster(png);
      let exposed = 0;
      for (let i = 0; i < frame.data.length; i += frame.channels)
        if (frame.data[i] === PROBE_RGB[0] && frame.data[i + 1] === PROBE_RGB[1] && frame.data[i + 2] === PROBE_RGB[2])
          exposed++;
      measured.push({ ...canvas, exposedBackdropPixels: exposed });
      expect(exposed, `backdrop pixels visible at keyframe ${percent}% (${canvas.transform})`).toBe(0);
    });

    expect(new Set(measured.map((k) => k.transform)).size, 'distinct canvas transforms').toBe(KEYFRAMES.length);
    for (const k of measured) {
      expect(k.matchesKeyframe, `computed matrix equals authored keyframe ${k.percent}%`).toBe(true);
      expect(k.boundsMatch, 'geometry model matches the browser bounding box').toBe(true);
      expect(k.minMarginPx, `nearest viewport corner sits inside the canvas at keyframe ${k.percent}%`).toBeGreaterThan(
        0,
      );
    }
    const worst = measured.reduce((a, b) => (b.minMarginPx < a.minMarginPx ? b : a));
    expect(measured.map((k) => k.percent)).toEqual([...KEYFRAMES]);

    await writeFile(
      `${SCRATCH}/edge-${size.width}x${size.height}.json`,
      `${JSON.stringify({ viewport: size, probeColour: PROBE, worst: worst.percent, frames: measured }, null, 2)}\n`,
    );
    await info.attach(`canvas at its tightest keyframe, ${size.width}x${size.height}`, {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  });
}

test('reduced motion keeps a steady tint until the pill wears off', async ({ page, play }) => {
  await ready(page, play, { width: 1280, height: 720 }, true);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  const rest = { trip: false, animationName: 'none', transform: 'none', animations: 0, rect: [0, 0, 1280, 720] };
  expect(await canvasInfo(page)).toMatchObject(rest);

  await play.visit('clinic');
  expect((await canvasInfo(page)).filter).toBe('none');
  await play.press('enter');
  await page.getByRole('button', { name: /Ecstasy pill/u }).click();
  await page.getByRole('button', { name: 'Leave' }).click();

  let state = await play.run(1.2);
  expect(state.trip).toBe(1);
  expect(state.high).toBeCloseTo(28.8, 2);
  const tripping = await canvasInfo(page);
  // the class is on the canvas, but no animation or transform reaches it
  expect(tripping).toMatchObject({ ...rest, trip: true, willChange: 'auto', animationName: 'none' });
  expect(tripping.animationName).not.toBe('swim');
  expect(tripping.filter).toBe('sepia(0.4)');

  state = await play.run(27.8);
  expect(state.high).toBeCloseTo(1, 1);
  expect(state.trip).toBeGreaterThan(0.4);
  expect(state.trip).toBeLessThan(0.6);
  expect(await canvasInfo(page)).toMatchObject({ ...rest, trip: true, animationName: 'none' });

  state = await play.run(1.05);
  expect(state.high).toBe(0);
  expect(state.trip).toBe(0);
  await expect.poll(async () => (await canvasInfo(page)).trip).toBe(false);
  expect((await canvasInfo(page)).filter).toBe('none');
  const settled = await canvasInfo(page);
  expect(settled).toMatchObject(rest);
  expect(settled.animationName).not.toBe('swim');
});
