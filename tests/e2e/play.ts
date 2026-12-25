/** Steps the game by hand, so tests run at the same speed on any machine. */
import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

import { expect, type Page, test as base } from '@playwright/test';

import { paint, scriptId } from '../../scripts/lib/coverage';

/** One page can only show one screen at a time, so these steps run strictly one after another. */
export const inOrder = <T>(items: readonly T[], step: (item: T) => Promise<void>) =>
  items.reduce((before, item) => before.then(() => step(item)), Promise.resolve());

export class Play {
  /** Exactly what the console has to complain about by the end of the test. */
  faults: unknown[] = [];
  constructor(readonly page: Page) {}

  async open(query = '?webgl&e2e') {
    await this.page.goto(`./${query}`);
    await this.page.waitForFunction(() => 'game' in window || document.querySelector('[role=alert]'), null, {
      timeout: 120_000,
    });
    // a game that could not start says why, which beats running out of time
    await expect(this.page.getByRole('alert')).toBeHidden();
  }
  /** Advances the simulation without drawing. */
  run(seconds: number) {
    return this.page.evaluate((s) => {
      for (let t = 0; t < s; t += 1 / 30) window.game.tick(1 / 30);
      return window.game.stats();
    }, seconds);
  }
  async draw(name: string) {
    await this.page.evaluate(() => {
      window.game.tick(1 / 60);
      window.game.gfx.render();
    });
    const image = await this.page.screenshot({ type: 'jpeg', quality: 80, timeout: 90_000 });
    await base.info().attach(name, { body: image, contentType: 'image/jpeg' });
  }
  async start() {
    await this.page.getByRole('button', { name: '開始' }).click();
    await expect.poll(() => this.page.evaluate(() => window.game.stats().phase)).not.toBe('title');
    await this.run(0.3);
  }
  async skipScenes() {
    await this.page.evaluate(() => {
      for (let i = 0; i < 8; i++) {
        if (window.game.stats().phase === 'scene') window.flow.send({ type: 'SKIP' });
        window.game.tick(1 / 30);
      }
    });
  }
  /** Chooses the language, and what is in your pocket, before the page opens. */
  speak(locale: 'yue-HK' | 'en-HK', cash = 120, chapter = 0) {
    return this.page.addInitScript(
      ([l, c, n]) => {
        const state = { settings: { locale: l }, save: { version: 2, cash: c, chapter: n } };
        localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state, version: 0 }));
      },
      [locale, cash, chapter] as const,
    );
  }
  async chapter(index: number) {
    await this.page.evaluate((i) => {
      window.game.director.start(i);
    }, index);
    await this.skipScenes();
  }
  /** Rushes through the last chapter to the question at the end of it. */
  async reachChoice() {
    await this.chapter(4);
    await this.page.evaluate(() => {
      const { director } = window.game;
      director.signal({ type: 'felled', left: 0 });
      director.signal({ type: 'entered', vehicle: 'coupe' });
    });
    await this.skipScenes();
    await this.page.evaluate(() => {
      const { director, player } = window.game;
      if (director.target) player.teleport(director.target.x + 3, director.target.y + 0.3, director.target.z + 3);
    });
    await this.run(0.3);
    await this.skipScenes();
    await this.page.evaluate(() => {
      for (const g of window.game.gunmen.standing) window.game.gunmen.wound(g, 999);
    });
    await this.run(2);
    await this.skipScenes();
  }
}

/**
 * On Windows a page that holds the mouse can trap the real cursor of whoever is at the computer, even when the browser has
 * no window. This lock behaves the same for the game and leaves the cursor alone. Other systems, such as CI, use the real one.
 */
function pretendPointerLock() {
  let holder: Element | null = null;
  const change = (to: Element | null) => {
    setTimeout(() => {
      if (holder === to) return;
      holder = to;
      document.dispatchEvent(new Event('pointerlockchange'));
    });
  };
  Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => holder });
  Element.prototype.requestPointerLock = function request() {
    change(this);
    return Promise.resolve();
  };
  Document.prototype.exitPointerLock = () => {
    change(null);
  };
  // whoever holds the mouse gets all of its events, wherever the cursor is
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'wheel'] as const)
    window.addEventListener(
      type,
      (e) => {
        if (!holder || e.target === holder) return;
        e.stopImmediatePropagation();
        holder.dispatchEvent(Reflect.construct(e.constructor, [type, e]));
      },
      true,
    );
}

export const test = base.extend<{ play: Play }>({
  /** With COVERAGE=1, notes what ran of the game's script for `bun run coverage`. Only Chromium can tell. */
  page: async ({ page, browserName }, use, info) => {
    const measure = process.env['COVERAGE'] === '1' && browserName === 'chromium';
    if (measure) await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    if (!measure) return;
    const entries = await page.coverage.stopJSCoverage();
    await mkdir('reports/v8', { recursive: true });
    await Promise.all(
      entries.map(async (entry, i) => {
        // the game is the one script of any size, and a reload lists it again
        if (!entry.source || entry.source.length < 100_000) return;
        const ran = gzipSync(paint(entry, entry.source.length));
        await writeFile(`reports/v8/${scriptId(entry.source)}-${info.testId}-${info.retry}-${i}.gz`, ran);
      }),
    );
  },
  play: async ({ page }, use) => {
    if (process.platform === 'win32') await page.addInitScript(pretendPointerLock);
    const faults: string[] = [];
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') faults.push(m.text());
    });
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.protocol.startsWith('http') && url.hostname !== 'localhost') faults.push(`Outside request: ${r.url()}`);
    });
    const play = new Play(page);
    await use(play);
    expect(faults).toEqual(play.faults);
  },
});
export { expect } from '@playwright/test';
