import { expect, test } from './play';

test('touch controls are thumb-sized and clear of the display', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    const { garage, player } = window.game;
    const scooter = garage.all.find((c) => c.kind === 'scooter');
    if (scooter) player.board(scooter);
    for (let i = 0; i < 4; i++) window.game.crime('ram');
  });
  await play.run(1);
  await play.draw('riding');
  const keys = page.locator('#ui button');
  const boxes = await Promise.all((await keys.all()).map((k) => k.boundingBox()));
  expect(boxes.length).toBeGreaterThanOrEqual(6);
  const badge = await page.locator('output').boundingBox();
  for (const b of boxes) {
    expect(b?.width).toBeGreaterThanOrEqual(48);
    expect(b?.height).toBeGreaterThanOrEqual(48);
    if (b && badge) expect(b.y > badge.y + badge.height || b.x > badge.x + badge.width).toBe(true);
  }
  await page.getByRole('button', { name: '暫停' }).dispatchEvent('pointerdown');
  await play.run(0.1);
  await expect(page.getByRole('dialog', { name: '暫停' })).toBeVisible();
});
