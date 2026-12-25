import { expect, test } from './play';

test('music plays under the rules of an iPhone, and comes back after a call', async ({ page, play }) => {
  await page.addInitScript(() => {
    // an iPhone refuses to play an element that was never touched during a tap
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
        allowed ||= tapping;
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
      call: () => Promise.all(contexts.map((c) => c.suspend())),
    });
  });
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.run(0.5);
  await expect.poll(() => page.evaluate('heard()')).toBe(true);

  await page.evaluate('call()');
  expect(await page.evaluate(() => window.game.audio.state)).toBe('suspended');
  await page.touchscreen.tap(420, 150);
  await expect.poll(() => page.evaluate(() => window.game.audio.state)).toBe('running');
});
