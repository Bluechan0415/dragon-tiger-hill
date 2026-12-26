/**
 * During the clinic pill's thirty-second trip the canvas swims under a still HUD. The middle of the picture must stay
 * under the crosshair, the sights must keep tracking `game.combat.sight`, and a pistol must still shoot who it aims at.
 */
import { expect, type Play, test } from './play';

const ready = async (page: Play['page'], play: Play) => {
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
  await page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};

const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const tripClass = (page: Play['page']) =>
  page.evaluate(() => ({
    trip: window.game.gfx.renderer.domElement.classList.contains('trip'),
    animation: getComputedStyle(window.game.gfx.renderer.domElement).animationName,
  }));

/** Where the transformed canvas and the HUD sights really are on the viewport. */
const aimGeometry = (page: Play['page']) =>
  page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const style = getComputedStyle(canvas);
    const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
    const [originX, originY] = style.transformOrigin.split(' ').map(Number.parseFloat);
    const sights = document.querySelector<HTMLElement>('.sights');
    const sightBox = sights?.getBoundingClientRect();
    const ticks = Array.from(document.querySelectorAll('.sights > i'), (tick) => {
      const box = tick.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    return {
      viewport: { width: innerWidth, height: innerHeight, x: innerWidth / 2, y: innerHeight / 2 },
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      centre: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
      // a point of the element is mapped by: transform-origin + matrix * (point - transform-origin)
      mappedCentre: { x: originX + matrix.e, y: originY + matrix.f },
      classTrip: canvas.classList.contains('trip'),
      animation: style.animationName,
      transform: style.transform,
      sightElement: sightBox ? { x: sightBox.x, y: sightBox.y } : null,
      ticks,
      sight: { ...window.game.combat.sight },
    };
  });

