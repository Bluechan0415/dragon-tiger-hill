import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

/**
 * A simulation of an iPhone, not an iPhone: an element may only play once it was touched during a tap. WebKit counts
 * `load()` as a touch; `strict` does not, to stand for a phone that refuses the song anyway.
 */
async function iphone(page: Page, play: Play, strict = false) {
  await page.addInitScript((onlyPlay) => {
    let tapping = false;
    for (const kind of ['pointerup', 'click'])
      window.addEventListener(
        kind,
        () => {
          tapping = true;
          setTimeout(() => (tapping = false), 0);
        },
        true,
      );
    const playing: HTMLMediaElement[] = [];
    const Plain = window.Audio;
    const phone = function (src?: string) {
      const element = new Plain(src);
      const load = element.load.bind(element);
      const start = element.play.bind(element);
      let allowed = false;
      element.load = () => {
        allowed ||= tapping && !onlyPlay;
        load();
      };
      element.play = () => {
        allowed ||= tapping;
        if (!allowed) return Promise.reject(new DOMException('no tap', 'NotAllowedError'));
        playing.push(element);
        return start();
      };
      return element;
    };
    const contexts: AudioContext[] = [];
    const Context = window.AudioContext;
    const kept = class extends Context {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push(this);
      }
    };
    Object.assign(window, { Audio: phone, AudioContext: kept });
    Object.assign(window, {
      heard: () => playing.some((e) => !e.paused && e.currentTime > 0),
      call: () => {
        return Promise.all(contexts.map((c) => c.suspend()));
      },
    });
  }, strict);
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.run(0.5);
}

test('music plays under the rules of an iPhone, and comes back after a call', async ({ page, play }) => {
  await iphone(page, play);
  await expect.poll(() => page.evaluate('heard()')).toBe(true);

  await page.evaluate('call()');
  expect(await page.evaluate(() => window.game.audio.state)).toBe('suspended');
  await page.touchscreen.tap(420, 150);
  await expect.poll(() => page.evaluate(() => window.game.audio.state)).toBe('running');
});

test('a song the phone refused is tried again on the next tap', async ({ page, play }) => {
  await iphone(page, play, true);
  expect(await page.evaluate('heard()')).toBe(false);
  await page.touchscreen.tap(420, 150);
  await expect.poll(() => page.evaluate('heard()')).toBe(true);
});
