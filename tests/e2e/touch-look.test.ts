/** Turning the view with a finger, on real touches that go through the browser. */
import { expect, test } from './play';

test('the view goes where the finger goes, whatever the browser says of its movement, and stays while it rests', async ({
  page,
  play,
}) => {
  // Firefox gives the distance from where the finger came down instead of from the last event
  await page.addInitScript(() => {
    let down = 0;
    window.addEventListener('pointerdown', (e) => (down = e.clientX), true);
    Object.defineProperty(MouseEvent.prototype, 'movementX', {
      get(this: MouseEvent) {
        return this.clientX - down;
      },
    });
  });
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.run(0.5);
  const cdp = await page.context().newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove', x: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id: 1, x, y: 150 }] });
  const drag = async (...to: number[]) => {
    await Promise.all(to.map((x) => finger('touchMove', x)));
    // the browser hands over the last move with the next frame
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  };
  const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const yaw = () => page.evaluate(() => window.game.rig.yaw);

  const before = await yaw();
  await finger('touchStart', 450);
  await drag(480, 510, 540, 570, 600);
  await play.run(0.6);
  const right = await yaw();
  expect(right).toBeLessThan(before - 0.3);
  await drag(570, 540, 510, 480, 450);
  await play.run(0.6);
  expect(await yaw()).toBeCloseTo(before, 1);
  await lift();

  await page.evaluate(() => {
    const { vehicleRegistry, player } = window.game;
    const scooter = vehicleRegistry.all.find((c) => c.kind === 'scooter');
    if (scooter) player.board(scooter);
  });
  // getting on is a step of the story, with a line of its own
  await play.skipScenes();
  await page.keyboard.down('KeyW');
  await play.run(2);
  await finger('touchStart', 450);
  await drag(480, 510, 540);
  await play.run(0.6);
  const aside = await yaw();
  await play.run(1.8);
  expect(await yaw()).toBeCloseTo(aside, 1);
  // and once it lifts, the camera goes back behind the ride
  await lift();
  await play.run(3);
  expect(Math.abs((await yaw()) - aside)).toBeGreaterThan(0.2);
});