test('the swimming picture keeps the crosshair on its target and a pistol still shoots straight', async ({
  page,
  play,
}) => {
  await ready(page, play);
  const baseline = await aimGeometry(page);
  expect(baseline).toMatchObject({
    rect: { x: 0, y: 0, width: 960, height: 540 },
    centre: { x: 480, y: 270 },
    classTrip: false,
    transform: 'none',
  });

  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await pill.click();
  await page.getByRole('button', { name: 'Leave' }).click();

  // The trip is at full strength: the class and the game clock both say so.
  const running = await play.run(1.2);
  expect(running.trip).toBe(1);
  expect(running.high).toBeCloseTo(28.8, 2);
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });

  // Sweep one whole cycle of the compositor animation. The centre of the canvas is the point of the picture that the
  // fixed HUD crosshair sits on: neither its bounding box centre nor the centre mapped through the CSS matrix may move.
  const samples = await page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    const animation = canvas.getAnimations()[0];
    if (!(animation instanceof CSSAnimation)) throw new Error('the canvas has no running CSS animation');
    const out = [];
    animation.pause();
    for (let ms = 0; ms <= 2800; ms += 200) {
      animation.currentTime = ms;
      const rect = canvas.getBoundingClientRect();
      const style = getComputedStyle(canvas);
      const matrix = new DOMMatrix(style.transform);
      const [originX, originY] = style.transformOrigin.split(' ').map(Number.parseFloat);
      out.push({
        ms,
        animation: style.animationName,
        transform: style.transform,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        centre: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
        mapped: { x: originX + matrix.e, y: originY + matrix.f },
      });
    }
    animation.play();
    return out;
  });
  const { viewport } = baseline;
  // The animation really happened: every sample is the swim keyframe, with the canvas scaled and moved off its box.
  expect(samples.filter((s) => s.animation !== 'swim')).toEqual([]);
  expect(samples.filter((s) => s.transform === 'none')).toEqual([]);
  expect(samples.every((s) => s.rect.width > viewport.width && s.rect.height > viewport.height)).toBe(true);
  // The centre must stay put through all of it.
  const drift = samples
    .filter((s) => Math.hypot(s.centre.x - viewport.x, s.centre.y - viewport.y) > 0.5)
    .map((s) => ({
      ms: s.ms,
      dx: Number((s.centre.x - viewport.x).toFixed(2)),
      dy: Number((s.centre.y - viewport.y).toFixed(2)),
    }));
  expect
    .soft(drift, 'the swim animation moves the canvas centre away from the viewport centre under the crosshair')
    .toEqual([]);
  const mappedDrift = samples
    .filter((s) => Math.hypot(s.mapped.x - viewport.x, s.mapped.y - viewport.y) > 0.5)
    .map((s) => ({
      ms: s.ms,
      dx: Number((s.mapped.x - viewport.x).toFixed(2)),
      dy: Number((s.mapped.y - viewport.y).toFixed(2)),
    }));
  expect.soft(mappedDrift, 'the canvas centre mapped through its CSS transform is not the viewport centre').toEqual([]);
  expect((await stats(page)).trip).toBe(1);
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });

  // A pistol held straight ahead: the sights are shown, centred, and their DOM element is the viewport centre.
  await page.evaluate(() => {
    window.game.combat.give('pistol', 12);
    window.game.tick(1 / 30);
  });
  await page.waitForFunction(() => document.querySelector('.sights') !== null);
  await play.run(0.2);
  const armed = await aimGeometry(page);
  expect(armed.classTrip).toBe(true);
  expect(armed.animation).toBe('swim');
  expect(armed.sight).toMatchObject({ shown: true, x: 0, y: 0 });
  expect(armed.sight.wide).toBeGreaterThan(0);
  if (!armed.sightElement) throw new Error('the pistol is held but the HUD draws no sights');
  expect(Math.abs(armed.sightElement.x - armed.viewport.x)).toBeLessThan(0.5);
  expect(Math.abs(armed.sightElement.y - armed.viewport.y)).toBeLessThan(0.5);
  expect(armed.ticks).toHaveLength(4);
  const tickCentre = armed.ticks.reduce((sum, tick) => ({ x: sum.x + tick.x / 4, y: sum.y + tick.y / 4 }), {
    x: 0,
    y: 0,
  });
  expect(Math.abs(tickCentre.x - armed.viewport.x)).toBeLessThan(0.5);
  expect(Math.abs(tickCentre.y - armed.viewport.y)).toBeLessThan(0.5);

  /*
   * On the forecourt, a stationary gunman sixteen metres ahead. With precise pointer aiming off (the touch path) the
   * sights settle on him and are drawn away from the middle; the HUD element must follow `game.combat.sight`. Two
   * shots with the trigger held must hit him while the trip is still full strength.
   */
  const aimed = await page.evaluate(() => {
    const { game } = window;
    const { gunmen, player, combat } = game;
    gunmen.clear();
    gunmen.onShot = () => undefined;
    const spot = { x: 82, y: 55.05, z: -36 };
    gunmen.post(spot, 1, 0.5, ['pistol'], false);
    const g = gunmen.standing.at(0);
    if (!g) throw new Error('no gunman');
    const heading = Math.atan2(spot.x - 98, spot.z + 36);
    player.teleport(98, 55.05, -36, heading);
    game.rig.snap(player.position, heading);
    game.input.precise = false;
    let trigger = false;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.held.aim = true;
      i.pressed.fire = trigger;
      return i;
    };
    const run = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        g.agent.teleport(spot);
        game.tick(1 / 60);
      }
    };
    run(60);
    const sight = { ...combat.sight };
    const sights = document.querySelector<HTMLElement>('.sights');
    const box = sights?.getBoundingClientRect();
    const ticks = Array.from(document.querySelectorAll('.sights > i'), (tick) => {
      const r = tick.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const before = { stats: game.stats(), health: g.health };
    const shots = [];
    for (let n = 0; n < 2; n++) {
      trigger = true;
      run(1);
      trigger = false;
      shots.push({ hit: combat.sight.hit, health: g.health });
      run(20);
    }
    const after = { stats: game.stats(), health: g.health, sight: { ...combat.sight } };
    game.input.read = read;
    game.input.precise = true;
    gunmen.clear();
    game.police.clear();
    // Firing raised the alarm; back on your feet with a clean sheet keeps the pill wearing off on a live game.
    game.respawn();
    return {
      viewport: { width: innerWidth, height: innerHeight, x: innerWidth / 2, y: innerHeight / 2 },
      sight,
      sightElement: box ? { x: box.x, y: box.y } : null,
      ticks,
      before,
      shots,
      after,
      settled: game.stats(),
    };
  });
  expect(aimed.before.stats).toMatchObject({ trip: 1, gun: 'pistol', phase: 'playing' });
  expect(aimed.sight).toMatchObject({ shown: true, foe: true });
  expect(
    Math.hypot(aimed.sight.x, aimed.sight.y),
    'the target is straight ahead but off the centre of the view',
  ).toBeGreaterThan(0.05);
  if (!aimed.sightElement) throw new Error('the HUD draws no sights on the gunman');
  // The HUD moves the 0x0 sights element by translate(sight.x * width / 2, -sight.y * height / 2) from the centre.
  const expected = {
    x: (aimed.viewport.width * (1 + aimed.sight.x)) / 2,
    y: (aimed.viewport.height * (1 - aimed.sight.y)) / 2,
  };
  expect(Math.abs(aimed.sightElement.x - expected.x)).toBeLessThan(0.6);
  expect(Math.abs(aimed.sightElement.y - expected.y)).toBeLessThan(0.6);
  expect(
    Math.hypot(aimed.sightElement.x - aimed.viewport.x, aimed.sightElement.y - aimed.viewport.y),
    'the sights have moved off the centre onto the gunman',
  ).toBeGreaterThan(10);
  expect(aimed.ticks).toHaveLength(4);
  const aimedTickCentre = aimed.ticks.reduce((sum, tick) => ({ x: sum.x + tick.x / 4, y: sum.y + tick.y / 4 }), {
    x: 0,
    y: 0,
  });
  expect(Math.abs(aimedTickCentre.x - expected.x)).toBeLessThan(0.6);
  expect(Math.abs(aimedTickCentre.y - expected.y)).toBeLessThan(0.6);
  // Two aimed shots land: the hit marker lights up and the gunman loses health.
  expect(aimed.shots).toHaveLength(2);
  for (const shot of aimed.shots) expect(shot.hit).toBeGreaterThan(0);
  expect(aimed.shots[0]?.health).toBeLessThan(aimed.before.health);
  expect(aimed.shots[1]?.health).toBeLessThan(aimed.shots[0]?.health ?? 0);
  expect(aimed.after.stats.loaded).toBe(aimed.before.stats.loaded - 2);
  expect(aimed.after.stats.trip).toBe(1);
  expect(aimed.after.sight.foe).toBe(true);
  expect(aimed.settled).toMatchObject({ trip: 1, phase: 'playing' });
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });

  // Run past thirty seconds: the trip, its class and its transform are gone and the canvas fills the viewport again.
  const left = (await stats(page)).high;
  const ended = await play.run(left + 0.5);
  expect(ended).toMatchObject({ trip: 0, high: 0 });
  await expect.poll(async () => (await tripClass(page)).trip).toBe(false);
  const final = await aimGeometry(page);
  expect(final.classTrip).toBe(false);
  expect(final.animation).not.toBe('swim');
  expect(final.transform).toBe('none');
  expect(final.rect).toEqual(baseline.rect);
  expect(final.centre).toEqual({ x: viewport.x, y: viewport.y });
});
