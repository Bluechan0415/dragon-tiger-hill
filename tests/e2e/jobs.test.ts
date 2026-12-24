/** The side jobs, each played to its end, and the story objective coming back. */
import { expect, type Play, test } from './play';

const ready = async (play: Play) => {
  await play.speak('en-HK', 100);
  await play.open();
  await play.page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};
/** Puts the player at a job's start and presses a key there. */
const start = (play: Play, job: 'delivery' | 'race' | 'taxi') =>
  play.page.evaluate((which) => {
    const { game } = window;
    const press = (button: 'enter' | 'horn') => {
      const read = game.input.read.bind(game.input);
      game.input.read = (riding) => {
        const i = read(riding);
        i.pressed[button] = true;
        return i;
      };
      game.tick(1 / 30);
      game.input.read = read;
    };
    const at = game.jobs.starts[which];
    if (which === 'taxi') {
      const cab = game.vehicleRegistry.spawn('taxi', at.x + 4, at.y + 0.2, at.z, 0, true);
      game.board(cab);
      game.tick(1 / 30);
      press('horn');
    } else {
      game.player.teleport(at.x, at.y + 0.2, at.z);
      for (let i = 0; i < 20; i++) game.tick(1 / 30);
      press('enter');
    }
    return game.jobs.running?.kind ?? null;
  }, job);
/** Carries the player, on whatever they ride, to one stop after another until the job is over. */
const finish = (play: Play) =>
  play.page.evaluate(() => {
    const { game } = window;
    for (let n = 0; n < 12 && game.jobs.running; n++) {
      const { job, stops } = game.jobs.running;
      const stop = stops[job.at];
      for (let i = 0; i < 20 && game.jobs.running?.job.at === job.at; i++) {
        const v = game.player.vehicle;
        if (v) v.place(stop.x, stop.y + 0.4, stop.z, v.heading);
        else game.player.teleport(stop.x, stop.y + 0.3, stop.z);
        game.tick(1 / 30);
      }
    }
    return { left: game.jobs.running, cash: game.businesses.cash };
  });
const objective = (play: Play) => play.page.getByRole('region', { name: 'Objective' });

for (const [job, kind, least, most] of [
  ['delivery', 'food', 300, 700],
  ['race', 'race', 750, 850],
  ['taxi', 'fare', 30, 900],
] as const)
  test(`the ${job} job is played to its end and pays`, async ({ play }) => {
    await ready(play);
    const story = await objective(play).locator('p').first().textContent();
    expect(await start(play, job)).toBe(kind);
    await expect(objective(play).locator('p').first()).not.toHaveText(story ?? '');
    await play.draw(`${job} running`);
    const end = await finish(play);
    expect(end.left).toBeNull();
    expect(end.cash - 100).toBeGreaterThanOrEqual(least);
    expect(end.cash - 100).toBeLessThanOrEqual(most);
    await play.run(0.2);
    await expect(objective(play).locator('p').first()).toHaveText(story ?? '');
  });

test('dropping a job brings the story objective back and pays nothing', async ({ play }) => {
  await ready(play);
  const story = await objective(play).locator('p').first().textContent();
  await start(play, 'race');
  await play.page.evaluate(() => {
    window.game.player.leave(() => false);
  });
  const after = await play.run(0.2);
  await expect(objective(play).locator('p').first()).toHaveText(story ?? '');
  expect(after.phase).toBe('playing');
  expect(await play.page.evaluate(() => [window.game.jobs.running, window.game.businesses.cash])).toEqual([null, 100]);
});

test('no job starts while the police hunt you', async ({ play }) => {
  await ready(play);
  await play.page.evaluate(() => {
    window.game.crime('murder');
  });
  expect(await start(play, 'delivery')).toBeNull();
});

test('the key that took a delivery does not call it off, and getting on a vehicle wins', async ({ play }) => {
  await ready(play);
  await start(play, 'delivery');
  const after = await play.page.evaluate(() => {
    const { game } = window;
    const at = game.jobs.starts.delivery;
    const go = (x: number) => {
      game.player.teleport(x, at.y + 0.2, at.z);
      for (let i = 0; i < 20; i++) game.tick(1 / 30);
    };
    const press = () => {
      const read = game.input.read.bind(game.input);
      game.input.read = (riding) => {
        const i = read(riding);
        i.pressed.enter = true;
        return i;
      };
      game.tick(1 / 30);
      game.input.read = read;
      return game.jobs.running?.kind ?? null;
    };
    const again = press();
    go(at.x + 12);
    go(at.x);
    game.vehicleRegistry.spawn('scooter', at.x + 1.2, at.y + 0.2, at.z, 0, true);
    game.tick(1 / 30);
    const beside = press();
    const riding = game.player.vehicle?.kind ?? null;
    game.player.leave(() => false);
    for (const v of game.vehicleRegistry.all.filter((c) => c.position.distanceTo(game.player.position) < 6))
      game.vehicleRegistry.remove(v);
    // a scooter is what the story asked for, so riding one has started somebody talking
    for (let i = 0; i < 4; i++) if (game.stats().phase === 'scene') window.flow.send({ type: 'SKIP' });
    go(at.x);
    return { again, beside, riding, last: press() };
  });
  expect(after).toEqual({ again: 'food', beside: 'food', riding: 'scooter', last: null });
});
